"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { hostname, type Message, type Source, type ToolStep } from "@/lib/chat";
import { CheckIcon, ChevronDown, CopyIcon, GlobeIcon, RetryIcon, Spinner, XLogo } from "./icons";

export function MessageView({ message, onRetry, isLast }: { message: Message; onRetry?: () => void; isLast: boolean }) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap rounded-3xl rounded-br-lg border border-border-l1 bg-surface-l2 px-5 py-3 text-[16px] leading-relaxed">
          {message.content}
        </div>
      </div>
    );
  }

  const tools = message.tools ?? [];
  const sources = dedupe(tools.flatMap((t) => t.sources ?? []));
  const thinking = message.streaming && !message.content && tools.every((t) => t.status !== "running");

  return (
    <div className="group/msg">
      {tools.length > 0 && <ToolTimeline tools={tools} />}

      {thinking && <div className="shimmer-text py-1 text-[15px]">Thinking…</div>}

      {message.content && (
        <div className={`answer ${message.streaming ? "cursor" : ""}`}>
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{ a: (props) => <a {...props} target="_blank" rel="noreferrer" /> }}
          >
            {message.content}
          </ReactMarkdown>
        </div>
      )}

      {message.error && (
        <div className="mt-3 rounded-2xl border border-fg-danger/30 bg-fg-danger/5 px-4 py-3 text-sm text-fg-danger">
          {message.error}
        </div>
      )}

      {!message.streaming && sources.length > 0 && <SourceStrip sources={sources} />}

      {!message.streaming && (message.content || message.error) && (
        <Actions text={message.content} onRetry={isLast ? onRetry : undefined} visible={isLast} />
      )}
    </div>
  );
}

function ToolTimeline({ tools }: { tools: ToolStep[] }) {
  const [open, setOpen] = useState(false);
  const running = tools.some((t) => t.status === "running");
  const total = dedupe(tools.flatMap((t) => t.sources ?? [])).length;

  return (
    <div className="mb-3">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2 rounded-full py-1 text-[14px] text-fg-secondary hover:text-fg-primary"
      >
        {running ? <Spinner /> : <GlobeIcon className="size-4" />}
        <span className={running ? "shimmer-text" : ""}>
          {running
            ? `Searching ${tools.find((t) => t.status === "running")?.tool === "x_search" ? "X" : "the web"}…`
            : `Searched ${tools.length} ${tools.length === 1 ? "query" : "queries"} · ${total} sources`}
        </span>
        <ChevronDown className={`size-4 transition-transform ${open || running ? "rotate-180" : ""}`} />
      </button>

      {(open || running) && (
        <div className="mt-2 ml-2 space-y-3 border-l border-border-l2 pl-4">
          {tools.map((t) => (
            <div key={t.id}>
              <div className="flex items-center gap-2 text-[14px]">
                {t.tool === "x_search" ? <XLogo /> : <GlobeIcon className="size-3.5" />}
                <span className="text-fg-secondary">{t.tool === "x_search" ? "Searching X for" : "Searching the web for"}</span>
                <span className="truncate font-medium">{t.query}</span>
                {t.status === "running" && <Spinner />}
              </div>
              {t.status === "error" && <div className="mt-1 text-xs text-fg-danger">{t.error}</div>}
              {t.sources && t.sources.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {t.sources.slice(0, 8).map((s) => (
                    <SourceChip key={s.url} source={s} />
                  ))}
                  {t.sources.length > 8 && (
                    <span className="px-2 py-1 text-xs text-fg-tertiary">+{t.sources.length - 8} more</span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SourceChip({ source }: { source: Source }) {
  const host = hostname(source.url);
  return (
    <a
      href={source.url}
      target="_blank"
      rel="noreferrer"
      title={source.title || source.url}
      className="flex max-w-[220px] items-center gap-1.5 rounded-full border border-border-l1 bg-surface-l1 px-2.5 py-1 text-xs text-fg-secondary hover:bg-surface-l2 hover:text-fg-primary"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`https://www.google.com/s2/favicons?domain=${host}&sz=32`} alt="" className="size-3.5 rounded-sm" />
      <span className="truncate">{host}</span>
    </a>
  );
}

function SourceStrip({ sources }: { sources: Source[] }) {
  return (
    <div className="mt-4 flex flex-wrap gap-1.5">
      {sources.slice(0, 6).map((s) => (
        <SourceChip key={s.url} source={s} />
      ))}
    </div>
  );
}

function Actions({ text, onRetry, visible }: { text: string; onRetry?: () => void; visible: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <div
      className={`mt-2 flex items-center gap-1 text-fg-tertiary transition-opacity group-hover/msg:opacity-100 ${
        visible ? "opacity-100" : "opacity-0"
      }`}
    >
      {text && (
        <button
          onClick={() => {
            navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
          className="rounded-full p-2 hover:bg-surface-l2 hover:text-fg-primary"
          aria-label="Copy"
        >
          {copied ? <CheckIcon /> : <CopyIcon />}
        </button>
      )}
      {onRetry && (
        <button onClick={onRetry} className="rounded-full p-2 hover:bg-surface-l2 hover:text-fg-primary" aria-label="Regenerate">
          <RetryIcon />
        </button>
      )}
    </div>
  );
}

function dedupe(sources: Source[]) {
  const m = new Map<string, Source>();
  for (const s of sources) if (!m.has(s.url)) m.set(s.url, s);
  return [...m.values()];
}
