import { FormEvent, useEffect, useRef, useState } from "react";
import { askChat, ChatReply } from "../api";
import "./Chat.css";

type Message = { role: "user" | "assistant"; text: string; sources?: ChatReply["sources"]; error?: boolean };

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
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, busy]);

  async function send(text: string) {
    if (!text.trim() || busy) return;
    setMessages((m) => [...m, { role: "user", text }]);
    setInput(""); setBusy(true);
    try {
      const r = await askChat(text);
      setMessages((m) => [...m, { role: "assistant", text: r.answer, sources: r.sources }]);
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