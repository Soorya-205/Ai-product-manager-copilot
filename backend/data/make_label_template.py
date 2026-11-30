"""Sample ~100 rows from a prepared CSV and add empty label columns to fill in by hand (Excel/VS Code).

    python data/make_label_template.py data/trello_reviews.csv data/trello_labelled.csv 100

Fill label_type with: pain_point | feature_request | praise | neutral
Fill label_theme (pain points only) with a theme name, e.g. Performance, Onboarding, Pricing...
Fill label_group (feature requests only) with any shared tag, e.g. F1, F2 for similar requests.
Then upload the labelled CSV in the dashboard: the Validation tab will score the detection.
"""
import sys
import pandas as pd

src, dst = sys.argv[1], sys.argv[2]
n = int(sys.argv[3]) if len(sys.argv) > 3 else 100
df = pd.read_csv(src)
df = df.sample(min(n, len(df)), random_state=1).sort_values("date" if "date" in df.columns else "text")
df.insert(0, "id", range(1, len(df) + 1))
for c in ("label_type", "label_theme", "label_group"):
    df[c] = ""
df.to_csv(dst, index=False)
print(f"saved {len(df)} rows to {dst} - now label them by hand")
