import { ProviderAdapter } from './index';
import { ProviderError } from '@/lib/errors';
import { BASE_SYSTEM_PROMPT } from '@/lib/systemPrompt';

export const anthropicAdapter: ProviderAdapter = {
  name: 'anthropic',
  isOpenAICompatible: false,
  baseUrl: 'https://api.anthropic.com/v1',

  async verify(apiKey: string, baseUrl?: string) {
    const url = `${baseUrl || this.baseUrl}/messages`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-3-5-sonnet-20241022',
        messages: [{ role: 'user', content: 'test' }],
        max_tokens: 1,
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      return { valid: false, error: error.error?.message || 'Invalid API key' };
    }

    return {
      valid: true,
      models: [
        'claude-sonnet-4-20250514',
        'claude-3-5-sonnet-20241022',
        'claude-3-5-haiku-20241022',
        'claude-3-opus-20240229',
      ],
    };
  },

  async chat(apiKey, model, messages, baseUrl, stream = false) {
    const url = `${baseUrl || this.baseUrl}/messages`;
    const anthropicMessages = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        content: m.content,
      }));

    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        system: BASE_SYSTEM_PROMPT,
        messages: anthropicMessages,
        max_tokens: 4096,
        stream,
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new ProviderError(response.status, error.error?.message || 'Chat request failed');
    }

    if (stream) {
      // Transform Anthropic SSE to OpenAI-compatible SSE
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
                const data = line.slice(6);
                if (data === '[DONE]') {
                  controller.enqueue(
                    new TextEncoder().encode('data: [DONE]\n\n')
                  );
                  break;
                }
                try {
                  const event = JSON.parse(data);
                  if (event.type === 'error') {
                    // Forward provider errors to the frontend as an OpenAI-style
                    // error event so a streamed failure isn't silently dropped.
                    const providerError = event.error || {};
                    const code = typeof providerError.type === 'string' && /invalid|not_found|not-found|does_not_exist/i.test(providerError.type)
                      ? 404
                      : providerError.status || 500;
                    controller.enqueue(
                      new TextEncoder().encode(
                        `data: ${JSON.stringify({
                          error: { status: code, message: providerError.message || 'The provider returned an error' },
                        })}\n\n`
                      )
                    );
                    controller.close();
                    return;
                  }
                  if (event.type === 'content_block_delta') {
                    const chunk = {
                      choices: [
                        {
                          delta: { content: event.delta?.text || '' },
                        },
                      ],
                    };
                    controller.enqueue(
                      new TextEncoder().encode(
                        `data: ${JSON.stringify(chunk)}\n\n`
                      )
                    );
                  }
                } catch {}
              }
            }
          }
          controller.close();
        },
      });
    }

    const data = await response.json();
    return {
      choices: [{ message: { role: 'assistant', content: data.content?.[0]?.text || '' } }],
    };
  },
};
