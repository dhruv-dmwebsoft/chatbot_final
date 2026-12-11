import { ApiKeyRecord, Provider } from '@/types';
import { getKey } from './crypto-key';

const STORAGE_KEY = 'chatbot_api_keys';

// Encrypted envelope written to localStorage. A full re-encrypt happens on
// every write (fresh IV), so the stored blob never leaks key material.
interface EncryptedEnvelope {
  v: 1; // version — also distinguishes an envelope from a legacy plain array
  iv: string; // base64 12-byte IV
  data: string; // base64 ciphertext of JSON.stringify(ApiKeyRecord[])
}

function isEnvelope(value: unknown): value is EncryptedEnvelope {
  return (
    !!value &&
    typeof value === 'object' &&
    (value as any).v === 1 &&
    typeof (value as any).iv === 'string' &&
    typeof (value as any).data === 'string'
  );
}

function toBase64(bytes: Uint8Array): string {
  let bin = '';
  // Target is ES5 — no for..of over typed arrays without downlevelIteration.
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function fromBase64(str: string): ArrayBuffer {
  const bin = atob(str);
  const buffer = new ArrayBuffer(bin.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return buffer;
}

/** Encrypt the record array into the localStorage envelope. */
async function writeCiphertext(keys: ApiKeyRecord[]): Promise<void> {
  const keyMaterial = await getKey();
  if (!keyMaterial) {
    // Non-secure context: no Web Crypto. Fall back to storing the array
    // directly so the app still works — never return cached plaintext.
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
    return;
  }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = new TextEncoder().encode(JSON.stringify(keys));
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    keyMaterial,
    plaintext
  );
  const envelope: EncryptedEnvelope = {
    v: 1,
    iv: toBase64(iv),
    data: toBase64(new Uint8Array(ciphertext)),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(envelope));
}

/** Read and decrypt the envelope; lazily migrates legacy plaintext arrays. */
export async function getApiKeys(): Promise<ApiKeyRecord[]> {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];

  // Legacy path: a plain array from before encryption was introduced.
  // Encrypt-and-rewrite it so the plaintext is removed on first read.
  try {
    const parsed = JSON.parse(raw);
    if (!isEnvelope(parsed)) {
      if (Array.isArray(parsed)) {
        await writeCiphertext(parsed as ApiKeyRecord[]);
        return parsed as ApiKeyRecord[];
      }
      return [];
    }

    const keyMaterial = await getKey();
    if (!keyMaterial) return [];
    const plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fromBase64(parsed.iv) },
      keyMaterial,
      fromBase64(parsed.data)
    );
    return JSON.parse(new TextDecoder().decode(plaintext)) as ApiKeyRecord[];
  } catch {
    // Corrupt/hostile envelope — never auto-wipe; just report nothing.
    return [];
  }
}

export async function saveApiKey(record: ApiKeyRecord): Promise<void> {
  const keys = await getApiKeys();
  const existing = keys.findIndex((k) => k.id === record.id);
  if (existing >= 0) {
    keys[existing] = record;
  } else {
    keys.push(record);
  }
  await writeCiphertext(keys);
}

export async function deleteApiKey(id: string): Promise<void> {
  const keys = (await getApiKeys()).filter((k) => k.id !== id);
  await writeCiphertext(keys);
}

export async function getApiKeyById(id: string): Promise<ApiKeyRecord | undefined> {
  return (await getApiKeys()).find((k) => k.id === id);
}

export async function getApiKeyForProvider(
  provider: Provider
): Promise<ApiKeyRecord | undefined> {
  const keys = await getApiKeys();
  const matching = keys.filter((k) => k.provider === provider);
  return (
    matching.find((k) => k.status === 'valid') ||
    matching.find((k) => k.status === 'untested') ||
    matching[0]
  );
}

export async function updateApiKeyStatus(
  id: string,
  status: 'valid' | 'invalid'
): Promise<void> {
  const keys = await getApiKeys();
  const key = keys.find((k) => k.id === id);
  if (key) {
    key.status = status;
    key.lastTested = new Date().toISOString();
    await writeCiphertext(keys);
  }
}