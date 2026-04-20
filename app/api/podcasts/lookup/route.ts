import { NextRequest, NextResponse } from 'next/server';

const ITUNES_BASE = 'https://itunes.apple.com';

export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id');
  if (!id) return NextResponse.json(null, { status: 400 });

  try {
    const res = await fetch(`${ITUNES_BASE}/lookup?id=${id}`, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      next: { revalidate: 3600 },
    });
    if (!res.ok) return NextResponse.json(null, { status: 502 });
    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(null, { status: 502 });
  }
}
