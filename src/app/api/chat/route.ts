import { NextRequest } from 'next/server';
import { getAdapter, SUPPORTED_MODELS } from '@/lib/providers/index';
import { ProviderError } from '@/lib/errors';
import { Provider } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { provider, apiKey, baseUrl, model, messages, stream } = body;

    // Log incoming model on every request for debugging
    console.log(`[Chat API] provider=${provider} model=${model} stream=${!!stream}`);

    // Validate required fields
    if (!provider || !apiKey || !model || !messages) {
      return new Response(
        JSON.stringify({ error: `Missing required fields: provider=${!!provider}, apiKey=${!!apiKey}, model=${!!model}, messages=${!!messages}` }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Validate model is a non-empty string with a reasonable format.
    // Users can add custom model IDs (e.g. "poolside/laguna-xs-2.1") via
    // their API key settings, so we accept any valid model string here.
    // Known models from built-in providers are still listed in SUPPORTED_MODELS
    // for reference, but custom models are explicitly allowed.
    if (typeof model !== 'string' || model.trim().length === 0 || model.length > 256) {
      return new Response(
        JSON.stringify({
          error: `Invalid model: "${model}". Model must be a non-empty string (max 256 chars).`,
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const adapter = getAdapter(provider as Provider);
    // Instantiate fresh per request — no cached client or module-level state
    const result = await adapter.chat(apiKey, model, messages, baseUrl, stream);

    // Echo which model the server actually used so frontend/backend mismatches are visible
    const modelHeader = { 'X-Model-Used': model };

    if (stream && result instanceof ReadableStream) {
      return new Response(result, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
          ...modelHeader,
        },
      });
    }

    const jsonResult = Response.json(result);
    jsonResult.headers.set('X-Model-Used', model);
    return jsonResult;
  } catch (error: any) {
    console.error('Chat API error:', error);
    // Preserve the provider's HTTP status (invalid key 401, model not found 404,
    // rate limit 429, …) so the frontend shows the specific, actionable error.
    const status = error instanceof ProviderError && error.status ? error.status : 500;
    return new Response(
      JSON.stringify({ error: error.message || 'Chat request failed' }),
      { status, headers: { 'Content-Type': 'application/json' } }
    );
  }
}
