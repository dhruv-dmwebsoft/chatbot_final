export type Provider = string;

export interface ProviderInfo {
  id: Provider;
  name: string;
  baseUrl: string;
  authType: 'bearer' | 'x-api-key' | 'query-param';
  authParamName?: string;
  isOpenAICompatible: boolean;
  models: string[];
  icon: string;
  color: string;
}

export interface ApiKeyRecord {
  id: string;
  provider: Provider;
  providerName: string;
  label: string;
  apiKey: string;
  baseUrl?: string;
  models: string[];
  /** When true (default), testing the key auto-appends all models the API reports.
   *  When false, only the models the user entered are kept. */
  autoSearchModels?: boolean;
  icon: string;
  color: string;
  status: 'untested' | 'valid' | 'invalid';
  lastTested?: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  provider: Provider;
  model: string;
  pinned?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system' | 'divider';
  content: string;
  images?: string[]; // base64 data URLs
  timestamp: string;
  tokenUsage?: {
    prompt: number;
    completion: number;
  };
  /** True when this message is an error shown inline in chat. */
  isError?: boolean;
  /** True when the response was stopped by the user before completion. */
  isPartial?: boolean;
}

export interface ChatRequest {
  provider: Provider;
  apiKey: string;
  baseUrl?: string;
  model: string;
  messages: { role: string; content: string | Array<{ type: string; text?: string; image_url?: { url: string } }> }[];
  stream: boolean;
}

export interface VerifyRequest {
  provider: Provider;
  apiKey: string;
  baseUrl?: string;
}

export interface VerifyResponse {
  status: 'valid' | 'invalid';
  models?: string[];
  error?: string;
}
