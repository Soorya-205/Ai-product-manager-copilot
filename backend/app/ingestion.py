"""Data ingestion & preprocessing (architecture block 3).

Pipeline: parse file -> validate -> clean -> preprocess -> metadata.
Every parser returns a DataFrame with at least: text. Optional: date, source, id, label_*.
"""
from __future__ import annotations
import io, re
from datetime import date
import pandas as pd

MAX_BYTES = 10 * 1024 * 1024
ALLOWED = {".csv", ".txt", ".xlsx", ".pdf"}
TEXT_COLS = ["text", "content", "feedback", "review", "review_text", "comment", "message", "description", "body"]
DATE_COLS = ["date", "at", "review_date", "created_at", "created", "time", "timestamp", "posted"]
SOURCE_COLS = ["source", "channel", "platform"]


def _parse_txt_lines(lines: list[str]) -> pd.DataFrame:
    """Parse plain-line .txt or pipe-delimited exports (e.g. id | date | channel | feedback)."""
    for idx, line in enumerate(lines[:10]):
        if "|" not in line:
            continue
        cols = [c.strip().lower() for c in line.split("|")]
        if len(cols) >= 2 and any(c in TEXT_COLS for c in cols):
            rows = []
            for raw in lines[idx + 1:]:
                s = raw.strip()
                if not s or set(s) <= {"-", "|", " "}:
                    continue
                parts = [p.strip() for p in s.split("|", maxsplit=len(cols) - 1)]
                if len(parts) == len(cols):
                    rows.append(parts)
                elif rows and "|" not in s:
                    rows[-1][-1] = f"{rows[-1][-1]} {s}".strip()
            if rows:
                return pd.DataFrame(rows, columns=cols)
    return pd.DataFrame({"text": lines})


class IngestionError(ValueError):
    pass


def parse_file_with_mapping(filename: str, content: bytes) -> tuple[pd.DataFrame, dict[str, str]]:
    ext = "." + filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    if ext not in ALLOWED:
        raise IngestionError(f"Unsupported file type '{ext}'. Use CSV, XLSX, TXT or PDF.")
    if len(content) > MAX_BYTES:
        raise IngestionError("File is larger than 10 MB.")
    if ext == ".csv":
        df = pd.read_csv(io.BytesIO(content))
    elif ext == ".xlsx":
        df = pd.read_excel(io.BytesIO(content))
    elif ext == ".txt":
        lines = [l for l in content.decode("utf-8", "ignore").splitlines() if l.strip()]
        df = _parse_txt_lines(lines)
    else:  # pdf
        from pypdf import PdfReader
        reader = PdfReader(io.BytesIO(content))
        raw = "\n".join(p.extract_text() or "" for p in reader.pages)
        lines = [l for l in raw.splitlines() if l.strip()]
        df = _parse_txt_lines(lines)
        if list(df.columns) == ["text"]:
            df = pd.DataFrame({"text": [s for s in re.split(r"(?<=[.!?])\s+|\n+", raw) if len(s.strip()) > 15]})
    df.columns = [str(c).strip().lower() for c in df.columns]
    mapping: dict[str, str] = {}
    if "text" not in df.columns:  # find a likely text column
        for c in TEXT_COLS:
            if c in df.columns:
                df = df.rename(columns={c: "text"})
                mapping[c] = "text"
                break
    else:
        mapping["text"] = "text"
    if "date" not in df.columns:
        for c in DATE_COLS:
            if c in df.columns:
                df = df.rename(columns={c: "date"})
                mapping[c] = "date"
                break
    else:
        mapping["date"] = "date"
    if "source" not in df.columns:
        for c in SOURCE_COLS:
            if c in df.columns:
                df = df.rename(columns={c: "source"})
                mapping[c] = "source"
                break
    else:
        mapping["source"] = "source"
    return df, mapping


def parse_file(filename: str, content: bytes) -> pd.DataFrame:
    df, _ = parse_file_with_mapping(filename, content)
    return df


def validate(df: pd.DataFrame) -> pd.DataFrame:
    if "text" not in df.columns:
        raise IngestionError("No text column found. Add a column named 'text' (or feedback/review/comment).")
    if df.empty:
        raise IngestionError("File has no rows.")
    return df


def clean_with_stats(df: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    df = df.copy()
    raw_rows = int(len(df))
    raw_text = df["text"].astype(str)
    normalized = raw_text.str.replace(r"\s+", " ", regex=True).str.strip()
    whitespace_normalized = int((raw_text != normalized).sum())
    df["text"] = normalized

    short_mask = df["text"].str.len() < 8
    dropped_short = int(short_mask.sum())
    dropped_samples: list[dict[str, str]] = [
        {"text": str(t)[:140], "reason": "too_short"}
        for t in df.loc[short_mask, "text"].head(3).tolist()
    ]
    df = df[~short_mask]

    keys = [c for c in ("text", "source", "date") if c in df.columns]
    dup_mask = df.duplicated(subset=keys, keep="first")
    dropped_duplicates = int(dup_mask.sum())
    if len(dropped_samples) < 6:
        for t in df.loc[dup_mask, "text"].head(6 - len(dropped_samples)).tolist():
            dropped_samples.append({"text": str(t)[:140], "reason": "duplicate"})
    df = df[~dup_mask].reset_index(drop=True)

    return df, {
        "raw_rows": raw_rows,
        "kept_rows": int(len(df)),
        "retention_pct": round((len(df) / raw_rows) * 100, 1) if raw_rows else 0.0,
        "dropped_short": dropped_short,
        "dropped_duplicates": dropped_duplicates,
        "whitespace_normalized": whitespace_normalized,
        "dropped_samples": dropped_samples,
    }


def clean(df: pd.DataFrame) -> pd.DataFrame:
    cleaned, _ = clean_with_stats(df)
    return cleaned


def enrich_with_stats(df: pd.DataFrame, default_source: str) -> tuple[pd.DataFrame, dict]:
    """Metadata enrichment: id, source, date (falls back to today)."""
    df = df.copy()
    if "id" not in df.columns:
        df["id"] = range(1, len(df) + 1)
    else:
        num_ids = pd.to_numeric(df["id"], errors="coerce")
        if num_ids.isna().any():
            df["id"] = range(1, len(df) + 1)
        else:
            df["id"] = num_ids.astype(int)
    missing_sources_filled = "source" not in df.columns
    if missing_sources_filled:
        df["source"] = default_source
    if "date" in df.columns:
        parsed_dates = pd.to_datetime(df["date"], errors="coerce")
        missing_dates_filled = int(parsed_dates.isna().sum())
        df["date"] = parsed_dates.fillna(pd.Timestamp(date.today()))
    else:
        missing_dates_filled = int(len(df))
        df["date"] = pd.Timestamp(date.today())
    return df, {
        "missing_dates_filled": missing_dates_filled,
        "missing_sources_filled": missing_sources_filled,
    }


def enrich(df: pd.DataFrame, default_source: str) -> pd.DataFrame:
    enriched, _ = enrich_with_stats(df, default_source)
    return enriched


def ingest_with_report(filename: str, content: bytes) -> tuple[pd.DataFrame, dict]:
    parsed, mapping = parse_file_with_mapping(filename, content)
    validated = validate(parsed)
    cleaned, clean_stats = clean_with_stats(validated)
    enriched, enrich_stats = enrich_with_stats(cleaned, default_source=filename)
    if enriched.empty:
        raise IngestionError("No usable feedback rows after cleaning.")
    report = {
        **clean_stats,
        **enrich_stats,
        "column_mapping": mapping,
    }
    return enriched, report


def ingest(filename: str, content: bytes) -> pd.DataFrame:
    df, _ = ingest_with_report(filename, content)
    return df
