import { Provider, ProviderInfo, ApiKeyRecord } from '@/types';
import { getApiKeys } from './api-keys';

// Known providers - used as defaults in the "Add API Key" form.
// The app does NOT pre-load these; they only appear after the user adds them.
export const KNOWN_PROVIDERS: ProviderInfo[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    authType: 'bearer',
    isOpenAICompatible: true,
    models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-4', 'gpt-3.5-turbo', 'o1-preview', 'o1-mini'],
    icon: '🟢',
    color: '#10a37f',
  },
  {
    id: 'anthropic',
    name: 'Anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    authType: 'x-api-key',
    isOpenAICompatible: false,
    models: ['claude-sonnet-4-20250514', 'claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022', 'claude-3-opus-20240229'],
    icon: '🟠',
    color: '#d97706',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    authType: 'query-param',
    authParamName: 'key',
    isOpenAICompatible: false,
    models: ['gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-1.5-pro', 'gemini-1.5-flash'],
    icon: '🔵',
    color: '#4285f4',
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    baseUrl: 'https://api.mistral.ai/v1',
    authType: 'bearer',
    isOpenAICompatible: true,
    models: ['mistral-large-latest', 'mistral-medium-latest', 'mistral-small-latest', 'open-mixtral-8x22b', 'open-mixtral-8x7b'],
    icon: '🟣',
    color: '#7c3aed',
  },
  {
    id: 'omniroute',
    name: 'Omniroute',
    baseUrl: 'http://localhost:20128/v1',
    authType: 'bearer',
    isOpenAICompatible: true,
    models: ['claude-sonnet-4-5', 'claude-opus-4-1', 'gpt-4o', 'gpt-4o-mini', 'gemini-2.0-flash'],
    icon: '🔀',
    color: '#f59e0b',
  },
  {
    id: 'nvidia',
    name: 'NVIDIA NIM',
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    authType: 'bearer',
    isOpenAICompatible: true,
    models: ['meta/llama-3.1-405b-instruct', 'meta/llama-3.1-70b-instruct', 'meta/llama-3.1-8b-instruct', 'mistralai/mixtral-8x22b-instruct-v0.1', 'google/gemma-2-27b-it'],
    icon: '💚',
    color: '#76b900',
  },
];

/**
 * Get provider info for display — reads from user's saved API keys.
 * Returns the best match (prefers valid keys).
 */
export async function getProviderInfo(id: Provider): Promise<ProviderInfo | undefined> {
  if (typeof window === 'undefined') return undefined;
  const keys = await getApiKeys();
  const matching = keys.filter((k) => k.provider === id);
  if (matching.length === 0) return undefined;

  const best = matching.find((k) => k.status === 'valid') || matching[0];

  return {
    id,
    name: best.providerName || id,
    baseUrl: best.baseUrl || KNOWN_PROVIDERS.find((p) => p.id === id)?.baseUrl || '',
    authType: KNOWN_PROVIDERS.find((p) => p.id === id)?.authType || 'bearer',
    isOpenAICompatible: KNOWN_PROVIDERS.find((p) => p.id === id)?.isOpenAICompatible ?? true,
    models: best.models || [],
    icon: best.icon || '🔧',
    color: best.color || '#6b7280',
  };
}

/**
 * Get available provider IDs — only providers the user has added,
 * ordered so the best working provider comes first (valid > untested > invalid).
 */
export async function getAvailableProviders(): Promise<Provider[]> {
  if (typeof window === 'undefined') return [];
  const keys = await getApiKeys();
  const byProvider = new Map<Provider, typeof keys>();
  for (const key of keys) {
    const list = byProvider.get(key.provider) || [];
    list.push(key);
    byProvider.set(key.provider, list);
  }
  return Array.from(byProvider.keys()).sort((a, b) => {
    return bestStatusRank(byProvider.get(a)!) - bestStatusRank(byProvider.get(b)!);
  });
}

/** Rank a provider's best key status: valid=0, untested=1, invalid=2. */
function bestStatusRank(keys: ApiKeyRecord[]): number {
  if (keys.some((k) => k.status === 'valid')) return 0;
  if (keys.some((k) => k.status === 'untested')) return 1;
  return 2;
}

/**
 * Get models for a provider — from ALL user's saved API keys for that provider.
 */
export async function getProviderModels(id: Provider): Promise<string[]> {
  if (typeof window === 'undefined') return [];
  const keys = await getApiKeys();
  const matching = keys.filter((k) => k.provider === id);
  if (matching.length === 0) return [];
  // Collect all models from all keys for this provider, deduplicated
  const allModels: string[] = [];
  for (const key of matching) {
    const models = Array.isArray(key.models) ? key.models : [];
    for (const m of models) {
      if (m && !allModels.includes(m)) {
        allModels.push(m);
      }
    }
  }
  return allModels;
}
