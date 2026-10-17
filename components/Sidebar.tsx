"use client";

import { useState } from "react";
import type { Conversation } from "@/lib/chat";
import { EditIcon, Logo, SearchIcon, SettingsIcon, SidebarIcon, TrashIcon } from "./icons";

type Props = {
  collapsed: boolean;
  onToggle: () => void;
  conversations: Conversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onOpenSettings: () => void;
};

export function Sidebar({ collapsed, onToggle, conversations, activeId, onSelect, onNew, onDelete, onOpenSettings }: Props) {
  const [filter, setFilter] = useState("");
  const [searching, setSearching] = useState(false);
  const shown = conversations.filter((c) => c.title.toLowerCase().includes(filter.toLowerCase()));

  if (collapsed) {
    return (
      <aside className="hidden md:flex w-[var(--sidebar-width-icon)] shrink-0 flex-col items-center gap-2 border-r border-border-l1 bg-surface-l1 py-3">
        <button onClick={onToggle} className="rounded-xl p-2 text-fg-primary hover:bg-surface-l2" aria-label="Expand sidebar">
          <Logo />
        </button>
        <button onClick={onNew} className="rounded-xl p-2 text-fg-secondary hover:bg-surface-l2 hover:text-fg-primary" aria-label="New chat">
          <EditIcon />
        </button>
        <button
          onClick={onOpenSettings}
          className="mt-auto rounded-xl p-2 text-fg-secondary hover:bg-surface-l2 hover:text-fg-primary"
          aria-label="Settings"
        >
          <SettingsIcon />
        </button>
        <button onClick={onToggle} className="rounded-xl p-2 text-fg-secondary hover:bg-surface-l2" aria-label="Expand sidebar">
          <SidebarIcon />
        </button>
      </aside>
    );
  }

  return (
    <aside className="hidden md:flex w-[var(--sidebar-width)] shrink-0 flex-col border-r border-border-l1 bg-surface-l1">
      <div className="flex items-center justify-between px-4 pt-4 pb-3">
        <button onClick={onNew} aria-label="Home" className="text-fg-primary">
          <Logo />
        </button>
        <div className="flex items-center gap-1 text-fg-secondary">
          <button
            onClick={() => setSearching((s) => !s)}
            className="rounded-lg p-1.5 hover:bg-surface-l2 hover:text-fg-primary"
            aria-label="Search chats"
          >
            <SearchIcon />
          </button>
          <button onClick={onToggle} className="rounded-lg p-1.5 hover:bg-surface-l2 hover:text-fg-primary" aria-label="Collapse sidebar">
            <SidebarIcon />
          </button>
        </div>
      </div>

      {searching && (
        <div className="px-3 pb-2">
          <input
            autoFocus
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search chats"
            className="w-full rounded-xl border border-border-l2 bg-surface-base px-3 py-2 text-sm outline-none placeholder:text-fg-tertiary focus:border-border-l3"
          />
        </div>
      )}

      <nav className="px-2">
        <button
          onClick={onNew}
          className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-[15px] ${
            activeId === null ? "bg-surface-l3 font-medium" : "hover:bg-surface-l2"
          }`}
        >
          <EditIcon />
          Chat
        </button>
      </nav>

      <div className="mt-5 px-5 pb-1 text-sm text-fg-tertiary">Chats</div>
      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {shown.length === 0 && (
          <p className="px-3 py-2 text-sm text-fg-tertiary">{filter ? "No matching chats" : "No chats yet"}</p>
        )}
        {shown.map((c) => (
          <div
            key={c.id}
            className={`group flex items-center rounded-xl ${c.id === activeId ? "bg-surface-l3" : "hover:bg-surface-l2"}`}
          >
            <button onClick={() => onSelect(c.id)} className="min-w-0 flex-1 truncate px-3 py-2 text-left text-[15px]">
              {c.title}
            </button>
            <button
              onClick={() => onDelete(c.id)}
              className="mr-1 hidden rounded-lg p-1.5 text-fg-tertiary hover:text-fg-danger group-hover:block"
              aria-label="Delete chat"
            >
              <TrashIcon />
            </button>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-3 border-t border-border-l1 px-4 py-3">
        <div className="grid size-8 place-items-center rounded-full bg-surface-invert text-sm font-medium text-fg-invert">Y</div>
        <span className="text-[15px]">You</span>
        <button
          onClick={onOpenSettings}
          className="ml-auto rounded-lg p-1.5 text-fg-secondary hover:bg-surface-l2 hover:text-fg-primary"
          aria-label="Settings"
        >
          <SettingsIcon />
        </button>
      </div>
    </aside>
  );
}
