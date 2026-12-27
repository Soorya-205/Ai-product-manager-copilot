import { FormEvent, useEffect, useRef, useState } from "react";
import { askChat, AnswerValidation, ChatReply, TokenUsage } from "../api";
import "./Chat.css";

type Message = { role: "user" | "assistant"; text: string; sources?: ChatReply["sources"]; usage?: TokenUsage | null; validation?: AnswerValidation | null; error?: boolean };

const MAX_SAVED = 100;      // keep the newest 100 messages per chat

function loadHistory(key: string): Message[] {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.text === "string") : [];
  } catch { return []; }      // private window or broken data: start with an empty chat
}

function saveHistory(key: string, messages: Message[]) {
  try {
    const keep = messages.filter((m) => !m.error).slice(-MAX_SAVED);
    if (keep.length) localStorage.setItem(key, JSON.stringify(keep));
    else localStorage.removeItem(key);
  } catch { /* storage full or blocked: the chat still works, it just won't be remembered */ }
}

const SUGGESTIONS = [
  "Which features are requested most?",
  "What are users complaining about most?",
  "Why is the app slow?",
  "Is the pricing too expensive?",
];

export default function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const total = messages.reduce(
    (t, m) => ({
      prompt: t.prompt + (m.usage?.prompt_tokens ?? 0),
      completion: t.completion + (m.usage?.completion_tokens ?? 0),
      all: t.all + (m.usage?.total_tokens ?? 0),
      calls: t.calls + (m.usage ? 1 : 0),
    }),
    { prompt: 0, completion: 0, all: 0, calls: 0 },
  );
  // History is kept per project (or per dataset when there is no project), so each chat matches its data.
  const [storageKey, setStorageKey] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/health")
      .then((r) => r.json())
      .catch(() => ({}))
      .then((h: { active_project_id?: string | null; source?: string | null }) => {
        if (!alive) return;
        const key = `chat-history:${h.active_project_id ?? h.source ?? "default"}`;
        setMessages(loadHistory(key));
        setStorageKey(key);
      });
    return () => { alive = false; };
  }, []);

  useEffect(() => { if (storageKey) saveHistory(storageKey, messages); }, [storageKey, messages]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, busy]);

  async function send(text: string) {
    if (!text.trim() || busy || !storageKey) return;
    setMessages((m) => [...m, { role: "user", text }]);
    setInput(""); setBusy(true);
    try {
      const r = await askChat(text);
      setMessages((m) => [...m, { role: "assistant", text: r.answer, sources: r.sources, usage: r.usage, validation: r.validation }]);
    } catch (err) {
      setMessages((m) => [...m, { role: "assistant", text: (err as Error).message, error: true }]);
    } finally { setBusy(false); }
  }

  function submit(e: FormEvent) { e.preventDefault(); send(input); }

  return (
    <div className="chat">
      <div className="chat-head">
        <div className="chat-avatar">✦</div>
        <div><b>AI Product Assistant</b><small>Answers come from your customer feedback</small></div>
        {total.calls > 0 && (
          <span className="token-total" title={`Prompt ${total.prompt} + completion ${total.completion}`}>
            Session: {total.all.toLocaleString()} tokens · {total.calls} AI {total.calls === 1 ? "call" : "calls"}
          </span>
        )}
        {messages.length > 0 && <button type="button" className="chat-clear" onClick={() => setMessages([])}>Clear chat</button>}
      </div>

      <div className="chat-thread">
        {messages.length === 0 && (
          <div className="chat-welcome">
            <div className="chat-avatar big">✦</div>
            <h3>How can I help with your product?</h3>
            <p>Ask about pain points, feature requests or trends. Load feedback first.</p>
            <div className="chat-suggestions">
              {SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => send(s)}>{s}</button>)}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            {m.role === "assistant" && <div className="chat-avatar">✦</div>}
            <div className={`bubble${m.error ? " error" : ""}`}>
              <p>{m.text}</p>
              {m.role === "assistant" && !m.error && (
                <div className="token-line">
                  {m.usage
                    ? `${m.usage.total_tokens} tokens (${m.usage.prompt_tokens} in + ${m.usage.completion_tokens} out) · ${m.usage.model}`
                    : "0 tokens · answered without the LLM"}
                </div>
              )}
              {m.validation && (
                <details className={`validation ${m.validation.status}`}>
                  <summary>
                    {m.validation.status === "warning"
                      ? "⚠ Check this answer against the sources"
                      : m.validation.status === "computed"
                        ? "✓ Computed from the analysis"
                        : "✓ Checked against the source comments"}
                  </summary>
                  <ul>
                    {m.validation.checks.map((c) => (
                      <li key={c.name} className={c.passed ? "ok" : "bad"}>{c.skipped ? "–" : c.passed ? "✓" : "✕"} {c.detail}</li>
                    ))}
                  </ul>
                </details>
              )}
              {m.sources && m.sources.length > 0 && (
                <div className="sources">
                  <span>Sources</span>
                  {m.sources.map((s) => <q key={s.text}>{s.text} <em>{s.mentions} mentions</em></q>)}
                </div>
              )}
            </div>
          </div>
        ))}
        {busy && <div className="msg assistant"><div className="chat-avatar">✦</div><div className="bubble typing"><i /><i /><i /></div></div>}
        <div ref={endRef} />
      </div>

      <form className="chat-input" onSubmit={submit}>
        <input value={input} onChange={(e) => setInput(e.target.value)} aria-label="Your question"
          placeholder="Ask about your customer feedback…" />
        <button className="btn primary" type="submit" disabled={busy || !input.trim()}>Send</button>
      </form>
    </div>
  );
}