# LonelyGrok

A local chat app with Grok's chat layout. Grok 4.1 Fast (non-reasoning) runs on Azure AI Foundry,
and live web and X search runs through the xAI API.

```bash
npm install
npm run dev        # http://localhost:3000
```

## Configuration

Credentials can come from either place:

- **`.env.local`** (git-ignored): `XAI_API_KEY`, `FOUNDRY_ENDPOINT`, `FOUNDRY_API_KEY`, optional
  `FOUNDRY_MODEL` (default `grok-4-1-fast-non-reasoning`) and `XAI_SEARCH_MODEL`
  (default `grok-4.20-0309-non-reasoning`).
- **Settings → API keys** in the app. These are saved in your browser and override `.env.local`.

**Chat model provider** (Settings → API keys) switches between:
- **Azure AI Foundry** (default): sends the `api-key` header.
- **OpenAI-compatible**: any `/chat/completions` API, such as OpenAI, OpenRouter, Groq, xAI
  (`https://api.x.ai/v1`), Ollama or LM Studio. Enter a base URL (`…/v1`) or the full endpoint URL.
  The key is sent as `Authorization: Bearer` and is optional for local servers. Env fallbacks:
  `OPENAI_BASE_URL`, `OPENAI_API_KEY`, `OPENAI_MODEL`.

Search always uses the xAI key. It only runs if the chat model supports tool calling.

**Settings → System prompt** replaces the default persona. Today's date and the search
instructions are always added.

## How it works

`app/api/chat/route.ts` streams NDJSON events (`token`, `tool`, `error`, `done`):

1. Grok 4.1 gets the conversation plus two function tools, `web_search` and `x_search`.
2. When it calls one, the server runs the search with xAI's Responses API
   (`lib/search.ts`). The results go back to the model as a digest plus source URLs.
3. This repeats for up to 3 rounds of searches, then the final answer streams to the UI.

Chats are saved in localStorage. `FINDINGS.md` has the reverse-engineering notes on grok.com.
