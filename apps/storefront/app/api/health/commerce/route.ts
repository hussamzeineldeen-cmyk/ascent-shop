const timeoutMs = 2_000;

export async function GET() {
  const baseUrl = process.env.MEDUSA_BACKEND_URL;
  if (!baseUrl) {
    return Response.json(
      { service: 'commerce', status: 'not_configured' },
      { status: 503 },
    );
  }

  let healthUrl: URL;
  try {
    healthUrl = new URL('/health', baseUrl);
  } catch {
    return Response.json(
      { service: 'commerce', status: 'invalid_configuration' },
      { status: 500 },
    );
  }

  try {
    const upstream = await fetch(healthUrl, {
      cache: 'no-store',
      signal: AbortSignal.timeout(timeoutMs),
    });
    return Response.json(
      { service: 'commerce', status: upstream.ok ? 'available' : 'unavailable' },
      { status: upstream.ok ? 200 : 503 },
    );
  } catch {
    return Response.json(
      { service: 'commerce', status: 'unavailable' },
      { status: 503 },
    );
  }
}
