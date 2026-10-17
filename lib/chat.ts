// Client-side chat types, persistence and stream reader.

export type Source = { url: string; title?: string };

export type ToolStep = {
  id: string;
  tool: "web_search" | "x_search";
  query: string;
  status: "running" | "done" | "error";
  sources?: Source[];
  error?: string;
};

export type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  tools?: ToolStep[];
  error?: string;
  streaming?: boolean;
};

export type Conversation = {
  id: string;
  title: string;
  messages: Message[];
  updatedAt: number;
};

export type SearchMode = "auto" | "off";

const STORAGE_KEY = "lonelygrok.conversations.v1";

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Conversation[]) : [];
  } catch {
    return [];
  }
}

export function saveConversations(convos: Conversation[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(convos));
  } catch {}
}

export function titleFrom(text: string) {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > 48 ? t.slice(0, 48) + "…" : t || "New chat";
}

export type StreamEvent =
  | { type: "token"; text: string }
  | ({ type: "tool" } & ToolStep)
  | { type: "error"; message: string }
  | { type: "done" };

export async function* readStream(res: Response): AsyncGenerator<StreamEvent> {
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (line) yield JSON.parse(line) as StreamEvent;
    }
  }
}

export function hostname(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
