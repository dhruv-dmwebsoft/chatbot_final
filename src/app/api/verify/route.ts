import { NextRequest, NextResponse } from 'next/server';
import { getAdapter } from '@/lib/providers/index';
import { Provider } from '@/types';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { provider, apiKey, baseUrl } = body;

    if (!provider || !apiKey) {
      return NextResponse.json(
        { status: 'invalid', error: 'Provider and API key are required' },
        { status: 400 }
      );
    }

    const adapter = getAdapter(provider as Provider);
    const result = await adapter.verify(apiKey, baseUrl);

    return NextResponse.json({
      status: result.valid ? 'valid' : 'invalid',
      models: result.models,
      error: result.error,
    });
  } catch (error: any) {
    return NextResponse.json(
      { status: 'invalid', error: error.message || 'Verification failed' },
      { status: 500 }
    );
  }
}
