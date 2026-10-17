"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Composer } from "@/components/Composer";
import { MessageView } from "@/components/MessageView";
import { SettingsDialog } from "@/components/SettingsDialog";
import { Sidebar } from "@/components/Sidebar";
import { EditIcon, Logo, SettingsIcon } from "@/components/icons";
import {
  activeModelLabel,
  EMPTY_SETTINGS,
  loadSettings,
  saveSettings,
  type ServerConfig,
  type Settings,
} from "@/lib/settings";
import {
  loadConversations,
  readStream,
  saveConversations,
  titleFrom,
  uid,
  type Conversation,
  type Message,
  type SearchMode,
} from "@/lib/chat";

export default function Home() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [searchMode, setSearchMode] = useState<SearchMode>("auto");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [settings, setSettings] = useState<Settings>(EMPTY_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [serverConfig, setServerConfig] = useState<ServerConfig | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  useEffect(() => {
    setConversations(loadConversations());
    setSettings(loadSettings());
    setLoaded(true);
    fetch("/api/config")
      .then((r) => r.json())
      .then(setServerConfig)
      .catch(() => {});
  }, []);

  useEffect(() => {
    // don't persist mid-stream partial flags
    if (loaded) saveConversations(conversations.map((c) => ({ ...c, messages: c.messages.map((m) => ({ ...m, streaming: false })) })));
  }, [conversations, loaded]);

  const active = conversations.find((c) => c.id === activeId) ?? null;

  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [active?.messages]);

  const patchMessage = useCallback((convoId: string, msgId: string, fn: (m: Message) => Message) => {
    setConversations((cs) =>
      cs.map((c) =>
        c.id === convoId ? { ...c, updatedAt: Date.now(), messages: c.messages.map((m) => (m.id === msgId ? fn(m) : m)) } : c,
      ),
    );
  }, []);

  const run = useCallback(
    async (convoId: string, history: Message[]) => {
      const assistantId = uid();
      setConversations((cs) =>
        cs.map((c) =>
          c.id === convoId
            ? { ...c, messages: [...history, { id: assistantId, role: "assistant", content: "", tools: [], streaming: true }] }
            : c,
        ),
      );
      setBusy(true);
      stickToBottom.current = true;
      const ac = new AbortController();
      abortRef.current = ac;

      try {
        const res = await fetch("/api/chat", {
          method: "POST",
          signal: ac.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            searchMode,
            settings,
            messages: history.filter((m) => m.content).map((m) => ({ role: m.role, content: m.content })),
          }),
        });
        if (!res.ok || !res.body) throw new Error((await res.text()) || `Request failed (${res.status})`);

        for await (const ev of readStream(res)) {
          if (ev.type === "token") {
            patchMessage(convoId, assistantId, (m) => ({ ...m, content: m.content + ev.text }));
          } else if (ev.type === "tool") {
            const { type: _t, ...step } = ev;
            patchMessage(convoId, assistantId, (m) => {
              const tools = m.tools ?? [];
              const i = tools.findIndex((t) => t.id === step.id);
              return { ...m, tools: i < 0 ? [...tools, step] : tools.map((t, j) => (j === i ? { ...t, ...step } : t)) };
            });
          } else if (ev.type === "error") {
            patchMessage(convoId, assistantId, (m) => ({ ...m, error: ev.message }));
          }
        }
      } catch (err) {
        if (!ac.signal.aborted) {
          const message = err instanceof Error ? err.message : String(err);
          patchMessage(convoId, assistantId, (m) => ({ ...m, error: message }));
        }
      } finally {
        patchMessage(convoId, assistantId, (m) => ({
          ...m,
          streaming: false,
          tools: m.tools?.map((t) => (t.status === "running" ? { ...t, status: "error", error: "Stopped" } : t)),
        }));
        setBusy(false);
        abortRef.current = null;
      }
    },
    [patchMessage, searchMode, settings],
  );

  const send = (text: string) => {
    const userMsg: Message = { id: uid(), role: "user", content: text };
    let convoId = activeId;
    let history: Message[];
    if (!active) {
      convoId = uid();
      history = [userMsg];
      setConversations((cs) => [{ id: convoId!, title: titleFrom(text), messages: history, updatedAt: Date.now() }, ...cs]);
      setActiveId(convoId);
    } else {
      history = [...active.messages, userMsg];
    }
    run(convoId!, history);
  };

  const retry = () => {
    if (!active || busy) return;
    const msgs = active.messages;
    const lastUser = msgs.map((m) => m.role).lastIndexOf("user");
    if (lastUser >= 0) run(active.id, msgs.slice(0, lastUser + 1));
  };

  const newChat = () => {
    abortRef.current?.abort();
    setActiveId(null);
  };

  const deleteChat = (id: string) => {
    if (id === activeId) newChat();
    setConversations((cs) => cs.filter((c) => c.id !== id));
  };

  const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);

  const composer = (
    <Composer
      onSend={send}
      onStop={() => abortRef.current?.abort()}
      busy={busy}
      searchMode={searchMode}
      onSearchModeChange={setSearchMode}
      autoFocus
      modelLabel={activeModelLabel(settings, serverConfig)}
      providerLabel={settings.provider === "openai" ? "OpenAI-compatible API" : "Azure AI Foundry"}
      onOpenSettings={() => setSettingsOpen(true)}
    />
  );

  return (
    <div className="flex h-svh overflow-hidden">
      <Sidebar
        collapsed={collapsed}
        onToggle={() => setCollapsed((c) => !c)}
        conversations={sorted}
        activeId={activeId}
        onSelect={(id) => {
          if (!busy) setActiveId(id);
        }}
        onNew={newChat}
        onDelete={deleteChat}
        onOpenSettings={() => setSettingsOpen(true)}
      />
      <SettingsDialog
        open={settingsOpen}
        settings={settings}
        onClose={() => setSettingsOpen(false)}
        onSave={(s) => {
          setSettings(s);
          saveSettings(s);
        }}
      />

      <main className="relative flex min-w-0 flex-1 flex-col">
        {/* mobile header */}
        <div className="flex items-center justify-between px-4 py-3 md:hidden">
          <Logo />
          <div className="flex gap-1">
            <button onClick={() => setSettingsOpen(true)} className="rounded-lg p-1.5 text-fg-secondary" aria-label="Settings">
              <SettingsIcon />
            </button>
            <button onClick={newChat} className="rounded-lg p-1.5 text-fg-secondary" aria-label="New chat">
              <EditIcon />
            </button>
          </div>
        </div>

        {!active ? (
          <div className="flex flex-1 flex-col items-center justify-center px-4 pb-[12vh]">
            <h1 className="mb-8 text-center text-3xl font-semibold tracking-tight md:text-[2.1rem]">What do you want to know?</h1>
            <div className="w-full max-w-[48rem]">{composer}</div>
            <p className="mt-4 text-center text-sm text-fg-tertiary">
              Grok 4.1 Fast on Azure AI Foundry · live search via xAI
            </p>
          </div>
        ) : (
          <>
            <div
              ref={scrollRef}
              onScroll={(e) => {
                const el = e.currentTarget;
                stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
              }}
              className="flex-1 overflow-y-auto"
            >
              <div className="mx-auto w-full max-w-[48rem] space-y-8 px-4 pt-10 pb-8 md:px-6">
                {active.messages.map((m, i) => (
                  <MessageView key={m.id} message={m} isLast={i === active.messages.length - 1} onRetry={retry} />
                ))}
              </div>
            </div>
            <div className="mx-auto w-full max-w-[48rem] px-4 pb-4 md:px-6">
              {composer}
              <p className="mt-2 text-center text-xs text-fg-tertiary">Grok can make mistakes. Check important info.</p>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
