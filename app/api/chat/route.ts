// Chat endpoint: streams NDJSON events to the browser.
// Grok 4.1 (Azure AI Foundry) is the chat model; when it calls the web_search /
// x_search tools we run them through xAI search and feed the results back.
import { DEFAULT_SYSTEM_PROMPT, runtimeInstructions } from "@/lib/prompt";
import { runSearch, type SearchKind } from "@/lib/search";
import { DEFAULT_FOUNDRY_MODEL, type Settings } from "@/lib/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ClientMessage = { role: "user" | "assistant"; content: string };
type SearchMode = "auto" | "off";

type ToolCall = { id: string; name: string; arguments: string };

const MAX_ROUNDS = 4;

const TOOLS = [
  {
    type: "function",
    function: {
      name: "web_search",
      description:
        "Search the web for current or factual information. Use for news, recent events, prices, " +
        "facts you are unsure about, or anything after your training cutoff.",
      parameters: {
        type: "object",
        properties: { query: { type: "string", description: "A focused search query" } },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "x_search",
      description:
        "Search posts on X (Twitter). Use for real-time reactions, breaking news, or what people/accounts are saying.",
      parameters: {
        type: "object",
        properties: { query: { type: "string", description: "A focused search query" } },
        required: ["query"],
      },
    },
  },
];

export async function POST(req: Request) {
  const {
    messages,
    searchMode = "auto",
    settings = {},
  } = (await req.json()) as {
    messages: ClientMessage[];
    searchMode?: SearchMode;
    settings?: Partial<Settings>;
  };

  const target = resolveTarget(settings);
  if ("error" in target) return new Response(target.error, { status: 400 });
  const { endpoint, headers: authHeaders, model, label } = target;
  const xaiKey = settings.xaiApiKey?.trim() || undefined;
  const persona = settings.systemPrompt?.trim() || DEFAULT_SYSTEM_PROMPT;

  const searchEnabled = searchMode !== "off";
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: Record<string, unknown>) =>
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));

      // OpenAI-format transcript that grows as tools run
      const convo: Record<string, unknown>[] = [
        { role: "system", content: `${persona}\n\n${runtimeInstructions(searchEnabled)}` },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
      ];

      try {
        for (let round = 0; round < MAX_ROUNDS; round++) {
          const allowTools = searchEnabled && round < MAX_ROUNDS - 1;
          const res = await fetch(endpoint, {
            method: "POST",
            signal: req.signal,
            headers: { ...authHeaders, "Content-Type": "application/json" },
            body: JSON.stringify({
              model,
              stream: true,
              messages: convo,
              ...(allowTools ? { tools: TOOLS } : {}),
            }),
          });
          if (!res.ok || !res.body) {
            throw new Error(`${label} error ${res.status}: ${(await res.text()).slice(0, 300)}`);
          }

          const { text, toolCalls } = await pumpCompletion(res.body, (t) => send({ type: "token", text: t }));

          if (toolCalls.length === 0) break;

          convo.push({
            role: "assistant",
            content: text || null,
            tool_calls: toolCalls.map((c) => ({
              id: c.id,
              type: "function",
              function: { name: c.name, arguments: c.arguments },
            })),
          });

          // Run this round's searches in parallel, like Grok's tool cards
          const results = await Promise.all(
            toolCalls.map(async (call) => {
              let query = "";
              try {
                query = JSON.parse(call.arguments || "{}").query ?? "";
              } catch {}
              send({ type: "tool", id: call.id, tool: call.name, query, status: "running" });
              try {
                const r = await runSearch(call.name as SearchKind, query, req.signal, xaiKey);
                send({ type: "tool", id: call.id, tool: call.name, query, status: "done", sources: r.sources });
                return { call, content: r.digest || "No results." };
              } catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                send({ type: "tool", id: call.id, tool: call.name, query, status: "error", error: message });
                return { call, content: `Search failed: ${message}` };
              }
            }),
          );

          for (const { call, content } of results) {
            convo.push({ role: "tool", tool_call_id: call.id, content });
          }
        }
        send({ type: "done" });
      } catch (err) {
        if (!req.signal.aborted) {
          send({ type: "error", message: err instanceof Error ? err.message : String(err) });
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}

// Picks the chat-completions endpoint for the selected provider.
// Values from the Settings dialog win; .env.local is the fallback.
function resolveTarget(
  s: Partial<Settings>,
): { endpoint: string; headers: Record<string, string>; model: string; label: string } | { error: string } {
  if (s.provider === "openai") {
    const base = s.openaiBaseUrl?.trim() || process.env.OPENAI_BASE_URL || "";
    const key = s.openaiApiKey?.trim() || process.env.OPENAI_API_KEY || "";
    const model = s.openaiModel?.trim() || process.env.OPENAI_MODEL || "";
    if (!base || !model) return { error: "Missing OpenAI-compatible base URL or model: add them in Settings" };
    // Accept either a base URL (…/v1) or the full …/chat/completions URL
    const trimmed = base.replace(/\/+$/, "");
    const endpoint = /\/chat\/completions$/.test(trimmed) ? trimmed : `${trimmed}/chat/completions`;
    // Key is optional for local servers (Ollama, LM Studio, vLLM…)
    return { endpoint, headers: key ? { Authorization: `Bearer ${key}` } : {}, model, label: "OpenAI-compatible" };
  }

  const endpoint = s.foundryEndpoint?.trim() || process.env.FOUNDRY_ENDPOINT || "";
  const key = s.foundryApiKey?.trim() || process.env.FOUNDRY_API_KEY || "";
  const model = s.foundryModel?.trim() || process.env.FOUNDRY_MODEL || DEFAULT_FOUNDRY_MODEL;
  if (!endpoint || !key) return { error: "Missing Foundry endpoint or API key: add them in Settings or .env.local" };
  return { endpoint, headers: { "api-key": key }, model, label: "Foundry" };
}

// Reads an OpenAI-style SSE stream, forwarding text deltas and assembling tool calls.
async function pumpCompletion(body: ReadableStream<Uint8Array>, onText: (t: string) => void) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const calls: ToolCall[] = [];
  let text = "";
  let buf = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (data === "[DONE]") continue;
      let chunk;
      try {
        chunk = JSON.parse(data);
      } catch {
        continue;
      }
      const delta = chunk.choices?.[0]?.delta;
      if (!delta) continue;
      if (delta.content) {
        text += delta.content;
        onText(delta.content);
      }
      for (const tc of delta.tool_calls ?? []) {
        const i = tc.index ?? 0;
        calls[i] ??= { id: "", name: "", arguments: "" };
        if (tc.id) calls[i].id = tc.id;
        if (tc.function?.name) calls[i].name += tc.function.name;
        if (tc.function?.arguments) calls[i].arguments += tc.function.arguments;
      }
    }
  }
  return { text, toolCalls: calls.filter(Boolean) };
}
