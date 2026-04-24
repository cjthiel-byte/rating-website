const ITUNES_BASE = 'https://itunes.apple.com';

interface iTunesPodcastRaw {
  kind?: string;
  wrapperType?: string;
  collectionId?: number;
  trackId?: number;
  collectionName?: string;
  trackName?: string;
  artistName?: string;
  primaryGenreName?: string;
  artworkUrl100?: string;
  artworkUrl600?: string;
  releaseDate?: string;
  trackCount?: number;
  description?: string;
  shortDescription?: string;
  trackTimeMillis?: number;
  previewUrl?: string;
  id?: string;
  name?: string;
  genres?: { name: string }[];
}

export type PodcastKind = 'podcast' | 'episode';

export interface PodcastItem {
  id: number;
  title: string;         // Podcast name or episode title
  subtitle: string;      // Author (for podcast), podcast name (for episode)
  year: number;
  genres: string[];
  image: string;
  kind: PodcastKind;
  podcastId?: number;    // For episodes: parent podcast ID
  description?: string;
  duration?: string;     // Formatted duration for episodes
  episodeCount?: number; // For podcasts
  previewUrl?: string;   // Short audio preview URL (episodes)
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

function upgradeArtwork(url: string | undefined): string {
  if (!url) return '🎙️';
  return url.replace('100x100bb', '500x500bb').replace('60x60bb', '500x500bb');
}

function parseYear(dateStr: string | undefined): number {
  if (!dateStr) return 0;
  return new Date(dateStr).getFullYear();
}

export async function fetchPopularPodcasts(): Promise<PodcastItem[]> {
  try {
    const response = await fetch('/api/podcasts/popular');
    if (!response.ok) throw new Error(`RSS error: ${response.status}`);
    const data = await response.json();
    const results: iTunesPodcastRaw[] = data?.feed?.results ?? [];
    if (results.length === 0) return [];

    // Batch lookup to get artistName and episodeCount
    const ids = results.map((item) => item.id).join(',');
    const lookupMap = new Map<string, iTunesPodcastRaw>();
    try {
      const lookupRes = await fetch(`${ITUNES_BASE}/lookup?id=${ids}`);
      if (lookupRes.ok) {
        const lookupData = await lookupRes.json();
        for (const item of (lookupData?.results ?? [])) {
          const id = item.collectionId ?? item.trackId;
          if (id) lookupMap.set(String(id), item);
        }
      }
    } catch { /* non-critical */ }

    return results.map((item): PodcastItem => {
      const extra = item.id != null ? lookupMap.get(item.id) : undefined;
      return {
        id: parseInt(item.id ?? '0'),
        title: item.name || 'Unknown Podcast',
        subtitle: item.artistName || extra?.artistName || '',
        year: item.releaseDate ? parseYear(item.releaseDate) : 0,
        genres: item.genres ? item.genres.map((g) => g.name).filter(Boolean) : [],
        image: upgradeArtwork(item.artworkUrl100),
        kind: 'podcast',
        episodeCount: extra?.trackCount,
      };
    });
  } catch (error) {
    console.error('Error fetching popular podcasts:', error);
    return [];
  }
}

export async function searchPodcasts(
  query: string,
  limit: number = 30
): Promise<PodcastItem[]> {
  try {
    const url = `${ITUNES_BASE}/search?term=${encodeURIComponent(query)}&media=podcast&entity=podcast,podcastEpisode&limit=${limit}&country=us`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Search error: ${response.status}`);
    const data = await response.json();
    const results: iTunesPodcastRaw[] = data?.results ?? [];

    const items: PodcastItem[] = [];
    for (const item of results) {
      if (item.kind === 'podcast') {
        items.push({
          id: item.collectionId ?? item.trackId ?? 0,
          title: item.collectionName || item.trackName || 'Unknown Podcast',
          subtitle: item.artistName || '',
          year: parseYear(item.releaseDate),
          genres: item.primaryGenreName ? [item.primaryGenreName] : [],
          image: upgradeArtwork(item.artworkUrl600 || item.artworkUrl100),
          kind: 'podcast',
          episodeCount: item.trackCount,
        });
      } else if (item.wrapperType === 'podcastEpisode') {
        items.push({
          id: item.trackId ?? 0,
          title: item.trackName || 'Unknown Episode',
          subtitle: item.collectionName || '',
          year: parseYear(item.releaseDate),
          genres: item.primaryGenreName ? [item.primaryGenreName] : [],
          image: upgradeArtwork(item.artworkUrl600 || item.artworkUrl100),
          kind: 'episode',
          podcastId: item.collectionId,
          description: item.description || item.shortDescription,
          duration: item.trackTimeMillis ? formatDuration(item.trackTimeMillis) : undefined,
          previewUrl: item.previewUrl || undefined,
        });
      }
    }
    return items;
  } catch (error) {
    console.error('Error searching podcasts:', error);
    return [];
  }
}

export async function fetchPodcastEpisodes(podcastId: number): Promise<{
  podcast: PodcastItem | null;
  episodes: PodcastItem[];
}> {
  try {
    const url = `${ITUNES_BASE}/lookup?id=${podcastId}&entity=podcastEpisode&limit=200`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Lookup error: ${response.status}`);
    const data = await response.json();
    const results: iTunesPodcastRaw[] = data?.results ?? [];

    let podcast: PodcastItem | null = null;
    const episodes: PodcastItem[] = [];

    for (const item of results) {
      if (item.kind === 'podcast' || (item.wrapperType === 'track' && item.kind === 'podcast')) {
        podcast = {
          id: item.collectionId ?? item.trackId ?? 0,
          title: item.collectionName || item.trackName || 'Unknown Podcast',
          subtitle: item.artistName || '',
          year: parseYear(item.releaseDate),
          genres: item.primaryGenreName ? [item.primaryGenreName] : [],
          image: upgradeArtwork(item.artworkUrl600 || item.artworkUrl100),
          kind: 'podcast',
          episodeCount: item.trackCount,
        };
      } else if (item.wrapperType === 'podcastEpisode') {
        episodes.push({
          id: item.trackId ?? 0,
          title: item.trackName || 'Unknown Episode',
          subtitle: item.collectionName || '',
          year: parseYear(item.releaseDate),
          genres: item.primaryGenreName ? [item.primaryGenreName] : [],
          image: upgradeArtwork(item.artworkUrl600 || item.artworkUrl100),
          kind: 'episode',
          podcastId: podcastId,
          description: item.description || item.shortDescription,
          duration: item.trackTimeMillis ? formatDuration(item.trackTimeMillis) : undefined,
          previewUrl: item.previewUrl || undefined,
        });
      }
    }

    // Sort newest first
    episodes.sort((a, b) => b.year - a.year);

    return { podcast, episodes };
  } catch (error) {
    console.error('Error fetching podcast episodes:', error);
    return { podcast: null, episodes: [] };
  }
}

export async function fetchPodcastById(id: string | number): Promise<PodcastItem | null> {
  try {
    // Use server-side route to avoid CORS/availability differences with direct iTunes calls
    const response = await fetch(`/api/podcasts/lookup?id=${id}`);
    if (!response.ok) return null;
    const data = await response.json();
    const item: iTunesPodcastRaw = data?.results?.[0];
    if (!item) return null;
    const isEpisode = item.kind === 'podcast-episode' || item.wrapperType === 'podcastEpisode';
    return {
      id: item.collectionId || item.trackId || Number(id),
      title: isEpisode ? (item.trackName || 'Unknown Episode') : (item.collectionName || item.trackName || 'Unknown'),
      subtitle: isEpisode ? (item.collectionName || item.artistName || '') : (item.artistName || ''),
      year: parseYear(item.releaseDate),
      genres: item.primaryGenreName ? [item.primaryGenreName] : [],
      image: upgradeArtwork(item.artworkUrl600 || item.artworkUrl100),
      kind: isEpisode ? 'episode' : 'podcast',
      episodeCount: item.trackCount,
    };
  } catch {
    return null;
  }
}

export function getUniquePodcastGenres(items: PodcastItem[]): string[] {
  const all = items.flatMap(item => item.genres);
  return ['All', ...Array.from(new Set(all)).sort()];
}
