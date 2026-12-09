/**
 * The engineer's own Anthropic API key for the Pro AI draft. Kept only in this browser
 * (localStorage), never in the project or a saved file, and sent only to Anthropic's API.
 */
const KEY = 'cast-studio:anthropic-api-key';

export function getApiKey(): string {
  try {
    return localStorage.getItem(KEY) ?? '';
  } catch {
    return '';
  }
}

export function setApiKey(key: string): void {
  localStorage.setItem(KEY, key.trim());
}

export function clearApiKey(): void {
  localStorage.removeItem(KEY);
}

/** A light check before sending: Anthropic API keys start with "sk-ant-". */
export function looksLikeApiKey(key: string): boolean {
  return /^sk-ant-[\w-]{20,}$/.test(key.trim());
}
