import { ProviderAdapter } from './index';
import { BASE_SYSTEM_PROMPT } from '@/lib/systemPrompt';

export const nvidiaAdapter: ProviderAdapter = {
  name: 'nvidia',
  isOpenAICompatible: true,
  baseUrl: 'https://integrate.api.nvidia.com/v1',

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
    console.log('NVIDIA chat request:', { url, model, messageCount: messages.length });
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, messages: [{ role: 'system', content: BASE_SYSTEM_PROMPT }, ...messages], max_tokens: 4096, stream }),
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      console.error('NVIDIA API error:', response.status, errorBody);
      throw new Error(errorBody.message || `NVIDIA API error: ${response.status}`);
    }

    return stream ? response.body : response.json();
  },
};
