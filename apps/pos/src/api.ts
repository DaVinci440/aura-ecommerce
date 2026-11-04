const configuredApiBase = String(import.meta.env.VITE_API_BASE_URL || '').trim();
const isTauriDesktop = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
export const apiBaseUrl = (configuredApiBase || (isTauriDesktop ? 'http://localhost:3000' : '')).replace(/\/$/, '');

export function apiFetch(path: string, init?: RequestInit) {
  return fetch(`${apiBaseUrl}${path}`, init);
}
