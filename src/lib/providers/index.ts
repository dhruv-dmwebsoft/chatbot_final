import { Provider } from '@/types';
import { openaiAdapter } from './openai';
import { anthropicAdapter } from './anthropic';
import { geminiAdapter } from './gemini';
import { mistralAdapter } from './mistral';
import { cohereAdapter } from './cohere';
import { nvidiaAdapter } from './nvidia';

export interface ProviderAdapter {
  name: string;
  isOpenAICompatible: boolean;
  baseUrl: string;

  verify(
    apiKey: string,
    baseUrl?: string
  ): Promise<{ valid: boolean; models?: string[]; error?: string }>;

  chat(
    apiKey: string,
    model: string,
    messages: { role: string; content: string | Array<{ type: string; text?: string; image_url?: { url: string } }> }[],
    baseUrl?: string,
    stream?: boolean
  ): Promise<ReadableStream | any>;
}

// All model IDs supported across every built-in provider.
// Used by the API route to reject unknown models on each request.
// Kept in sync with KNOWN_PROVIDERS in ../providers.ts — edit both when adding models.
export const SUPPORTED_MODELS: string[] = [
  'gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-4', 'gpt-3.5-turbo', 'o1-preview', 'o1-mini',
  'claude-sonnet-4-20250514', 'claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022', 'claude-3-opus-20240229',
  'gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-1.5-pro', 'gemini-1.5-flash',
  'mistral-large-latest', 'mistral-medium-latest', 'mistral-small-latest', 'open-mixtral-8x22b', 'open-mixtral-8x7b',
  'command-r-plus', 'command-r', 'command', 'command-light',
  'meta/llama-3.1-405b-instruct', 'meta/llama-3.1-70b-instruct', 'meta/llama-3.1-8b-instruct',
  'mistralai/mixtral-8x22b-instruct-v0.1', 'google/gemma-2-27b-it',
];

// Built-in adapters for known providers
const builtInAdapters: Record<string, ProviderAdapter> = {
  openai: openaiAdapter,
  anthropic: anthropicAdapter,
  gemini: geminiAdapter,
  mistral: mistralAdapter,
  cohere: cohereAdapter,
  nvidia: nvidiaAdapter,
};

export function getAdapter(provider: Provider): ProviderAdapter {
  // Return built-in adapter if available, otherwise use OpenAI-compatible fallback
  // (most custom/third-party providers are OpenAI-compatible)
  return builtInAdapters[provider] || openaiAdapter;
}
