import { NextResponse } from 'next/server';

export async function GET() {
  const apiKey = process.env.GOOGLE_BOOKS_API_KEY;
  if (!apiKey || apiKey === 'YOUR_KEY_HERE') {
    return NextResponse.json({ online: false, error: 'API key not configured' });
  }

  try {
    const res = await fetch(
      `https://www.googleapis.com/books/v1/volumes?q=test&maxResults=1&key=${apiKey}`,
      { signal: AbortSignal.timeout(6000) }
    );
    return NextResponse.json({ online: res.ok });
  } catch {
    return NextResponse.json({ online: false });
  }
}
