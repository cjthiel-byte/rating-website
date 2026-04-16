export async function GET() {
  try {
    const res = await fetch(
      'https://rss.applemarketingtools.com/api/v2/us/music/most-played/25/albums.json',
      { next: { revalidate: 3600 } } // cache for 1 hour
    );

    if (!res.ok) {
      return Response.json({ feed: { results: [] } }, { status: res.status });
    }

    const data = await res.json();
    return Response.json(data);
  } catch {
    return Response.json({ feed: { results: [] } }, { status: 500 });
  }
}
