import { NextResponse } from 'next/server';

export async function GET() {
  const apiKey = process.env.GOOGLE_BOOKS_API_KEY;
  if (!apiKey || apiKey === 'YOUR_KEY_HERE') {
    return NextResponse.json({ online: false, error: 'API key not configured' });
  }
  return NextResponse.json({ online: true });
}
