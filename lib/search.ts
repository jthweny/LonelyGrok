// Runs one web or X search through xAI's Responses API (server-side tools)
// and returns a compact digest the chat model can cite.

export type SearchKind = "web_search" | "x_search";

export type Source = { url: string; title?: string };

export type SearchResult = {
  digest: string;
  sources: Source[];
};

const XAI_URL = "https://api.x.ai/v1/responses";

export async function runSearch(
  kind: SearchKind,
  query: string,
  signal?: AbortSignal,
  apiKey?: string,
): Promise<SearchResult> {
  const key = apiKey || process.env.XAI_API_KEY;
  if (!key) throw new Error("No xAI API key: add one in Settings or set XAI_API_KEY");

  const res = await fetch(XAI_URL, {
    method: "POST",
    signal,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.XAI_SEARCH_MODEL || "grok-4.20-0309-non-reasoning",
      instructions:
        "You are a search backend. Always use your search tool. Report the most relevant, " +
        "up-to-date facts you found as concise bullet points, each with an inline markdown " +
        "link to its source. No preamble.",
      input: [{ role: "user", content: query }],
      tools: [{ type: kind }],
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`xAI search failed (${res.status}): ${body.slice(0, 300)}`);
  }

  const data = await res.json();
  const seen = new Map<string, Source>();
  let digest = "";

  for (const item of data.output ?? []) {
    // *_search_call items list every page the search touched
    for (const s of item.action?.sources ?? []) {
      if (s?.url && !seen.has(s.url)) seen.set(s.url, { url: s.url });
    }
    if (item.type === "message") {
      for (const c of item.content ?? []) {
        if (c.type !== "output_text") continue;
        digest += c.text;
        for (const a of c.annotations ?? []) {
          if (a.type === "url_citation" && a.url) {
            seen.set(a.url, { url: a.url, title: a.title && !/^\d+$/.test(a.title) ? a.title : undefined });
          }
        }
      }
    }
  }

  return { digest: digest.trim(), sources: [...seen.values()].slice(0, 12) };
}
