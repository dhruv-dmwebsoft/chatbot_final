import { ApiKeyRecord, Provider } from '@/types';

const STORAGE_KEY = 'chatbot_api_keys';

export function getApiKeys(): ApiKeyRecord[] {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as ApiKeyRecord[];
  } catch {
    return [];
  }
}

export function saveApiKey(record: ApiKeyRecord): void {
  const keys = getApiKeys();
  const existing = keys.findIndex((k) => k.id === record.id);
  if (existing >= 0) {
    keys[existing] = record;
  } else {
    keys.push(record);
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
}

export function deleteApiKey(id: string): void {
  const keys = getApiKeys().filter((k) => k.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
}

export function getApiKeyById(id: string): ApiKeyRecord | undefined {
  return getApiKeys().find((k) => k.id === id);
}

export function getApiKeyForProvider(
  provider: Provider
): ApiKeyRecord | undefined {
  const keys = getApiKeys().filter((k) => k.provider === provider);
  return keys.find((k) => k.status === 'valid') || keys.find((k) => k.status === 'untested') || keys[0];
}

export function updateApiKeyStatus(
  id: string,
  status: 'valid' | 'invalid'
): void {
  const keys = getApiKeys();
  const key = keys.find((k) => k.id === id);
  if (key) {
    key.status = status;
    key.lastTested = new Date().toISOString();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  }
}
