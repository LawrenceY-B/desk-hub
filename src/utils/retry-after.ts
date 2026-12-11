const DEFAULT_RETRY_MS = 60_000;

export function parseRetryAfter(header: string | null, now = Date.now()): Date {
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds)) return new Date(now + seconds * 1000);
    const at = Date.parse(header);
    if (!Number.isNaN(at)) return new Date(at);
  }
  return new Date(now + DEFAULT_RETRY_MS);
}
