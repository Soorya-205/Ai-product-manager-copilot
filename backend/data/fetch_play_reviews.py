"""Download real, dated Google Play reviews for one app (run on YOUR machine; needs internet).

    pip install google-play-scraper
    python data/fetch_play_reviews.py com.notion.id 1500
    python data/fetch_play_reviews.py com.trello 1500 data/trello_reviews.csv

Find an app's id in its Play Store URL: play.google.com/store/apps/details?id=<APP_ID>
Output columns: text, date, source, rating (the dashboard reads text/date/source directly).
"""
import csv, sys
from google_play_scraper import Sort, reviews

app_id = sys.argv[1] if len(sys.argv) > 1 else "com.notion.id"
target = int(sys.argv[2]) if len(sys.argv) > 2 else 1000
out = sys.argv[3] if len(sys.argv) > 3 else f"data/{app_id.split('.')[-1]}_reviews.csv"

rows, token = [], None
while len(rows) < target:
    batch, token = reviews(app_id, lang="en", country="us", sort=Sort.NEWEST,
                           count=min(200, target - len(rows)), continuation_token=token)
    rows += batch
    print(f"fetched {len(rows)} reviews...")
    if token is None or not batch:
        break

with open(out, "w", newline="", encoding="utf-8") as f:
    w = csv.writer(f)
    w.writerow(["text", "date", "source", "rating"])
    for r in rows:
        if r.get("content"):
            w.writerow([r["content"], r["at"].date().isoformat(), "google_play", r["score"]])
print(f"saved {out}")
