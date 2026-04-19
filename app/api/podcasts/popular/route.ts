export async function GET() {
  try {
    const res = await fetch(
      'https://rss.applemarketingtools.com/api/v2/us/podcasts/top/50/podcasts.json',
      { next: { revalidate: 3600 } }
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
