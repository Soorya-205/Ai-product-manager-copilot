import type { Insights } from "./types";

export interface AcceptanceCriterion {
  id: number;
  criterion: string;
  category: "functional" | "validation" | "error_handling";
  completed: boolean;
}

export interface AcceptanceCriteriaResponse {
  user_story: string;
  acceptance_criteria: AcceptanceCriterion[];
}

export interface PRDRisk {
  risk: string;
  mitigation: string;
}

export interface PRDDocument {
  title: string;
  overview: string;
  problem_statement: string;
  target_users: string[];
  goals: string[];
  non_goals: string[];
  user_stories: string[];
  functional_requirements: string[];
  non_functional_requirements: string[];
  success_metrics: string[];
  acceptance_criteria: string[];
  risks_and_mitigations: PRDRisk[];
  evidence_used: string[];
  source: "groq" | "template";
  markdown: string;
}

export interface PRDRequest {
  feature_idea: string;
  target_users?: string;
  context?: string;
  use_insights?: boolean;
}

export interface ProjectSummary {
  id: string;
  name: string;
  description: string;
  source: string;
  created_at: string;
  summary: {
    total?: number;
    pain_points?: number;
    feature_requests?: number;
    praise?: number;
    themes_detected?: number;
  };
}

export interface ProjectListResponse {
  projects: ProjectSummary[];
  active_project_id: string | null;
}

export interface FeatureTokenBucket {
  calls: number;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface TokenCallRecord {
  timestamp: string;
  feature: string;
  model: string;
  mode: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface TokenUsageSummary {
  total_tokens: number;
  prompt_tokens: number;
  completion_tokens: number;
  llm_calls: number;
  local_calls: number;
  by_feature: Record<string, FeatureTokenBucket>;
  recent_calls: TokenCallRecord[];
}

async function handle(pending: Promise<Response>): Promise<Insights> {
  const res = await pending;
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }
  return res.json();
}

export const loadDemo = () => handle(fetch("/api/demo", { method: "POST" }));

export const uploadFeedback = (file: File) => {
  const form = new FormData();
  form.append("file", file);
  return handle(fetch("/api/upload", { method: "POST", body: form }));
};

export const fetchInsights = () => handle(fetch("/api/insights"));

export interface TokenUsage { model: string; prompt_tokens: number; completion_tokens: number; total_tokens: number }
export interface ValidationCheck { name: string; passed: boolean; detail: string; skipped?: boolean }
export interface AnswerValidation { status: "verified" | "warning" | "computed"; checks: ValidationCheck[]; warnings: string[] }
export interface ChatReply { answer: string; sources: { text: string; mentions: number }[]; usage?: TokenUsage | null; validation?: AnswerValidation | null }

export async function askChat(question: string): Promise<ChatReply> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }
  return res.json();
}

export const generateAcceptanceCriteria = async (
  userStory: string,
  context = "",
  useInsights = true
): Promise<AcceptanceCriteriaResponse> => {
  const res = await fetch("/api/acceptance-criteria", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      user_story: userStory,
      context,
      use_insights: useInsights,
    }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }

  return res.json();
};

export const generatePRD = async (payload: PRDRequest): Promise<PRDDocument> => {
  const res = await fetch("/api/prd", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }

  return res.json();
};

export const fetchProjects = async (): Promise<ProjectListResponse> => {
  const res = await fetch("/api/projects");
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }
  return res.json();
};

export const saveProject = async (
  name: string,
  description = ""
): Promise<ProjectSummary> => {
  const res = await fetch("/api/projects", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, description }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }
  return res.json();
};

export const loadProject = (projectId: string) =>
  handle(fetch(`/api/projects/${encodeURIComponent(projectId)}/load`, { method: "POST" }));

export const deleteProject = async (projectId: string): Promise<void> => {
  const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }
};

export const fetchTokenUsage = async (): Promise<TokenUsageSummary> => {
  const res = await fetch("/api/token-usage");
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }
  return res.json();
};

export const resetTokenUsage = async (): Promise<TokenUsageSummary> => {
  const res = await fetch("/api/token-usage/reset", { method: "POST" });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }
  return res.json();
};