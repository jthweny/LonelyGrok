"use client";

import { useEffect, useState } from "react";
import { DEFAULT_SYSTEM_PROMPT } from "@/lib/prompt";
import type { ServerConfig, Settings } from "@/lib/settings";
import { CloseIcon, EyeIcon } from "./icons";

type Tab = "prompt" | "keys";

type Props = {
  open: boolean;
  settings: Settings;
  onSave: (s: Settings) => void;
  onClose: () => void;
};

export function SettingsDialog({ open, settings, onSave, onClose }: Props) {
  const [tab, setTab] = useState<Tab>("prompt");
  const [draft, setDraft] = useState(settings);
  const [server, setServer] = useState<ServerConfig | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(settings);
    fetch("/api/config")
      .then((r) => r.json())
      .then(setServer)
      .catch(() => setServer(null));
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(settings);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/30 p-4 backdrop-blur-[2px]" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Settings"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[min(44rem,90svh)] w-full max-w-[44rem] flex-col overflow-hidden rounded-3xl border border-border-l2 bg-surface-base shadow-2xl"
      >
        <div className="flex items-center justify-between px-6 pt-5 pb-3">
          <h2 className="text-lg font-semibold">Settings</h2>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-fg-secondary hover:bg-surface-l2"
            aria-label="Close"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="flex gap-1 px-5">
          {(
            [
              ["prompt", "System prompt"],
              ["keys", "API keys"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`rounded-full px-4 py-1.5 text-sm ${
                tab === id ? "bg-surface-l3 font-medium text-fg-primary" : "text-fg-secondary hover:bg-surface-l2"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {tab === "prompt" ? (
            <div className="space-y-3">
              <p className="text-sm text-fg-secondary">
                Instructions sent to Grok at the start of every chat. Today&apos;s date and the search instructions are
                added automatically.
              </p>
              <textarea
                value={draft.systemPrompt}
                onChange={(e) => set("systemPrompt", e.target.value)}
                placeholder={DEFAULT_SYSTEM_PROMPT}
                rows={12}
                className="w-full resize-y rounded-2xl border border-border-l2 bg-surface-l1 px-4 py-3 font-mono text-sm leading-relaxed outline-none placeholder:text-fg-tertiary focus:border-border-l3"
              />
              <div className="flex items-center justify-between text-xs text-fg-tertiary">
                <span>
                  {draft.systemPrompt.trim()
                    ? "Using your custom prompt"
                    : "Empty: the default prompt (shown above) is used"}
                </span>
                <div className="flex gap-3">
                  <button className="hover:text-fg-primary" onClick={() => set("systemPrompt", DEFAULT_SYSTEM_PROMPT)}>
                    Start from default
                  </button>
                  <button className="hover:text-fg-primary" onClick={() => set("systemPrompt", "")}>
                    Clear
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <p className="text-sm text-fg-secondary">
                Keys are stored only in this browser and sent to your local server. Leave a field empty to use the value
                from <code className="rounded bg-surface-l2 px-1 py-0.5 text-xs">.env.local</code>.
              </p>

              <Section title="Search · xAI">
                <Field
                  label="xAI API key"
                  secret
                  value={draft.xaiApiKey}
                  onChange={(v) => set("xaiApiKey", v)}
                  placeholder="xai-…"
                  fallback={server?.xaiApiKey}
                />
              </Section>

              <Section title="Chat model provider">
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["foundry", "Azure AI Foundry", "Grok 4.1 on your Foundry resource"],
                      ["openai", "OpenAI-compatible", "OpenAI, OpenRouter, Groq, Ollama, LM Studio…"],
                    ] as const
                  ).map(([id, name, hint]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => set("provider", id)}
                      className={`rounded-2xl border px-4 py-3 text-left transition-colors ${
                        draft.provider === id
                          ? "border-fg-primary bg-surface-l2"
                          : "border-border-l2 hover:bg-surface-l1"
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-medium">
                        <span
                          className={`grid size-4 place-items-center rounded-full border ${
                            draft.provider === id ? "border-fg-primary" : "border-border-l3"
                          }`}
                        >
                          {draft.provider === id && <span className="size-2 rounded-full bg-fg-primary" />}
                        </span>
                        {name}
                      </div>
                      <div className="mt-1 pl-6 text-xs text-fg-secondary">{hint}</div>
                    </button>
                  ))}
                </div>
              </Section>

              {/* the selected provider's section is shown first */}
              <div className="flex flex-col gap-6">
                <Section title="Azure AI Foundry" muted={draft.provider !== "foundry"}>
                  <Field
                    label="Endpoint URL"
                    value={draft.foundryEndpoint}
                    onChange={(v) => set("foundryEndpoint", v)}
                    placeholder="https://<resource>.services.ai.azure.com/openai/v1/chat/completions"
                    fallback={server?.foundryEndpoint}
                  />
                  <Field
                    label="API key"
                    secret
                    value={draft.foundryApiKey}
                    onChange={(v) => set("foundryApiKey", v)}
                    placeholder="Foundry key"
                    fallback={server?.foundryApiKey}
                  />
                  <Field
                    label="Model / deployment name"
                    value={draft.foundryModel}
                    onChange={(v) => set("foundryModel", v)}
                    placeholder={server?.foundryModel ?? "grok-4-1-fast-non-reasoning"}
                    fallback
                    fallbackText="Default"
                  />
                </Section>

                <Section
                  title="OpenAI-compatible"
                  muted={draft.provider !== "openai"}
                  className={draft.provider === "openai" ? "order-first" : ""}
                >
                  <Field
                    label="Base URL"
                    value={draft.openaiBaseUrl}
                    onChange={(v) => set("openaiBaseUrl", v)}
                    placeholder="https://api.openai.com/v1"
                    fallback={server?.openaiBaseUrl}
                  />
                  <Field
                    label="API key"
                    secret
                    value={draft.openaiApiKey}
                    onChange={(v) => set("openaiApiKey", v)}
                    placeholder="sk-…  (optional for local servers)"
                    fallback={server?.openaiApiKey}
                    missingText="Optional"
                  />
                  <Field
                    label="Model"
                    value={draft.openaiModel}
                    onChange={(v) => set("openaiModel", v)}
                    placeholder={server?.openaiModel || "gpt-4.1, openai/gpt-4o, llama3.1…"}
                    fallback={!!server?.openaiModel}
                  />
                  <p className="text-xs text-fg-tertiary">
                    Any API that implements <code className="rounded bg-surface-l2 px-1">/chat/completions</code>. Web
                    and X search work if the model supports tool calling.
                  </p>
                </Section>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border-l1 px-6 py-4">
          <button onClick={onClose} className="rounded-full px-4 py-2 text-sm text-fg-secondary hover:bg-surface-l2">
            Cancel
          </button>
          <button
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            disabled={!dirty}
            className="rounded-full bg-surface-invert px-5 py-2 text-sm font-medium text-fg-invert disabled:opacity-30"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}

function Section({
  title,
  children,
  muted,
  className = "",
}: {
  title: string;
  children: React.ReactNode;
  muted?: boolean;
  className?: string;
}) {
  return (
    <div className={`space-y-3 transition-opacity ${muted ? "opacity-50 hover:opacity-80" : ""} ${className}`}>
      <h3 className="text-sm font-medium">
        {title}
        {muted && <span className="ml-2 text-xs font-normal text-fg-tertiary">not in use</span>}
      </h3>
      {children}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  secret,
  fallback,
  fallbackText = "Using .env.local",
  missingText = "Not set",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  secret?: boolean;
  fallback?: boolean;
  fallbackText?: string;
  missingText?: string;
}) {
  const [show, setShow] = useState(false);
  const status = value.trim()
    ? { text: "Set here", cls: "text-fg-link" }
    : fallback
      ? { text: fallbackText, cls: "text-fg-tertiary" }
      : { text: missingText, cls: missingText === "Not set" ? "text-fg-danger" : "text-fg-tertiary" };

  return (
    <label className="block">
      <div className="mb-1.5 flex items-center justify-between text-sm">
        <span className="text-fg-secondary">{label}</span>
        <span className={`text-xs ${status.cls}`}>{status.text}</span>
      </div>
      <div className="flex items-center rounded-xl border border-border-l2 bg-surface-l1 focus-within:border-border-l3">
        <input
          type={secret && !show ? "password" : "text"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          spellCheck={false}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent px-3 py-2.5 font-mono text-sm outline-none placeholder:text-fg-tertiary"
        />
        {secret && (
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className={`mr-1 rounded-lg p-2 ${show ? "text-fg-primary" : "text-fg-tertiary"} hover:bg-surface-l2`}
            aria-label={show ? "Hide key" : "Show key"}
          >
            <EyeIcon />
          </button>
        )}
      </div>
    </label>
  );
}
