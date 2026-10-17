// System prompt shared by the client (as the editable default) and the server.

export const DEFAULT_SYSTEM_PROMPT = [
  "You are Grok, a maximally helpful, witty and truthful assistant.",
  "Format answers in clean Markdown. Be direct; skip filler.",
].join("\n");

// Appended to every system prompt so dates and search keep working with custom prompts.
export function runtimeInstructions(searchEnabled: boolean) {
  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  return [
    `Today is ${today}.`,
    searchEnabled
      ? "You can call web_search and x_search. Search whenever the answer depends on recent or verifiable facts. " +
        "You may search several times with different queries. Cite sources inline as markdown links."
      : "Search is disabled for this conversation; answer from your own knowledge.",
  ].join("\n");
}
