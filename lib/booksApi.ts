const GB_BASE = 'https://www.googleapis.com/books/v1';
const OL_BASE = 'https://openlibrary.org';
const OL_COVERS = 'https://covers.openlibrary.org';

export type BookKind = 'book' | 'author';

export interface BookItem {
  id: string;        // Google Books volume ID or author name
  title: string;
  subtitle: string;  // Author name(s) for books
  year: number;
  genres: string[];
  rating: number;    // Google averageRating (0–5) or 0
  reviews: number;   // ratingsCount
  image: string;
  kind: BookKind;
  authorId?: string; // Primary author name (for linking to author page)
  overview?: string;
  series?: string[];
  pageCount?: number;
  publisher?: string;
}

export interface BookAuthorDetails {
  id: string;           // Author name
  name: string;
  bio: string;
  photo: string;
  topSubjects: string[];
}

export interface BookWork {
  id: string;           // Google Books volume ID
  title: string;
  year: number;
  coverImage: string;
  description: string;
  genres: string[];
  series: string[];
  rating: number;
  reviews: number;
  pageCount?: number;
  publisher?: string;
}

export interface SeriesGroup {
  name: string;
  books: BookWork[];
}

export interface AuthorPageData {
  author: BookAuthorDetails;
  seriesGroups: SeriesGroup[];
  standaloneBooks: BookWork[];
}

// ── Internal Google Books types ───────────────────────────────────────────

interface GBVolumeInfo {
  title?: string;
  subtitle?: string;
  authors?: string[];
  publishedDate?: string;
  description?: string;
  pageCount?: number;
  categories?: string[];
  averageRating?: number;
  ratingsCount?: number;
  publisher?: string;
  imageLinks?: {
    thumbnail?: string;
    smallThumbnail?: string;
    small?: string;
    medium?: string;
    large?: string;
  };
  seriesInfo?: {
    shortSeriesBookTitle?: string;
    bookDisplayNumber?: string;
    volumeSeries?: Array<{
      seriesId?: string;
      seriesBookType?: string;
      orderNumber?: number;
    }>;
  };
}

interface GBVolume {
  id: string;
  volumeInfo: GBVolumeInfo;
}

// ── Helpers ───────────────────────────────────────────────────────────────

function cleanImageUrl(url: string | undefined): string {
  if (!url) return '';
  // Convert to https and remove the curl/fold edge styling for a clean flat cover
  return url
    .replace(/^http:\/\//, 'https://')
    .replace(/&edge=curl/g, '');
}

function parseYear(dateStr: string | undefined): number {
  if (!dateStr) return 0;
  const n = parseInt(dateStr.slice(0, 4));
  return isNaN(n) ? 0 : n;
}

function extractSeries(volumeInfo: GBVolumeInfo): string[] {
  const si = volumeInfo.seriesInfo;
  if (!si) return [];
  // Build "Series Name #N" string when we have order info
  const orderNum = si.volumeSeries?.[0]?.orderNumber;
  const displayNum = si.bookDisplayNumber ? parseInt(si.bookDisplayNumber) : undefined;
  const num = orderNum ?? displayNum;
  const shortTitle = si.shortSeriesBookTitle;
  if (shortTitle && num) return [`${shortTitle} #${num}`];
  if (shortTitle) return [shortTitle];
  return [];
}

function volumeToBookItem(vol: GBVolume): BookItem {
  const v = vol.volumeInfo;
  const authors = v.authors ?? [];
  return {
    id: vol.id,
    title: v.title ?? 'Unknown Title',
    subtitle: authors.join(', '),
    year: parseYear(v.publishedDate),
    genres: (v.categories ?? []).flatMap((c) => c.split(' / ')).slice(0, 3),
    rating: v.averageRating ?? 0,
    reviews: v.ratingsCount ?? 0,
    image: cleanImageUrl(v.imageLinks?.thumbnail ?? v.imageLinks?.smallThumbnail),
    kind: 'book',
    authorId: authors[0],
    overview: v.description,
    series: extractSeries(v),
    pageCount: v.pageCount,
    publisher: v.publisher,
  };
}

function volumeToBookWork(vol: GBVolume): BookWork {
  const v = vol.volumeInfo;
  return {
    id: vol.id,
    title: v.title ?? 'Unknown',
    year: parseYear(v.publishedDate),
    coverImage: cleanImageUrl(v.imageLinks?.thumbnail ?? v.imageLinks?.smallThumbnail),
    description: v.description ?? '',
    genres: (v.categories ?? []).flatMap((c) => c.split(' / ')).slice(0, 3),
    series: extractSeries(v),
    rating: v.averageRating ?? 0,
    reviews: v.ratingsCount ?? 0,
    pageCount: v.pageCount,
    publisher: v.publisher,
  };
}

/**
 * Route requests through /api/books/google on the client to hide the API key.
 * On the server, hit Google Books directly.
 */
async function gbFetch(path: string): Promise<Response> {
  if (typeof window === 'undefined') {
    const apiKey = process.env.GOOGLE_BOOKS_API_KEY ?? '';
    const sep = path.includes('?') ? '&' : '?';
    return fetch(`${GB_BASE}${path}${sep}key=${apiKey}`);
  }
  return fetch(`/api/books/google?path=${encodeURIComponent(path)}`);
}

/**
 * Route OL requests through /api/books/proxy on the client (CORS workaround).
 * On the server, hit Open Library directly.
 */
async function olFetch(path: string): Promise<Response> {
  if (typeof window === 'undefined') {
    return fetch(`${OL_BASE}${path}`, {
      headers: { 'User-Agent': 'RateIt/1.0', Accept: 'application/json' },
    });
  }
  return fetch(`/api/books/proxy?path=${encodeURIComponent(path)}`);
}

function authorPhotoUrl(photoId: number | null | undefined): string {
  if (!photoId || photoId < 0) return '';
  return `${OL_COVERS}/a/id/${photoId}-L.jpg`;
}

function extractBio(bio: unknown): string {
  if (!bio) return '';
  if (typeof bio === 'string') return bio;
  if (typeof bio === 'object' && bio !== null && 'value' in bio) {
    return String((bio as { value: unknown }).value);
  }
  return '';
}

/**
 * Look up an author on Open Library by name and return their bio and photo.
 * Returns null silently if OL is unreachable or the author isn't found.
 */
async function fetchOLAuthorMeta(
  authorName: string
): Promise<{ bio: string; photo: string } | null> {
  try {
    // Step 1: search OL for the author by name
    const searchRes = await olFetch(
      `/search/authors.json?q=${encodeURIComponent(authorName)}&limit=1`
    );
    if (!searchRes.ok) return null;
    const searchData = await searchRes.json();
    const doc = searchData?.docs?.[0];
    if (!doc?.key) return null;

    const olId: string = doc.key.split('/').pop() ?? doc.key;

    // Step 2: fetch author details
    const authorRes = await olFetch(`/authors/${olId}.json`);
    if (!authorRes.ok) return null;
    const d = await authorRes.json() as Record<string, unknown>;

    const photoIds = (d['photos'] as number[] | undefined) ?? [];
    return {
      bio: extractBio(d['bio']),
      photo: authorPhotoUrl(photoIds.find((p) => p > 0)),
    };
  } catch {
    return null;
  }
}

// ── Public API ────────────────────────────────────────────────────────────

/**
 * Search for books and authors simultaneously.
 * Author cards are derived by searching inauthor: and surfacing a synthetic author item
 * when the query closely matches an author name in the results.
 */
export async function searchBooks(query: string, limit = 20): Promise<BookItem[]> {
  if (!query.trim()) return [];
  try {
    const [booksRes, authorRes] = await Promise.all([
      gbFetch(
        `/volumes?q=${encodeURIComponent(query)}&maxResults=${limit}&orderBy=relevance&langRestrict=en&printType=books`
      ),
      gbFetch(
        `/volumes?q=inauthor:${encodeURIComponent(`"${query}"`)}&maxResults=5&orderBy=relevance&langRestrict=en&printType=books`
      ),
    ]);

    const seen = new Set<string>();
    const books: BookItem[] = [];

    if (booksRes.ok) {
      const data = await booksRes.json();
      for (const item of ((data.items ?? []) as GBVolume[]).map(volumeToBookItem)) {
        if (!seen.has(item.id)) { seen.add(item.id); books.push(item); }
      }
    }

    // Synthesize author cards from inauthor: results
    const authorCandidates: { name: string; subtitle: string; genres: string[] }[] = [];
    if (authorRes.ok) {
      const data = await authorRes.json();
      const vols = (data.items ?? []) as GBVolume[];
      const authorNamesSeen = new Set<string>();
      const queryLower = query.toLowerCase();
      for (const vol of vols) {
        for (const name of vol.volumeInfo.authors ?? []) {
          if (authorNamesSeen.has(name)) continue;
          if (
            !name.toLowerCase().includes(queryLower) &&
            !queryLower.includes(name.toLowerCase().split(' ')[0].toLowerCase())
          ) continue;
          authorNamesSeen.add(name);
          authorCandidates.push({
            name,
            subtitle: vol.volumeInfo.title ?? '',
            genres: (vol.volumeInfo.categories ?? []).flatMap((c) => c.split(' / ')).slice(0, 3),
          });
        }
      }
    }

    // Fetch OL photos for author cards in parallel
    const authors: BookItem[] = await Promise.all(
      authorCandidates.map(async ({ name, subtitle, genres }) => {
        const olMeta = await fetchOLAuthorMeta(name).catch(() => null);
        return {
          id: name,
          title: name,
          subtitle,
          year: 0,
          genres,
          rating: 0,
          reviews: 0,
          image: olMeta?.photo ?? '',
          kind: 'author' as BookKind,
        };
      })
    );

    // Authors first, then books
    return [...authors, ...books];
  } catch (error) {
    console.error('Error searching books:', error);
    return [];
  }
}

function dedup(items: BookItem[]): BookItem[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

async function gbVolumes(q: string, params = ''): Promise<BookItem[]> {
  const res = await gbFetch(
    `/volumes?q=${encodeURIComponent(q)}&langRestrict=en&printType=books${params}`
  );
  if (!res.ok) return [];
  const data = await res.json();
  return ((data.items ?? []) as GBVolume[]).map(volumeToBookItem);
}

/**
 * Fetch popular books by rotating through well-known authors daily.
 * Single-author queries only — Google Books does not support OR between inauthor: terms.
 */
export async function fetchPopularBooks(): Promise<BookItem[]> {
  const popularAuthors = [
    '"Stephen King"',
    '"James Patterson"',
    '"J.K. Rowling"',
    '"J.R.R. Tolkien"',
    '"John Grisham"',
    '"Dan Brown"',
    '"Lee Child"',
    '"George R.R. Martin"',
    '"Brandon Sanderson"',
    '"Nora Roberts"',
    '"Nicholas Sparks"',
    '"Agatha Christie"',
    '"Arthur Conan Doyle"',
    '"Gillian Flynn"',
    '"Tana French"',
    '"Michael Connelly"',
    '"Harlan Coben"',
  ];
  const idx = Math.floor(Date.now() / (1000 * 60 * 60 * 24)) % popularAuthors.length;
  try {
    const items = await gbVolumes(
      `inauthor:${popularAuthors[idx]}`,
      '&maxResults=40&orderBy=relevance'
    );
    return dedup(items);
  } catch (error) {
    console.error('Error fetching popular books:', error);
    return [];
  }
}

/**
 * Fetch new releases across fiction, thriller, romance, mystery, and fantasy —
 * mimicking the multi-genre new releases shelves at a bookstore.
 */
export async function fetchNewReleases(): Promise<BookItem[]> {
  const year = new Date().getFullYear();
  const genres = ['fiction', 'thriller', 'romance', 'mystery', 'fantasy'];
  try {
    const results = await Promise.all(
      genres.map((genre) =>
        gbVolumes(`subject:${genre} ${year}`, '&maxResults=10&orderBy=newest').catch(() => [])
      )
    );
    // Interleave genres so variety appears at the top rather than all fiction first
    const interleaved: BookItem[] = [];
    const max = Math.max(...results.map((r) => r.length));
    for (let i = 0; i < max; i++) {
      for (const list of results) {
        if (list[i]) interleaved.push(list[i]);
      }
    }
    return dedup(interleaved);
  } catch (error) {
    console.error('Error fetching new releases:', error);
    return [];
  }
}

/**
 * Fetch a single book by Google Books volume ID.
 */
export async function fetchBookById(volumeId: string): Promise<BookItem | null> {
  try {
    const res = await gbFetch(`/volumes/${encodeURIComponent(volumeId)}`);
    if (!res.ok) return null;
    const vol = await res.json() as GBVolume;
    return volumeToBookItem(vol);
  } catch {
    return null;
  }
}

/**
 * Build author metadata: subjects from Google Books, bio + photo from Open Library.
 */
export async function fetchAuthorDetails(authorName: string): Promise<BookAuthorDetails | null> {
  if (!authorName) return null;
  try {
    // Fetch Google Books subjects and OL bio/photo in parallel
    const [gbRes, olMeta] = await Promise.all([
      gbFetch(
        `/volumes?q=inauthor:${encodeURIComponent(`"${authorName}"`)}&maxResults=10&orderBy=relevance&langRestrict=en&printType=books`
      ),
      fetchOLAuthorMeta(authorName),
    ]);

    const vols: GBVolume[] = gbRes.ok
      ? ((await gbRes.json()).items ?? [])
      : [];

    const subjects = vols.flatMap((v) =>
      (v.volumeInfo.categories ?? []).flatMap((c) => c.split(' / '))
    );

    return {
      id: authorName,
      name: authorName,
      bio: olMeta?.bio ?? '',
      photo: olMeta?.photo ?? '',
      topSubjects: Array.from(new Set(subjects)).slice(0, 5),
    };
  } catch {
    return null;
  }
}

/**
 * Fetch all books by an author, up to 160 results.
 */
export async function fetchAuthorWorks(authorName: string): Promise<BookWork[]> {
  const MAX_RESULTS = 40;
  const MAX_PAGES = 4;
  const query = `inauthor:${encodeURIComponent(`"${authorName}"`)}`;

  try {
    const firstRes = await gbFetch(
      `/volumes?q=${query}&maxResults=${MAX_RESULTS}&startIndex=0&orderBy=newest&langRestrict=en&printType=books`
    );
    if (!firstRes.ok) return [];
    const firstData = await firstRes.json();
    const total: number = firstData.totalItems ?? 0;
    const works = ((firstData.items ?? []) as GBVolume[]).map(volumeToBookWork);

    if (total <= MAX_RESULTS) return works;

    const offsets: number[] = [];
    for (
      let offset = MAX_RESULTS;
      offset < Math.min(total, MAX_RESULTS * MAX_PAGES);
      offset += MAX_RESULTS
    ) {
      offsets.push(offset);
    }

    const pages = await Promise.all(
      offsets.map((offset) =>
        gbFetch(
          `/volumes?q=${query}&maxResults=${MAX_RESULTS}&startIndex=${offset}&orderBy=newest&langRestrict=en&printType=books`
        )
          .then((r) => (r.ok ? r.json() : { items: [] }))
          .then((d) => ((d.items ?? []) as GBVolume[]).map(volumeToBookWork))
          .catch(() => [] as BookWork[])
      )
    );

    const all = [...works, ...pages.flat()];
    // Deduplicate by volume ID (Google Books can return duplicates across pages)
    const seen = new Set<string>();
    return all.filter((w) => {
      if (seen.has(w.id)) return false;
      seen.add(w.id);
      return true;
    });
  } catch {
    return [];
  }
}

/**
 * Fetch all data for the author detail page.
 */
export async function fetchAuthorPageData(authorName: string): Promise<AuthorPageData | null> {
  try {
    const [author, works] = await Promise.all([
      fetchAuthorDetails(authorName),
      fetchAuthorWorks(authorName),
    ]);

    if (!author) return null;

    const subjects = works.flatMap((w) => w.genres);
    author.topSubjects = Array.from(new Set(subjects)).slice(0, 5);

    const standaloneBooks = [...works].sort(
      (a, b) => (a.year || 9999) - (b.year || 9999)
    );

    return { author, seriesGroups: [], standaloneBooks };
  } catch {
    return null;
  }
}

// ── my-ratings detail resolver ────────────────────────────────────────────

export interface BookRatingDetails {
  title: string;
  subtitle?: string;
  image: string;
  year?: number;
  kind: 'book' | 'author' | 'series';
}

/**
 * Resolve display metadata for a saved rating (used by the my-ratings page).
 */
export async function fetchBookRatingDetails(
  itemId: string,
  itemType: string
): Promise<BookRatingDetails | null> {
  if (itemType === 'book') {
    const book = await fetchBookById(itemId);
    if (!book) return null;
    return {
      title: book.title,
      subtitle: book.subtitle || undefined,
      image: book.image,
      year: book.year || undefined,
      kind: 'book',
    };
  }
  if (itemType === 'book-author') {
    // itemId is the author name for new ratings; legacy OL IDs won't resolve
    return {
      title: itemId,
      image: '',
      kind: 'author',
    };
  }
  if (itemType === 'book-series') {
    const sep = itemId.indexOf('::');
    const seriesName = sep >= 0 ? itemId.slice(sep + 2) : itemId;
    return {
      title: seriesName,
      image: '',
      kind: 'series',
    };
  }
  return null;
}

/**
 * Fetch an author as a BookItem (used in my-ratings).
 */
export async function fetchAuthorById(authorName: string): Promise<BookItem | null> {
  const details = await fetchAuthorDetails(authorName);
  if (!details) return null;
  return {
    id: authorName,
    title: details.name,
    subtitle: '',
    year: 0,
    genres: details.topSubjects.slice(0, 3),
    rating: 0,
    reviews: 0,
    image: '',
    kind: 'author',
  };
}

/**
 * Extract unique genres from a list of BookItems for filter pills.
 */
export function getUniqueBookGenres(items: BookItem[]): string[] {
  const all = items.flatMap((item) => item.genres);
  return ['All', ...Array.from(new Set(all)).sort()];
}

/**
 * Parse a series string into a display label like "Robert Langdon #1".
 */
export function parseSeriesLabel(series: string[] | undefined): string | null {
  if (!series?.length) return null;
  const s = series[0].trim();

  const commaNum = s.match(/^(.+?),\s*(\d+)$/);
  if (commaNum) return `${commaNum[1].trim()} #${commaNum[2]}`;

  const hashNum = s.match(/^(.+?)\s*#\s*(\d+)$/);
  if (hashNum) return `${hashNum[1].trim()} #${hashNum[2]}`;

  const bookNum = s.match(/^(.+?)\s+book\s+(\d+)$/i);
  if (bookNum) return `${bookNum[1].trim()} #${bookNum[2]}`;

  return s;
}
