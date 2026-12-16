
import { useEffect, useRef, useState, type FormEvent } from "react";
import { askChat, type ChatReply } from "../api";
import "./Chat.css";

type Message = {
  role: "user" | "assistant";
  text: string;
  sources?: ChatReply["sources"];
  error?: boolean;
};

const SUGGESTIONS = [
  {
    icon: "✦",
    title: "Top feature requests",
    text: "Which features are requested most?",
  },
  {
    icon: "◎",
    title: "Customer pain points",
    text: "What are users complaining about most?",
  },
  {
    icon: "↗",
    title: "Performance issues",
    text: "Why is the app slow?",
  },
  {
    icon: "◈",
    title: "Pricing feedback",
    text: "Is the pricing too expensive?",
  },
];

export default function Chat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  async function send(text: string) {
    const question = text.trim();

    if (!question || busy) return;

    setMessages((current) => [
      ...current,
      { role: "user", text: question },
    ]);
    setInput("");
    setBusy(true);

    try {
      const reply = await askChat(question);

      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: reply.answer,
          sources: reply.sources,
        },
      ]);
    } catch (err) {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text:
            err instanceof Error
              ? err.message
              : "Something went wrong. Please try again.",
          error: true,
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(input);
  }

  return (
    <section className="pp-chat">
      <header className="pp-chat-header">
        <div className="pp-chat-brand">
          <div className="pp-chat-avatar">✦</div>
          <div>
            <h2>AI Product Assistant</h2>
            <span>
              <i /> Customer feedback intelligence
            </span>
          </div>
        </div>

        <div className="pp-chat-header-actions">
          <span className="pp-chat-powered">AI POWERED</span>
          {messages.length > 0 && (
            <button
              type="button"
              className="pp-chat-clear"
              onClick={() => setMessages([])}
              disabled={busy}
            >
              <span>↻</span> Clear chat
            </button>
          )}
        </div>
      </header>

      <div className="pp-chat-thread">
        {messages.length === 0 && (
          <div className="pp-chat-welcome">
            <div className="pp-chat-welcome-icon">
              <span>✦</span>
            </div>

            <span className="pp-chat-eyebrow">
              YOUR PRODUCT INTELLIGENCE ASSISTANT
            </span>

            <h3>
              Understand your customers.
              <br />
              <span>Make smarter product decisions.</span>
            </h3>

            <p>
              Ask questions about customer pain points, feature requests,
              feedback trends and product opportunities. Answers are generated
              using your loaded customer feedback.
            </p>

            <div className="pp-chat-suggestion-heading">
              <strong>Try asking</strong>
              <span>Suggested questions</span>
            </div>

            <div className="pp-chat-suggestions">
              {SUGGESTIONS.map((suggestion) => (
                <button
                  key={suggestion.text}
                  type="button"
                  onClick={() => void send(suggestion.text)}
                  disabled={busy}
                >
                  <span className="pp-chat-suggestion-icon">
                    {suggestion.icon}
                  </span>
                  <span>
                    <strong>{suggestion.title}</strong>
                    <small>{suggestion.text}</small>
                  </span>
                  <span className="pp-chat-suggestion-arrow">↗</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((message, index) => (
          <article
            key={`${index}-${message.role}`}
            className={`pp-chat-message ${message.role}`}
          >
            {message.role === "assistant" && (
              <div className="pp-chat-message-avatar">✦</div>
            )}

            <div
              className={`pp-chat-bubble${message.error ? " error" : ""}`}
            >
              <span className="pp-chat-message-label">
                {message.role === "user" ? "YOU" : "PRODUCT ASSISTANT"}
              </span>

              <p>{message.text}</p>

              {message.sources && message.sources.length > 0 && (
                <div className="pp-chat-sources">
                  <div className="pp-chat-sources-heading">
                    <span>▤</span>
                    Supporting feedback
                  </div>

                  {message.sources.map((source, sourceIndex) => (
                    <blockquote
                      key={`${source.text}-${sourceIndex}`}
                      className="pp-chat-source"
                    >
                      <p>“{source.text}”</p>
                      <span>{source.mentions} mentions</span>
                    </blockquote>
                  ))}
                </div>
              )}
            </div>
          </article>
        ))}

        {busy && (
          <article className="pp-chat-message assistant">
            <div className="pp-chat-message-avatar">✦</div>
            <div className="pp-chat-bubble pp-chat-typing">
              <span className="pp-chat-message-label">
                PRODUCT ASSISTANT
              </span>
              <div className="pp-chat-typing-content">
                <span /><span /><span />
                <small>Analyzing customer feedback...</small>
              </div>
            </div>
          </article>
        )}

        <div ref={endRef} />
      </div>

      <div className="pp-chat-composer-area">
        <form className="pp-chat-composer" onSubmit={submit}>
          <input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            aria-label="Your question"
            placeholder="Ask anything about your customer feedback..."
            disabled={busy}
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label="Send message"
          >
            <span>↑</span>
            Send
          </button>
        </form>
        <p className="pp-chat-disclaimer">
          AI responses are based on your loaded customer feedback. Verify
          important product decisions against the underlying evidence.
        </p>
      </div>
    </section>
  );
}
