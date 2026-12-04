export async function GET() {
  const baseUrl = process.env.MEDUSA_BACKEND_URL;
  if (!baseUrl) {
    return Response.json({ error: 'MEDUSA_BACKEND_URL is not configured.' }, { status: 503 });
  }
  try {
    const upstream = await fetch(new URL('/store/ascent/poc-orders', baseUrl), {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    const data = await upstream.json().catch(() => ({}));
    return Response.json(data, { status: upstream.status });
  } catch {
    return Response.json({ error: 'Commerce backend unavailable.' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const baseUrl = process.env.MEDUSA_BACKEND_URL;
  if (!baseUrl) {
    return Response.json({ error: 'MEDUSA_BACKEND_URL is not configured.' }, { status: 503 });
  }
  try {
    const body = await request.json();
    const upstream = await fetch(new URL('/store/ascent/poc-orders', baseUrl), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    const data = await upstream.json().catch(() => ({}));
    return Response.json(data, { status: upstream.status });
  } catch {
    return Response.json({ error: 'Commerce backend unavailable.' }, { status: 503 });
  }
}
