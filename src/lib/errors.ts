/** Map a thrown error / HTTP status to a user-safe, friendly worded message. */

/**
 * An error raised by a provider adapter that carries the provider's original
 * HTTP status (401 invalid key, 404 model not found, 429 rate limit, …).
 * Carrying the status lets the API route forward it verbatim so the frontend's
 * friendlyError() can show the specific, actionable message instead of a
 * generic 500.
 */
export class ProviderError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'ProviderError';
    this.status = status;
  }
}

export function isAbortError(e: unknown): boolean {
  return !!e && typeof e === 'object' && (e as any)?.name === 'AbortError';
}

/** AbortSignal.timeout throws a TimeoutError DOMException — distinct from a
 *  deliberate user Stop (AbortError) so we can tell them apart. */
export function isTimeoutError(e: unknown): boolean {
  return !!e && typeof e === 'object' && (e as any)?.name === 'TimeoutError';
}

function looksLikeNetwork(e: unknown): boolean {
  return (
    e instanceof TypeError ||
    (!!e && typeof e === 'object' && /fetch failed|network|ECONNREFUSED|ENOTFOUND/i.test((e as any)?.message || ''))
  );
}

/**
 * Read an error response body without assuming it is JSON. Providers often
 * return plain-text error pages (notably on 429s); response.json() would
 * throw a misleading "Unexpected token" TypeError on those.
 */
export async function readErrorBody(response: Response): Promise<string> {
  try {
    const text = await response.text();
    if (!text) return `Request failed (HTTP ${response.status})`;
    try {
      const parsed = JSON.parse(text);
      return parsed?.error || parsed?.message || text;
    } catch {
      return text;
    }
  } catch {
    return `Request failed (HTTP ${response.status})`;
  }
}

/**
 * Turn an HTTP status and/or thrown error into a friendly, plain-language
 * message intended to be shown inline in chat. Never surfaces raw stack
 * dumps, status codes, or technical jargon.
 */
export function friendlyError(
  status: number | undefined,
  message: string,
  e?: unknown
): string {
  if (isTimeoutError(e)) {
    return 'This is taking longer than expected. Please try again — if it keeps happening, the service might be busy.';
  }
  if (isAbortError(e)) {
    return 'You stopped the response.';
  }
  if (status === 401 || status === 403) {
    return "Your access key doesn't seem to be working. It may have been disabled, expired, or entered incorrectly. Open Settings and double-check your key — or generate a fresh one from your provider's website.";
  }
  if (status === 429) {
    const detail = message.trim().slice(0, 100);
    return detail
      ? `You've sent too many messages too quickly. Take a short break and try again. (${detail})`
      : "You've sent too many messages too quickly. Take a short break and try again in a minute or two.";
  }
  if (status === 404) {
    return "This AI model isn't available right now. It might have been removed or renamed. Try picking a different model from the dropdown at the top.";
  }
  if (status === 400) {
    return message
      ? `Something about your request didn't work: ${message.trim().slice(0, 180)}. Try changing the model or checking your Settings.`
      : "Something about your request wasn't quite right. Try picking a different model or checking your Settings.";
  }
  if (status === 408 || (!status && /timed? ?out/i.test(message))) {
    return 'The service took too long to respond. It might be temporarily overloaded — try again in a moment.';
  }
  if (status && status >= 500) {
    return "The AI service is having trouble right now and can't respond. This isn't your fault — try again in a few minutes.";
  }
  if (looksLikeNetwork(e)) {
    return "Can't connect to the AI service. Please check that you're connected to the internet and try again.";
  }
  const trimmed = (message || '').trim();
  return trimmed
    ? trimmed.length > 180
      ? trimmed.slice(0, 180) + '…'
      : trimmed
    : 'Something went wrong. Please try again — if it keeps happening, try refreshing the page.';
}