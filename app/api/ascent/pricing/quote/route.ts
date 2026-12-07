export async function POST(request: Request) {
  const baseUrl = process.env.MEDUSA_BACKEND_URL;
  if (!baseUrl) {
    return Response.json({ error: 'MEDUSA_BACKEND_URL is not configured.' }, { status: 503 });
  }

  try {
    const body = await request.json();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (process.env.MEDUSA_PUBLISHABLE_KEY) {
      headers['x-publishable-api-key'] = process.env.MEDUSA_PUBLISHABLE_KEY;
    }
    const upstream = await fetch(new URL('/store/ascent/pricing/quote', baseUrl), {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });
    const data = await upstream.json().catch(() => ({}));
    return Response.json(data, { status: upstream.status });
  } catch {
    return Response.json({ error: 'Could not get a live price quote.' }, { status: 503 });
  }
}
