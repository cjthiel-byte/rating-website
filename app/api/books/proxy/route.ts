import { NextRequest, NextResponse } from 'next/server';

const OL_BASE = 'https://openlibrary.org';

export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get('path');

  if (!path || !path.startsWith('/')) {
    return NextResponse.json({ error: 'Invalid path' }, { status: 400 });
  }

  const url = `${OL_BASE}${path}`;

  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; RateIt/1.0)',
        'Accept': 'application/json',
      },
    });

    if (!res.ok) {
      console.error(`[OL proxy] upstream ${res.status} for ${url}`);
      return NextResponse.json({ error: `Upstream ${res.status}` }, { status: res.status });
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (err) {
    console.error(`[OL proxy] fetch failed for ${url}:`, err);
    return NextResponse.json(
      { error: 'Failed to reach Open Library', detail: String(err) },
      { status: 502 }
    );
  }
}
