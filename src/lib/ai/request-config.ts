import { AiProviderChoice } from "../storage/types";

export interface StoredAiSettings {
  provider: AiProviderChoice;
  apiKey: string;
  model: string;
  webhookUrl: string;
}

const SETTINGS_KEY = "vendorintake:ai-settings:v1";

export const DEFAULT_AI_SETTINGS: StoredAiSettings = {
  provider: "auto",
  apiKey: "",
  model: "",
  webhookUrl: "",
};

export function loadAiSettings(): StoredAiSettings {
  if (typeof window === "undefined") return DEFAULT_AI_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_AI_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<StoredAiSettings>;
    return {
      provider: parsed.provider ?? "auto",
      apiKey: typeof parsed.apiKey === "string" ? parsed.apiKey : "",
      model: typeof parsed.model === "string" ? parsed.model : "",
      webhookUrl: typeof parsed.webhookUrl === "string" ? parsed.webhookUrl : "",
    };
  } catch {
    return DEFAULT_AI_SETTINGS;
  }
}

export function saveAiSettings(settings: StoredAiSettings): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export function getAiRequestHeaders(): Record<string, string> {
  const settings = loadAiSettings();
  const headers: Record<string, string> = {};
  if (settings.provider && settings.provider !== "auto") {
    headers["x-vendorintake-ai-provider"] = settings.provider;
  }
  if (settings.apiKey.trim()) {
    headers["x-vendorintake-ai-key"] = settings.apiKey.trim();
  }
  if (settings.model.trim()) {
    headers["x-vendorintake-ai-model"] = settings.model.trim();
  }
  return headers;
}
