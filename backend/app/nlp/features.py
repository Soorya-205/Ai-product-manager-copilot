"""Feature request extraction + consolidation (clustering similar requests).

Uses agglomerative clustering with a cosine-distance threshold, so the number
of groups is discovered, not guessed. Embeddings default to TF-IDF (offline,
instant); set EMBEDDINGS=st to use sentence-transformers if it is installed.
"""
from __future__ import annotations
import os, re
import numpy as np
import pandas as pd
from sklearn.cluster import AgglomerativeClustering
from sklearn.feature_extraction.text import TfidfVectorizer

LEADS = re.compile(r"^(please|can you|could you|would love( to have)?|i wish( i could)?|it would be (great|nice|helpful)( to( have)?)?|we need( the ability)?( to)?|add)\b[\s,]*", re.I)
# light synonym folding so TF-IDF (which only sees words) can match paraphrases
SYNONYMS = [(r"\bdark (theme|mode)\b", "darkmode"), (r"\bdownload\b", "export"), (r"\bsync\b", "integration"),
            (r"\b(rest )?api\b|\bendpoints?\b|\bprogrammatic(ally)?\b", "api"),
            (r"\bsegments?\b|\bcustomer (type|segment)s?\b|\buser segment\b", "segment"),
            (r"\bticket(s)?\b|\bstories\b", "ticket")]
FILLER = {"add", "option", "ability", "would", "love", "great", "nice", "helpful", "wish", "need",
          "able", "like", "support", "let", "us", "please", "want", "feature", "page", "team"}


def normalize_request(text: str) -> str:
    t = text.strip().rstrip(".!?")
    prev = None
    while prev != t:            # strip stacked lead-ins: "Please add ..." -> "export ..."
        prev, t = t, LEADS.sub("", t)
    t = t.lower()
    for pat, rep in SYNONYMS:
        t = re.sub(pat, rep, t)
    return re.sub(r"\s+", " ", t)


def _embed(texts: list[str]):
    if os.getenv("EMBEDDINGS") == "st":
        from sentence_transformers import SentenceTransformer
        return SentenceTransformer("all-MiniLM-L6-v2").encode(texts, normalize_embeddings=True)
    from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS
    vec = TfidfVectorizer(stop_words=list(ENGLISH_STOP_WORDS | FILLER), ngram_range=(1, 2), sublinear_tf=True)
    return vec.fit_transform(texts).toarray(), vec


def cluster_requests(df: pd.DataFrame, distance_threshold: float = 0.9) -> tuple[pd.Series, list[dict]]:
    """Returns (cluster id per feature-request row, cluster summaries)."""
    fr = df[df["type"] == "feature_request"]
    if fr.empty:
        return pd.Series(dtype="Int64"), []
    norm = [normalize_request(t) for t in fr["text"]]
    emb = _embed(norm)
    vec = None
    if isinstance(emb, tuple):
        emb, vec = emb
    if len(fr) == 1:
        labels = np.array([0])
    else:
        labels = AgglomerativeClustering(n_clusters=None, metric="cosine", linkage="average",
                                         distance_threshold=distance_threshold).fit_predict(emb)
    ids = pd.Series(labels, index=fr.index, name="feature_cluster")

    clusters = []
    for c in sorted(set(labels)):
        members = fr[ids == c]
        mpos = [fr.index.get_loc(i) for i in members.index]
        centroid = emb[mpos].mean(axis=0)
        # representative = member closest to the centroid
        rep_pos = mpos[int(np.argmin(np.linalg.norm(emb[mpos] - centroid, axis=1)))]
        weekly = members.groupby(members["date"].dt.to_period("W").dt.start_time).size()
        clusters.append({
            "cluster_id": int(c),
            "title": fr.iloc[rep_pos]["text"].rstrip(".") ,
            "requests": int(len(members)),
            "unique_sources": int(members["source"].nunique()),
            "example_texts": members["text"].drop_duplicates().head(3).tolist(),
            "evidence_ids": [int(i) for i in members["id"].head(10)],
            "first_seen": members["date"].min().date().isoformat(),
            "last_seen": members["date"].max().date().isoformat(),
        })
    clusters.sort(key=lambda d: d["requests"], reverse=True)
    return ids, clusters
