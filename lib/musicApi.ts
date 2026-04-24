const ITUNES_BASE = 'https://itunes.apple.com';

interface iTunesRawItem {
  wrapperType?: string;
  kind?: string;
  artistId?: number;
  artistName?: string;
  primaryGenreName?: string;
  collectionId?: number;
  collectionName?: string;
  trackId?: number;
  trackName?: string;
  releaseDate?: string;
  trackCount?: number;
  artworkUrl100?: string;
  trackTimeMillis?: number;
  previewUrl?: string;
  id?: string;
  name?: string;
  genres?: { name: string }[];
  url?: string;
  trackNumber?: number;
}

export type MusicKind = 'artist' | 'album' | 'song';

export interface MusicItem {
  id: number;
  title: string;        // Artist name, album name, or song title
  subtitle: string;     // Artist name (for album/song), empty for artist
  year: number;
  genres: string[];
  rating: number;       // Always 0 — no external community rating; user's own rating fills this
  reviews: number;
  duration?: string;    // Formatted mm:ss for songs
  image: string;
  kind: MusicKind;
  artistId?: number;    // For albums/songs: link back to artist
  overview?: string;
  previewUrl?: string;  // 30-second iTunes audio preview URL
}

// Convert milliseconds to m:ss string
function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

// Upgrade artwork URL from 100px thumbnail to 500px
function upgradeArtwork(url: string | undefined): string {
  if (!url) return '🎵';
  return url.replace('100x100bb', '500x500bb').replace('60x60bb', '500x500bb');
}

function parseYear(dateStr: string | undefined): number {
  if (!dateStr) return 0;
  return new Date(dateStr).getFullYear();
}

function iTunesResultToMusicItem(item: iTunesRawItem): MusicItem | null {
  const type = item.wrapperType;

  if (type === 'artist') {
    return {
      id: item.artistId ?? 0,
      title: item.artistName || 'Unknown Artist',
      subtitle: '',
      year: 0,
      genres: item.primaryGenreName ? [item.primaryGenreName] : [],
      rating: 0,
      reviews: 0,
      image: '🎤',
      kind: 'artist',
      artistId: item.artistId,
    };
  }

  if (type === 'collection') {
    return {
      id: item.collectionId ?? 0,
      title: item.collectionName || 'Unknown Album',
      subtitle: item.artistName || '',
      year: parseYear(item.releaseDate),
      genres: item.primaryGenreName ? [item.primaryGenreName] : [],
      rating: 0,
      reviews: item.trackCount || 0,
      image: upgradeArtwork(item.artworkUrl100),
      kind: 'album',
      artistId: item.artistId,
      overview: `${item.trackCount || '?'} tracks`,
    };
  }

  if (type === 'track' && item.kind === 'song') {
    return {
      id: item.trackId ?? 0,
      title: item.trackName || 'Unknown Track',
      subtitle: item.artistName || '',
      year: parseYear(item.releaseDate),
      genres: item.primaryGenreName ? [item.primaryGenreName] : [],
      rating: 0,
      reviews: 0,
      duration: item.trackTimeMillis ? formatDuration(item.trackTimeMillis) : undefined,
      image: upgradeArtwork(item.artworkUrl100),
      kind: 'song',
      artistId: item.artistId,
      overview: item.collectionName || '',
      previewUrl: item.previewUrl || undefined,
    };
  }

  return null;
}

// Fetch top albums via our Next.js proxy (avoids CORS on the Apple RSS feed)
export async function fetchPopularMusic(): Promise<MusicItem[]> {
  try {
    const response = await fetch('/api/music/popular');
    if (!response.ok) throw new Error(`RSS error: ${response.status}`);

    const data = await response.json();
    const results: iTunesRawItem[] = data?.feed?.results ?? [];
    if (results.length === 0) return [];

    // Batch-lookup album IDs via iTunes to get artistId for each album (one request)
    const artistIdMap = new Map<string, number>();
    try {
      const ids = results.map((item) => item.id).join(',');
      const lookupRes = await fetch(`${ITUNES_BASE}/lookup?id=${ids}`);
      if (lookupRes.ok) {
        const lookupData = await lookupRes.json();
        for (const item of (lookupData?.results ?? [])) {
          if (item.collectionId && item.artistId) {
            artistIdMap.set(String(item.collectionId), item.artistId);
          }
        }
      }
    } catch { /* non-critical */ }

    return results.map((item): MusicItem => ({
      id: parseInt(item.id ?? '0'),
      title: item.name || 'Unknown Album',
      subtitle: item.artistName || '',
      year: item.releaseDate ? parseYear(item.releaseDate) : 0,
      genres: item.genres ? item.genres.map((g) => g.name).filter(Boolean) : [],
      rating: 0,
      reviews: 0,
      image: upgradeArtwork(item.artworkUrl100),
      kind: 'album',
      artistId: item.id != null ? artistIdMap.get(item.id) : undefined,
      overview: item.url,
    }));
  } catch (error) {
    console.error('Error fetching popular music:', error);
    return [];
  }
}

// Fetch an artist's top album artwork by artistId (used to give artists a real image)
async function fetchArtistTopArtwork(artistId: number): Promise<string | null> {
  try {
    const url = `${ITUNES_BASE}/lookup?id=${artistId}&entity=album&limit=5`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const album = (data?.results as iTunesRawItem[] ?? []).find((r) => r.wrapperType === 'collection');
    return album?.artworkUrl100 ? upgradeArtwork(album.artworkUrl100) : null;
  } catch {
    return null;
  }
}

// Search iTunes for artists, albums, and songs
export async function searchMusic(
  query: string,
  limit: number = 30
): Promise<MusicItem[]> {
  try {
    const url = `${ITUNES_BASE}/search?term=${encodeURIComponent(query)}&media=music&entity=musicArtist,album,song&limit=${limit}&country=us`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Search error: ${response.status}`);

    const data = await response.json();
    const results: iTunesRawItem[] = data?.results ?? [];

    const items = results
      .map(iTunesResultToMusicItem)
      .filter((item): item is MusicItem => item !== null);

    // Enrich artist results with their top album artwork in parallel
    const artists = items.filter(i => i.kind === 'artist');
    if (artists.length > 0) {
      const artworks = await Promise.all(
        artists.map(a => fetchArtistTopArtwork(a.id))
      );
      artists.forEach((artist, idx) => {
        if (artworks[idx]) artist.image = artworks[idx]!;
      });
    }

    return items;
  } catch (error) {
    console.error('Error searching music:', error);
    return [];
  }
}

// Fetch an artist's albums (discography)
export async function fetchArtistDiscography(artistId: number): Promise<{
  artist: MusicItem | null;
  albums: MusicItem[];
}> {
  try {
    const url = `${ITUNES_BASE}/lookup?id=${artistId}&entity=album&limit=50`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Lookup error: ${response.status}`);

    const data = await response.json();
    const results: iTunesRawItem[] = data?.results ?? [];

    let artist: MusicItem | null = null;
    const albums: MusicItem[] = [];

    for (const item of results) {
      if (item.wrapperType === 'artist') {
        artist = iTunesResultToMusicItem(item);
      } else if (item.wrapperType === 'collection') {
        const album = iTunesResultToMusicItem(item);
        if (album) albums.push(album);
      }
    }

    // Sort albums newest first
    albums.sort((a, b) => b.year - a.year);

    // Give the artist a real image from their most recent album cover
    if (artist && albums.length > 0) {
      const cover = albums.find(a => a.image.startsWith('http'))?.image;
      if (cover) artist.image = cover;
    }

    return { artist, albums };
  } catch (error) {
    console.error('Error fetching artist discography:', error);
    return { artist: null, albums: [] };
  }
}

// Fetch an album and its tracks
export async function fetchAlbumTracks(albumId: number): Promise<{
  album: MusicItem | null;
  tracks: MusicItem[];
}> {
  try {
    const url = `${ITUNES_BASE}/lookup?id=${albumId}&entity=song`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Lookup error: ${response.status}`);

    const data = await response.json();
    const results: iTunesRawItem[] = data?.results ?? [];

    let album: MusicItem | null = null;
    const tracks: MusicItem[] = [];

    for (const item of results) {
      if (item.wrapperType === 'collection') {
        album = iTunesResultToMusicItem(item);
      } else if (item.wrapperType === 'track' && item.kind === 'song') {
        const track = iTunesResultToMusicItem(item);
        if (track) tracks.push(track);
      }
    }

    // Sort by disc/track number
    tracks.sort((a, b) => {
      const ra = results.find(r => r.trackId === a.id);
      const rb = results.find(r => r.trackId === b.id);
      return (ra?.trackNumber ?? 0) - (rb?.trackNumber ?? 0);
    });

    return { album, tracks };
  } catch (error) {
    console.error('Error fetching album tracks:', error);
    return { album: null, tracks: [] };
  }
}

// Fetch a single music item by its iTunes ID (used in my-ratings page)
export async function fetchMusicById(id: string): Promise<MusicItem | null> {
  try {
    const url = `${ITUNES_BASE}/lookup?id=${id}`;
    const response = await fetch(url);
    if (!response.ok) return null;

    const data = await response.json();
    const item = data?.results?.[0];
    if (!item) return null;

    const musicItem = iTunesResultToMusicItem(item);
    if (!musicItem) return null;

    // Enrich artist items with their top album artwork
    if (musicItem.kind === 'artist') {
      const artwork = await fetchArtistTopArtwork(musicItem.id);
      if (artwork) musicItem.image = artwork;
    }

    return musicItem;
  } catch (error) {
    console.error('Error fetching music by ID:', error);
    return null;
  }
}

// Get unique genres from a list of music items
export function getUniqueMusicGenres(items: MusicItem[]): string[] {
  const all = items.flatMap(item => item.genres);
  return ['All', ...Array.from(new Set(all)).sort()];
}
