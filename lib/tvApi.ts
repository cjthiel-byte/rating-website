const TMDB_BASE = 'https://api.themoviedb.org/3';

interface TMDBShowRaw {
  id: number;
  name?: string;
  original_name?: string;
  first_air_date?: string;
  last_air_date?: string;
  in_production?: boolean;
  genres?: ({ name: string } | string)[];
  vote_average?: number;
  vote_count?: number;
  poster_path?: string | null;
  backdrop_path?: string | null;
  overview?: string;
  status?: string;
  networks?: { name: string }[];
  number_of_seasons?: number;
  seasons?: TMDBSeasonRaw[];
}

interface TMDBSeasonRaw {
  id: number;
  season_number: number;
  name?: string;
  overview?: string;
  episode_count: number;
  air_date?: string;
  poster_path?: string | null;
  vote_average?: number;
}

interface TMDBEpisodeRaw {
  id: number;
  season_number: number;
  episode_number: number;
  name?: string;
  overview?: string;
  air_date?: string;
  runtime?: number | null;
  still_path?: string | null;
  vote_average?: number;
}

function apiKey() {
  return process.env.NEXT_PUBLIC_TMDB_API_KEY ?? '';
}

function posterUrl(path: string | null | undefined): string {
  if (!path) return '📺';
  return `https://image.tmdb.org/t/p/w500${path}`;
}

function stillUrl(path: string | null | undefined): string {
  if (!path) return '';
  return `https://image.tmdb.org/t/p/w300${path}`;
}

function backdropUrl(path: string | null | undefined): string {
  if (!path) return '';
  return `https://image.tmdb.org/t/p/w1280${path}`;
}

function parseYear(dateStr: string | null | undefined): number {
  if (!dateStr) return 0;
  return parseInt(dateStr.slice(0, 4)) || 0;
}

export interface TVShow {
  id: number;
  title: string;
  year: number;
  lastAirYear: number;
  inProduction: boolean;
  genres: string[];
  rating: number;
  reviews: number;
  image: string;
  overview: string;
  status: string;
  network: string;
  totalSeasons: number;
}

export interface TVSeason {
  id: number;
  seasonNumber: number;
  name: string;
  overview: string;
  episodeCount: number;
  airDate: string;
  image: string;
  tmdbRating: number;
}

export interface TVEpisode {
  id: number;
  showId: number;
  seasonNumber: number;
  episodeNumber: number;
  name: string;
  overview: string;
  airDate: string;
  runtime: number | null;
  image: string;
  tmdbRating: number;
}

export interface TVShowDetails extends TVShow {
  backdropImage: string;
  seasons: TVSeason[];
}

export interface TVRatingDetails {
  title: string;
  subtitle?: string;
  image: string;
  year?: number;
  kind: 'show' | 'season' | 'episode';
}

function mapShow(d: TMDBShowRaw): TVShow {
  return {
    id: d.id,
    title: d.name || d.original_name || '',
    year: parseYear(d.first_air_date),
    lastAirYear: parseYear(d.last_air_date),
    inProduction: d.in_production ?? false,
    genres: (d.genres ?? []).map((g) => (typeof g === 'object' ? g.name : String(g))),
    rating: d.vote_average ?? 0,
    reviews: d.vote_count ?? 0,
    image: posterUrl(d.poster_path),
    overview: d.overview || '',
    status: d.status || '',
    network: d.networks?.[0]?.name || '',
    totalSeasons: d.number_of_seasons ?? 0,
  };
}

export async function fetchPopularShows(page = 1): Promise<TVShow[]> {
  try {
    const res = await fetch(`${TMDB_BASE}/tv/popular?api_key=${apiKey()}&page=${page}`);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results ?? []).map(mapShow);
  } catch {
    return [];
  }
}

export async function searchShows(query: string, page = 1): Promise<TVShow[]> {
  if (!query.trim()) return [];
  try {
    const res = await fetch(
      `${TMDB_BASE}/search/tv?api_key=${apiKey()}&query=${encodeURIComponent(query)}&page=${page}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data.results ?? []).map(mapShow);
  } catch {
    return [];
  }
}

export async function fetchShowDetails(showId: number | string): Promise<TVShowDetails | null> {
  try {
    const res = await fetch(`${TMDB_BASE}/tv/${showId}?api_key=${apiKey()}`);
    if (!res.ok) return null;
    const d = await res.json();

    const seasons: TVSeason[] = ((d.seasons ?? []) as TMDBSeasonRaw[])
      .filter((s) => s.season_number > 0)
      .map((s): TVSeason => ({
        id: s.id,
        seasonNumber: s.season_number,
        name: s.name || `Season ${s.season_number}`,
        overview: s.overview || '',
        episodeCount: s.episode_count,
        airDate: s.air_date || '',
        image: posterUrl(s.poster_path),
        tmdbRating: s.vote_average ?? 0,
      }));

    return {
      ...mapShow(d),
      backdropImage: backdropUrl(d.backdrop_path),
      totalSeasons: seasons.length,
      seasons,
    };
  } catch {
    return null;
  }
}

export async function fetchSeasonEpisodes(
  showId: number | string,
  seasonNumber: number | string
): Promise<TVEpisode[]> {
  try {
    const res = await fetch(
      `${TMDB_BASE}/tv/${showId}/season/${seasonNumber}?api_key=${apiKey()}`
    );
    if (!res.ok) return [];
    const d = await res.json();
    return ((d.episodes ?? []) as TMDBEpisodeRaw[]).map((e): TVEpisode => ({
      id: e.id,
      showId: Number(showId),
      seasonNumber: e.season_number,
      episodeNumber: e.episode_number,
      name: e.name || `Episode ${e.episode_number}`,
      overview: e.overview || '',
      airDate: e.air_date || '',
      runtime: e.runtime ?? null,
      image: stillUrl(e.still_path),
      tmdbRating: e.vote_average ?? 0,
    }));
  } catch {
    return [];
  }
}

export async function fetchShowById(showId: string | number): Promise<TVShow | null> {
  try {
    const res = await fetch(`${TMDB_BASE}/tv/${showId}?api_key=${apiKey()}`);
    if (!res.ok) return null;
    return mapShow(await res.json());
  } catch {
    return null;
  }
}

export async function fetchTVRatingDetails(
  itemId: string,
  itemType: string
): Promise<TVRatingDetails | null> {
  try {
    const parts = itemId.split('-');
    const showId = parts[0];
    const show = await fetchShowById(showId);
    if (!show) return null;

    if (itemType === 'tv-show') {
      return { title: show.title, image: show.image, year: show.year, kind: 'show' };
    }

    if (itemType === 'tv-season') {
      const sn = parts[1];
      return {
        title: show.title,
        subtitle: `Season ${sn}`,
        image: show.image,
        kind: 'season',
      };
    }

    if (itemType === 'tv-episode') {
      const [, sn, en] = parts;
      let episodeTitle = `Episode ${en}`;
      try {
        const epRes = await fetch(
          `${TMDB_BASE}/tv/${showId}/season/${sn}/episode/${en}?api_key=${apiKey()}`
        );
        if (epRes.ok) {
          const ep = await epRes.json();
          episodeTitle = ep.name || episodeTitle;
        }
      } catch {
        // use fallback title
      }
      return {
        title: show.title,
        subtitle: `S${String(sn).padStart(2, '0')}E${String(en).padStart(2, '0')} \u2022 ${episodeTitle}`,
        image: show.image,
        kind: 'episode',
      };
    }

    return null;
  } catch {
    return null;
  }
}

export function getUniqueGenres(shows: TVShow[]): string[] {
  const genres = new Set<string>();
  shows.forEach((s) => s.genres.forEach((g) => genres.add(g)));
  return Array.from(genres).sort();
}
