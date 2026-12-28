
export interface Summary {
  total: number;
  pain_points: number;
  feature_requests: number;
  praise: number;
  themes_detected: number;
  date_from: string;
  date_to: string;
}

export interface PainPoint {
  theme: string;
  mentions: number;
  share_of_pain_points: number;
  sources: string[];
  example_quotes: string[];
  evidence_ids: number[];
  severity: "high" | "medium" | "low";

  // New prioritization fields
  priority_score?: number;
  priority_label?: "high" | "medium" | "low";
  source_count?: number;
  recent_mentions?: number;
}

export interface FeaturePolarization {
  theme: string;
  positive_count: number;
  negative_count: number;
  total_mentions: number;
  positive_pct: number;
  negative_pct: number;
  polarization_score: number;
  polarization_level: "high" | "medium" | "low";
  sources: string[];
  positive_examples: string[];
  negative_examples: string[];
  evidence_ids: number[];
}

export interface FeatureCluster {
  cluster_id: number;
  title: string;
  requests: number;
  unique_sources: number;
  example_texts: string[];
  evidence_ids: number[];
  first_seen: string;
  last_seen: string;
}

export interface Mover {
  theme: string;
  recent: number;
  prior: number | null;
  change_pct: number | null;
  slope_per_week: number;
  status: "rising" | "falling" | "stable" | "new";

  // New trend intelligence fields
  alert?: boolean;
  alert_reason?: string;
  unit?: "week" | "month";
  window?: number;
  history_sufficient?: boolean;
}

export interface FeedbackRow {
  id: number;
  date: string;
  source: string;
  text: string;
  type: string;
  sentiment: string;
  theme: string;
  feature_cluster: number | null;
}

export interface ErrorSample {
  text: string;
  expected: string;
  got: string;
}

export interface Validation {
  labelled_rows: number;
  pain_point_detection: {
    precision: number;
    recall: number;
    f1: number;
  };
  type_accuracy: number;
  type_errors: ErrorSample[];
  theme_accuracy?: number;
  theme_errors?: ErrorSample[];
  feature_grouping?: {
    pairwise_precision: number;
    pairwise_recall: number;
    adjusted_rand_index: number;
    homogeneity: number;
    completeness: number;
    true_groups: number;
    found_groups: number;
  };
}

export interface CleaningSample {
  text: string;
  reason: "too_short" | "duplicate";
}

export interface CleaningReport {
  raw_rows: number;
  kept_rows: number;
  retention_pct: number;
  dropped_short: number;
  dropped_duplicates: number;
  whitespace_normalized: number;
  missing_dates_filled: number;
  missing_sources_filled: boolean;
  column_mapping: Record<string, string>;
  dropped_samples: CleaningSample[];
}

export interface Insights {
  summary: Summary;
  sentiment: Record<string, number>;
  themes: { theme: string; mentions: number }[];
  pain_points: PainPoint[];
  feature_polarization?: FeaturePolarization[];
  feature_clusters: FeatureCluster[];
  trends: {
    weekly: {
      weeks: string[];
      series: Record<string, number[]>;
      unit?: "week" | "month";
    };
    movers: Mover[];
    window?: number;
  };
  feedback: FeedbackRow[];
  validation: Validation | null;
  cleaning?: CleaningReport;
}

// Acceptance Criteria Generation types

export type AcceptanceCriteriaCategory =
  | "functional"
  | "validation"
  | "error_handling";

export interface AcceptanceCriterion {
  id: number;
  criterion: string;
  category: AcceptanceCriteriaCategory;
  completed: boolean;
}

export interface AcceptanceCriteriaResponse {
  user_story: string;
  acceptance_criteria: AcceptanceCriterion[];
}
