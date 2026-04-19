import { NextRequest, NextResponse } from 'next/server';

export async function GET(request: NextRequest) {
  const path = request.nextUrl.searchParams.get('path');
  if (!path) {
    return NextResponse.json({ error: 'Missing path parameter' }, { status: 400 });
  }

  const apiKey = process.env.GOOGLE_BOOKS_API_KEY;
  if (!apiKey || apiKey === 'YOUR_KEY_HERE') {
    return NextResponse.json({ error: 'Google Books API key not configured' }, { status: 500 });
  }

  const sep = path.includes('?') ? '&' : '?';
  const url = `https://www.googleapis.com/books/v1${path}${sep}key=${apiKey}`;

  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    console.error('Google Books proxy error:', error);
    return NextResponse.json({ error: 'Failed to fetch from Google Books' }, { status: 502 });
  }
}
