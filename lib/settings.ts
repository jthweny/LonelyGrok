// User settings kept in this browser's localStorage. Empty fields fall back
// to the server's .env.local values.

export type ChatProvider = "foundry" | "openai";

export type Settings = {
  systemPrompt: string;
  xaiApiKey: string;
  provider: ChatProvider;
  foundryEndpoint: string;
  foundryApiKey: string;
  foundryModel: string;
  openaiBaseUrl: string;
  openaiApiKey: string;
  openaiModel: string;
};

export const EMPTY_SETTINGS: Settings = {
  systemPrompt: "",
  xaiApiKey: "",
  provider: "foundry",
  foundryEndpoint: "",
  foundryApiKey: "",
  foundryModel: "",
  openaiBaseUrl: "",
  openaiApiKey: "",
  openaiModel: "",
};

export const DEFAULT_FOUNDRY_MODEL = "grok-4-1-fast-non-reasoning";

// Label shown in the composer's model picker
export function activeModelLabel(s: Settings, server: ServerConfig | null) {
  if (s.provider === "openai") return s.openaiModel.trim() || server?.openaiModel || "OpenAI-compatible";
  const model = s.foundryModel.trim() || server?.foundryModel || DEFAULT_FOUNDRY_MODEL;
  return model === DEFAULT_FOUNDRY_MODEL ? "Grok 4.1 Fast" : model;
}

const STORAGE_KEY = "lonelygrok.settings.v1";

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...EMPTY_SETTINGS, ...JSON.parse(raw) } : EMPTY_SETTINGS;
  } catch {
    return EMPTY_SETTINGS;
  }
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {}
}

// What the server has configured, without revealing any secret values.
export type ServerConfig = {
  xaiApiKey: boolean;
  foundryEndpoint: boolean;
  foundryApiKey: boolean;
  foundryModel: string;
  openaiBaseUrl: boolean;
  openaiApiKey: boolean;
  openaiModel: string;
};
