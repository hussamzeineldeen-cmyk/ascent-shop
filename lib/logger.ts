type LogLevel = 'info' | 'warn' | 'error';

const REDACT_KEYS = /password|secret|token|authorization|cookie|database_url|redis_url|api_key/i;

function sanitizeMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    clean[key] = REDACT_KEYS.test(key) ? '[REDACTED]' : value;
  }
  return clean;
}

export function logEvent(
  service: 'storefront' | 'commerce',
  level: LogLevel,
  message: string,
  meta?: Record<string, unknown>,
): void {
  const payload = {
    ts: new Date().toISOString(),
    service,
    level,
    message,
    ...(meta ? { meta: sanitizeMeta(meta) } : {}),
  };
  const line = JSON.stringify(payload);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}
