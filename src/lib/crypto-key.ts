import { openDB, DBSchema, IDBPDatabase } from 'idb';

// Dedicated small DB for the encryption key so it lives in an IndexedDB
// object store (not localStorage), where CryptoKey objects are native.
interface CryptoKeyDB extends DBSchema {
  'crypto-keys': {
    key: string;
    value: CryptoKey;
  };
}

let dbPromise: Promise<IDBPDatabase<CryptoKeyDB>> | null = null;

function getDB(): Promise<IDBPDatabase<CryptoKeyDB>> {
  if (!dbPromise) {
    dbPromise = openDB<CryptoKeyDB>('chatbot-keydb', 1, {
      upgrade(db) {
        db.createObjectStore('crypto-keys');
      },
    });
  }
  return dbPromise;
}

// The AES-GCM key is created once and reused across refreshes. It is
// non-extractable, so crypto.subtle.exportKey() refuses to return the raw
// bytes — a dump of the DB cannot recover the key material.
let keyPromise: Promise<CryptoKey> | null = null;

async function getOrCreateKey(): Promise<CryptoKey> {
  const db = await getDB();
  const existing = await db.get('crypto-keys', 'api-key');
  if (existing) return existing;
  const key = await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  await db.put('crypto-keys', key, 'api-key');
  return key;
}

/**
 * Resolve the shared AES-GCM key. Falls back to null when Web Crypto is
 * unavailable (non-secure context) so callers can degrade gracefully.
 */
export function getKey(): Promise<CryptoKey | null> {
  // crypto.subtle is only exposed on secure contexts (https / localhost).
  if (typeof window === 'undefined' || !window.isSecureContext || !crypto?.subtle) {
    return Promise.resolve(null);
  }
  keyPromise ??= getOrCreateKey();
  return keyPromise;
}