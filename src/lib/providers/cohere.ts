import { ProviderAdapter } from './index';
import { ProviderError } from '@/lib/errors';
import { BASE_SYSTEM_PROMPT } from '@/lib/systemPrompt';

export const cohereAdapter: ProviderAdapter = {
  name: 'cohere',
  isOpenAICompatible: false,
  baseUrl: 'https://api.cohere.ai/v1',

  async verify(apiKey: string, baseUrl?: string) {
    const url = `${baseUrl || this.baseUrl}/chat`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'command-r',
        message: 'test',
        max_tokens: 1,
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      return { valid: false, error: error.message || 'Invalid API key' };
    }

    return {
      valid: true,
      models: ['command-r-plus', 'command-r', 'command', 'command-light'],
    };
  },

  async chat(apiKey, model, messages, baseUrl, stream = false) {
    const url = `${baseUrl || this.baseUrl}/chat`;
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
    const chatHistory = messages
      .filter((m) => m !== lastUserMsg)
      .map((m) => ({
        role: m.role === 'assistant' ? 'CHATBOT' : 'USER',
        message: m.content,
      }));

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        message: lastUserMsg?.content || '',
        chat_history: chatHistory,
        preamble: BASE_SYSTEM_PROMPT,
        max_tokens: 4096,
        stream,
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new ProviderError(
        response.status,
        (error.error?.message || error.message || (typeof error.error === 'string' ? error.error : '') || 'Chat request failed').slice(0, 500)
      );
    }

    if (stream) {
      const reader = response.body!.getReader();
      const decoder = new TextDecoder();

      return new ReadableStream({
        async start(controller) {
          let buffer = '';
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';
            for (const line of lines) {
              if (line.startsWith('data: ')) {
                try {
                  const data = JSON.parse(line.slice(6));
                  if (data.type === 'content-delta' && data.delta?.message) {
                    const chunk = {
                      choices: [{ delta: { content: data.delta.message } }],
                    };
                    controller.enqueue(
                      new TextEncoder().encode(`data: ${JSON.stringify(chunk)}\n\n`)
                    );
                  }
                } catch {}
              }
            }
          }
          controller.enqueue(new TextEncoder().encode('data: [DONE]\n\n'));
          controller.close();
        },
      });
    }

    const data = await response.json();
    return {
      choices: [{ message: { role: 'assistant', content: data.text || '' } }],
    };
  },
};
