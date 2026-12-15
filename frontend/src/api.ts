import type { Insights } from "./types";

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

export interface ChatReply { answer: string; sources: { text: string; mentions: number }[] }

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