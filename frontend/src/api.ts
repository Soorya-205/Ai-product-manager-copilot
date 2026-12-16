
import type { Insights } from "./types";

// ---------- Acceptance Criteria ----------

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

// ---------- Existing API functions ----------

async function handle(pending: Promise<Response>): Promise<Insights> {
  const res = await pending;

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }

  return res.json();
}

export const loadDemo = () =>
  handle(fetch("/api/demo", { method: "POST" }));

export const uploadFeedback = (file: File) => {
  const form = new FormData();
  form.append("file", file);

  return handle(fetch("/api/upload", {
    method: "POST",
    body: form,
  }));
};

export const fetchInsights = () =>
  handle(fetch("/api/insights"));

export interface ChatReply {
  answer: string;
  sources: { text: string; mentions: number }[];
}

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
  userStory: string
): Promise<AcceptanceCriteriaResponse> => {
  const res = await fetch("/api/acceptance-criteria", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ user_story: userStory }),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }

  return res.json();
};

// ---------- PRD Generation ----------

export interface PRDInput {
  product_name: string;
  problem_statement: string;
  target_users: string;
  goals: string;
  key_features: string;
  constraints?: string;
}

export interface PRD {
  title: string;
  overview: string;
  problem_statement: string;
  goals: string[];
  target_users: string[];

  functional_requirements: {
    id: string;
    requirement: string;
    priority: "High" | "Medium" | "Low";
  }[];

  non_functional_requirements: {
    id: string;
    requirement: string;
  }[];

  user_stories: {
    id: string;
    story: string;
    acceptance_criteria: string[];
  }[];

  success_metrics: string[];
  assumptions: string[];
  dependencies: string[];
  risks: string[];
  out_of_scope: string[];
}

export interface PRDResponse {
  message: string;
  prd: PRD;
}

export async function generatePRD(
  input: PRDInput
): Promise<PRDResponse> {
  const res = await fetch("/api/generate-prd", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.detail ?? `Request failed (${res.status})`);
  }

  return res.json();
}
