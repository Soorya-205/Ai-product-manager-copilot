
import type { Insights } from "../types";

const SENTIMENT_COLORS = {
  positive: "#20A779",
  neutral: "#E5A33D",
  negative: "#DF6675",
};

const STAT_STYLES = [
  { icon: "◉", color: "#7445E8", background: "#F0EAFE" },
  { icon: "⚑", color: "#D36B83", background: "#FCEEF2" },
  { icon: "✧", color: "#6585DC", background: "#EEF2FF" },
  { icon: "◎", color: "#239B83", background: "#E9F7F3" },
];

function formatNumber(value: number): string {
  return new Intl.NumberFormat().format(value ?? 0);
}

export function StatCards({ s }: { s: Insights["summary"] }) {
  const items = [
    {
      label: "Feedback analysed",
      value: s.total,
      hint: "Total customer responses",
    },
    {
      label: "Pain points",
      value: s.pain_points,
      hint: "Problems identified",
    },
    {
      label: "Feature requests",
      value: s.feature_requests,
      hint: "Product improvement ideas",
    },
    {
      label: "Themes detected",
      value: s.themes_detected,
      hint: "Recurring customer topics",
    },
  ] as const;

  const dateRange =
    s.date_from && s.date_to
      ? `${s.date_from} – ${s.date_to}`
      : "Date range unavailable";

  return (
    <section className="overview-section pp-overview">
      <div className="overview-intro">
        <div>
          <span className="eyebrow">INTELLIGENCE OVERVIEW</span>
          <h2>Customer feedback at a glance</h2>
          <p>
            Understand what your customers are saying about your product.
          </p>
        </div>

        <span className="date-range">
          <span className="date-icon">◷</span>
          {dateRange}
        </span>
      </div>

      <div className="stats pp-stat-grid">
        {items.map((item, index) => {
          const style = STAT_STYLES[index];

          return (
            <article className="stat enhanced-stat pp-stat-card" key={item.label}>
              <div className="stat-heading">
                <span>{item.label}</span>

                <span
                  className="stat-icon"
                  style={{
                    color: style.color,
                    background: style.background,
                  }}
                >
                  {style.icon}
                </span>
              </div>

              <strong>{formatNumber(item.value)}</strong>
              <small>{item.hint}</small>

              <div className="pp-stat-accent" />
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function SentimentDonut({
  sentiment,
}: {
  sentiment: Insights["sentiment"];
}) {
  const positive = sentiment.positive ?? 0;
  const neutral = sentiment.neutral ?? 0;
  const negative = sentiment.negative ?? 0;

  const total = positive + neutral + negative;

  const percentage = (value: number) =>
    total > 0 ? Math.round((value / total) * 100) : 0;

  const sentimentItems = [
    {
      label: "Positive",
      value: positive,
      color: SENTIMENT_COLORS.positive,
    },
    {
      label: "Neutral",
      value: neutral,
      color: SENTIMENT_COLORS.neutral,
    },
    {
      label: "Negative",
      value: negative,
      color: SENTIMENT_COLORS.negative,
    },
  ];

  let accumulated = 0;

  const stops = sentimentItems.map((item) => {
    const start = accumulated;
    accumulated += total > 0 ? (item.value / total) * 100 : 0;

    return `${item.color} ${start}% ${accumulated}%`;
  });

  return (
    <section className="panel enhanced-panel pp-chart-card">
      <div className="panelhead">
        <div>
          <span className="pp-card-eyebrow">CUSTOMER EXPERIENCE</span>
          <h3>Customer sentiment</h3>
          <p className="sub">
            How customers feel about your product
          </p>
        </div>

        <span className="pill">Sentiment analysis</span>
      </div>

      {total === 0 ? (
        <div className="empty-chart">
          No sentiment data available yet.
        </div>
      ) : (
        <div className="sentiment enhanced-sentiment">
          <div
            className="donut enhanced-donut pp-donut"
            style={{
              background: `conic-gradient(${stops.join(", ")})`,
            }}
            role="img"
            aria-label={`Sentiment distribution: ${percentage(positive)}% positive, ${percentage(neutral)}% neutral, ${percentage(negative)}% negative`}
          >
            <div>
              <b>{formatNumber(total)}</b>
              <small>Responses</small>
            </div>
          </div>

          <div className="legend enhanced-legend">
            {sentimentItems.map((item) => (
              <div className="sentiment-row" key={item.label}>
                <span className="sentiment-label">
                  <i
                    className="dot"
                    style={{ background: item.color }}
                  />
                  {item.label}
                </span>

                <div className="sentiment-value">
                  <b>{percentage(item.value)}%</b>
                  <small>{formatNumber(item.value)}</small>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function ThemeBars({
  themes,
}: {
  themes: Insights["themes"];
}) {
  const sortedThemes = [...themes]
    .sort((a, b) => b.mentions - a.mentions)
    .slice(0, 6);

  const max = Math.max(
    1,
    ...sortedThemes.map((theme) => theme.mentions)
  );

  const totalMentions = sortedThemes.reduce(
    (sum, theme) => sum + theme.mentions,
    0
  );

  return (
    <section className="panel enhanced-panel pp-chart-card">
      <div className="panelhead">
        <div>
          <span className="pp-card-eyebrow">FEEDBACK INTELLIGENCE</span>
          <h3>Top customer pain-point themes</h3>
          <p className="sub">
            Most frequently identified problem areas
          </p>
        </div>

        <span className="pill">{sortedThemes.length} themes</span>
      </div>

      {sortedThemes.length === 0 ? (
        <div className="empty-chart">
          No recurring themes detected yet.
        </div>
      ) : (
        <>
          <div className="theme-list">
            {sortedThemes.map((theme, index) => {
              const width = (theme.mentions / max) * 100;

              const share =
                totalMentions > 0
                  ? Math.round(
                      (theme.mentions / totalMentions) * 100
                    )
                  : 0;

              return (
                <div className="enhanced-theme pp-theme-row" key={theme.theme}>
                  <div className="theme-info">
                    <span className="theme-rank">{index + 1}</span>

                    <b title={theme.theme}>{theme.theme}</b>

                    <small>{formatNumber(theme.mentions)}</small>
                  </div>

                  <div className="enhanced-track">
                    <div
                      className="enhanced-track-fill pp-theme-fill"
                      style={{
                        width: `${width}%`,
                        background:
                          "linear-gradient(90deg, #7445E8, #A68AF7)",
                      }}
                    />
                  </div>

                  <span className="theme-share">{share}%</span>
                </div>
              );
            })}
          </div>

          <p className="hint">
            Showing the six most frequently mentioned themes.
          </p>
        </>
      )}
    </section>
  );
}
