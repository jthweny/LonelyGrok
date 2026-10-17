"use client";

import { useEffect, useRef, useState } from "react";
import type { SearchMode } from "@/lib/chat";
import { ArrowUp, ChevronDown, GlobeIcon, StopIcon } from "./icons";

type Props = {
  onSend: (text: string) => void;
  onStop: () => void;
  busy: boolean;
  searchMode: SearchMode;
  onSearchModeChange: (m: SearchMode) => void;
  autoFocus?: boolean;
  modelLabel: string;
  providerLabel: string;
  onOpenSettings: () => void;
};

export function Composer({
  onSend,
  onStop,
  busy,
  searchMode,
  onSearchModeChange,
  autoFocus,
  modelLabel,
  providerLabel,
  onOpenSettings,
}: Props) {
  const [text, setText] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 240) + "px";
  }, [text]);

  const submit = () => {
    const t = text.trim();
    if (!t || busy) return;
    onSend(t);
    setText("");
  };

  return (
    <div className="w-full rounded-[2rem] border border-border-l2 bg-surface-base shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition-colors focus-within:border-border-l3">
      <textarea
        ref={ref}
        autoFocus={autoFocus}
        rows={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
        placeholder="What do you want to know?"
        className="block w-full resize-none bg-transparent px-6 pt-5 pb-2 text-[17px] leading-relaxed outline-none placeholder:text-fg-tertiary"
      />
      <div className="flex items-center gap-2 px-3 pb-3">
        <button
          onClick={() => onSearchModeChange(searchMode === "auto" ? "off" : "auto")}
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors ${
            searchMode === "auto"
              ? "border-fg-link/30 bg-fg-link/10 text-fg-link"
              : "border-border-l2 text-fg-secondary hover:bg-surface-l2"
          }`}
          title="Let Grok search the web and X when needed"
        >
          <GlobeIcon />
          Search
        </button>

        <div className="relative ml-auto">
          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-1 rounded-full px-3 py-1.5 text-[15px] font-medium text-fg-primary hover:bg-surface-l2"
          >
            <span className="max-w-[12rem] truncate">{modelLabel}</span>
            <ChevronDown className="size-4 text-fg-secondary" />
          </button>
          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 bottom-full z-20 mb-2 w-64 rounded-2xl border border-border-l2 bg-surface-base p-1.5 shadow-lg">
                <div className="rounded-xl bg-surface-l2 px-3 py-2.5">
                  <div className="truncate text-sm font-medium">{modelLabel}</div>
                  <div className="text-xs text-fg-secondary">via {providerLabel}</div>
                </div>
                <button
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenSettings();
                  }}
                  className="mt-1 w-full rounded-xl px-3 py-2 text-left text-sm text-fg-secondary hover:bg-surface-l2 hover:text-fg-primary"
                >
                  Change model in Settings…
                </button>
              </div>
            </>
          )}
        </div>

        {busy ? (
          <button
            onClick={onStop}
            className="grid size-10 place-items-center rounded-full bg-surface-invert text-fg-invert"
            aria-label="Stop"
          >
            <StopIcon />
          </button>
        ) : (
          <button
            onClick={submit}
            disabled={!text.trim()}
            className="grid size-10 place-items-center rounded-full bg-surface-invert text-fg-invert transition-opacity disabled:opacity-25"
            aria-label="Send"
          >
            <ArrowUp />
          </button>
        )}
      </div>
    </div>
  );
}
