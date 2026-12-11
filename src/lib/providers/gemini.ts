import { ProviderAdapter } from './index';
import { ProviderError } from '@/lib/errors';
import { BASE_SYSTEM_PROMPT } from '@/lib/systemPrompt';

export const geminiAdapter: ProviderAdapter = {
  name: 'gemini',
  isOpenAICompatible: false,
  baseUrl: 'https://generativelanguage.googleapis.com/v1beta',

  async verify(apiKey: string, baseUrl?: string) {
    const url = `${baseUrl || this.baseUrl}/models?key=${apiKey}`;
    const response = await fetch(url);

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      return { valid: false, error: error.error?.message || 'Invalid API key' };
    }

    return {
      valid: true,
      models: [
        'gemini-2.0-flash',
        'gemini-2.0-flash-lite',
        'gemini-1.5-pro',
        'gemini-1.5-flash',
      ],
    };
  },

  async chat(apiKey, model, messages, baseUrl, stream = false) {
    const endpoint = stream ? 'streamGenerateContent' : 'generateContent';
    const url = `${baseUrl || this.baseUrl}/models/${model}:${endpoint}?key=${apiKey}`;

    const geminiMessages = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: geminiMessages,
        systemInstruction: { parts: [{ text: BASE_SYSTEM_PROMPT }] },
        generationConfig: { maxOutputTokens: 4096 },
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw new ProviderError(response.status, error.error?.message || 'Chat request failed');
    }

    if (stream) {
      // Transform Gemini SSE to OpenAI-compatible SSE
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
                  if (data.error) {
                    // Forward Gemini stream errors so they aren't silently dropped.
                    controller.enqueue(
                      new TextEncoder().encode(
                        `data: ${JSON.stringify({
                          error: {
                            status: typeof data.error.code === 'number' ? data.error.code : 500,
                            message: data.error.message || 'The provider returned an error',
                          },
                        })}\n\n`
                      )
                    );
                    controller.close();
                    return;
                  }
                  const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
                  if (text) {
                    const chunk = { choices: [{ delta: { content: text } }] };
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
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return {
      choices: [{ message: { role: 'assistant', content: text } }],
    };
  },
};
