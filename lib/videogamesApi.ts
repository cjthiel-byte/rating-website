const API_KEY = process.env.NEXT_PUBLIC_RAWG_API_KEY;
const BASE_URL = 'https://api.rawg.io/api';

interface RAWGGameRaw {
  id: number;
  name?: string;
  released?: string;
  genres?: { name: string }[];
  rating?: number;
  ratings_count?: number;
  platforms?: { platform: { name: string } }[];
  background_image?: string;
  description_raw?: string;
  clip?: { clips?: { '320'?: { url?: string } }; clip?: string };
}

export interface VideoGame {
  id: number;
  title: string;
  year: number;
  genres: string[];
  rating: number;
  rawgRating?: number;
  reviews: number;
  platforms?: string[];
  image: string;
  overview?: string;
  clipUrl?: string;
}

// Convert RAWG rating (0-5) to user's preferred scale
export function convertRAWGRating(
  rawgRating: number,
  userScale: string = '5',
  userPrecision: string = 'whole'
): number {
  const scale = parseInt(userScale);

  // RAWG ratings are 0-5, convert to user's scale
  let converted = (rawgRating / 5) * scale;

  // Round to 1 decimal place
  converted = Math.round(converted * 10) / 10;

  if (userPrecision === 'whole') {
    return Math.round(converted);
  }

  return converted;
}

export async function fetchPopularGames(
  page: number = 1,
  userScale: string = '5',
  userPrecision: string = 'whole'
): Promise<VideoGame[]> {
  try {
    const response = await fetch(
      `${BASE_URL}/games?key=${API_KEY}&ordering=-rating&page=${page}&page_size=20`
    );

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const data = await response.json();

    if (!data.results || !Array.isArray(data.results)) {
      console.error('Invalid API response:', data);
      return [];
    }

    return (data.results as RAWGGameRaw[]).map((game) => ({
      id: game.id,
      title: game.name || 'Unknown Title',
      year: game.released ? new Date(game.released).getFullYear() : 0,
      genres: game.genres?.map((g) => g.name) ?? ['Unknown'],
      rating: game.rating
        ? convertRAWGRating(game.rating, userScale, userPrecision)
        : 0,
      rawgRating: game.rating,
      reviews: game.ratings_count || 0,
      platforms: game.platforms?.map((p) => p.platform.name) ?? [],
      image: game.background_image || '🎮',
      overview: game.description_raw || '',
      clipUrl: game.clip?.clips?.['320']?.url || game.clip?.clip || undefined,
    }));
  } catch (error) {
    console.error('Error fetching popular games:', error);
    return [];
  }
}

export async function searchGames(
  query: string,
  page: number = 1,
  userScale: string = '5',
  userPrecision: string = 'whole'
): Promise<VideoGame[]> {
  try {
    const response = await fetch(
      `${BASE_URL}/games?key=${API_KEY}&search=${encodeURIComponent(query)}&page=${page}&page_size=20`
    );

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const data = await response.json();

    if (!data.results || !Array.isArray(data.results)) {
      console.error('Invalid API response:', data);
      return [];
    }

    return (data.results as RAWGGameRaw[]).map((game) => ({
      id: game.id,
      title: game.name || 'Unknown Title',
      year: game.released ? new Date(game.released).getFullYear() : 0,
      genres: game.genres?.map((g) => g.name) ?? ['Unknown'],
      rating: game.rating
        ? convertRAWGRating(game.rating, userScale, userPrecision)
        : 0,
      rawgRating: game.rating,
      reviews: game.ratings_count || 0,
      platforms: game.platforms?.map((p) => p.platform.name) ?? [],
      image: game.background_image || '🎮',
      overview: game.description_raw || '',
      clipUrl: game.clip?.clips?.['320']?.url || game.clip?.clip || undefined,
    }));
  } catch (error) {
    console.error('Error searching games:', error);
    return [];
  }
}

export async function fetchGameById(id: string | number): Promise<VideoGame | null> {
  try {
    const response = await fetch(`${BASE_URL}/games/${id}?key=${API_KEY}`);
    if (!response.ok) return null;
    const game: RAWGGameRaw = await response.json();
    return {
      id: game.id,
      title: game.name || 'Unknown Title',
      year: game.released ? new Date(game.released).getFullYear() : 0,
      genres: game.genres?.map((g) => g.name) ?? ['Unknown'],
      rating: game.rating ?? 0,
      rawgRating: game.rating,
      reviews: game.ratings_count || 0,
      platforms: game.platforms?.map((p) => p.platform.name) ?? [],
      image: game.background_image || '🎮',
      overview: game.description_raw || '',
      clipUrl: game.clip?.clips?.['320']?.url || game.clip?.clip || undefined,
    };
  } catch {
    return null;
  }
}

export function getUniqueGenres(games: VideoGame[]): string[] {
  const allGenres = games.flatMap(game => game.genres);
  return ['All', ...Array.from(new Set(allGenres)).sort()];
}
