import { ProviderAdapter } from './index';
import { ProviderError } from '@/lib/errors';
import { BASE_SYSTEM_PROMPT } from '@/lib/systemPrompt';

export const openaiAdapter: ProviderAdapter = {
  name: 'openai',
  isOpenAICompatible: true,
  baseUrl: 'https://api.openai.com/v1',

  async verify(apiKey: string, baseUrl?: string) {
    const url = `${baseUrl || this.baseUrl}/models`;
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      return { valid: false, error: error.message || 'Invalid API key' };
    }

    const data = await response.json();
    const models = data.data?.map((m: any) => m.id) || [];
    return { valid: true, models };
  },

  async chat(apiKey, model, messages, baseUrl, stream = false) {
    const url = `${baseUrl || this.baseUrl}/chat/completions`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, messages: [{ role: 'system', content: BASE_SYSTEM_PROMPT }, ...messages], stream }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      const detail = error.error?.message || error.message || (typeof error.error === 'string' ? error.error : '');
      throw new ProviderError(response.status, (detail || 'Chat request failed').slice(0, 500));
    }

    return stream ? response.body : response.json();
  },
};
