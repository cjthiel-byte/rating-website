const API_KEY = process.env.NEXT_PUBLIC_TMDB_API_KEY;
const BASE_URL = 'https://api.themoviedb.org/3';

interface TMDBMovieRaw {
  id: number;
  title?: string;
  release_date?: string;
  genre_ids?: number[];
  genres?: { name: string }[];
  vote_average?: number;
  vote_count?: number;
  poster_path?: string;
  overview?: string;
}

// TMDB Genre mapping
export const GENRE_MAP: { [key: number]: string } = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
};

export interface Movie {
  id: number;
  title: string;
  year: number;
  genres: string[];
  rating: number;
  tmdbRating?: number;
  reviews: number;
  director?: string;
  duration?: string;
  image: string;
  poster_path?: string;
  overview?: string;
}

// Helper function to convert genre IDs to names
function mapGenres(genreIds: number[]): string[] {
  if (!genreIds || genreIds.length === 0) return ['Unknown'];
  return genreIds.map(id => GENRE_MAP[id] || 'Unknown').filter(g => g !== 'Unknown');
}

// Convert TMDB rating (0-10) to user's preferred scale
export function convertTMDBRating(
  tmdbRating: number,
  userScale: string = '5',
  userPrecision: string = 'whole'
): number {
  const scale = parseInt(userScale);

  // TMDB ratings are 0-10, convert to user's scale
  // Always preserve decimal precision from TMDB
  let converted = (tmdbRating / 10) * scale;

  // Always round to 1 decimal place to preserve precision
  converted = Math.round(converted * 10) / 10;

  // Only apply whole number rounding if user preference is whole
  if (userPrecision === 'whole') {
    return Math.round(converted);
  }

  return converted;
}

export async function fetchPopularMovies(
  page: number = 1,
  userScale: string = '5',
  userPrecision: string = 'whole'
): Promise<Movie[]> {
  try {
    const response = await fetch(
      `${BASE_URL}/movie/popular?api_key=${API_KEY}&language=en-US&page=${page}`
    );

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const data = await response.json();

    if (!data.results || !Array.isArray(data.results)) {
      console.error('Invalid API response:', data);
      return [];
    }

    return data.results.map((movie: TMDBMovieRaw) => ({
      id: movie.id,
      title: movie.title || 'Unknown Title',
      year: movie.release_date ? new Date(movie.release_date).getFullYear() : 2024,
      genres: mapGenres(movie.genre_ids ?? []),
      rating: movie.vote_average
        ? convertTMDBRating(movie.vote_average, userScale, userPrecision)
        : 0,
      reviews: movie.vote_count || 0,
      image: movie.poster_path
        ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
        : '🎬',
      overview: movie.overview || '',
    }));
  } catch (error) {
    console.error('Error fetching popular movies:', error);
    return [];
  }
}

export async function searchMovies(
  query: string,
  page: number = 1,
  userScale: string = '5',
  userPrecision: string = 'whole'
): Promise<Movie[]> {
  try {
    const response = await fetch(
      `${BASE_URL}/search/movie?api_key=${API_KEY}&language=en-US&query=${encodeURIComponent(query)}&page=${page}`
    );

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    const data = await response.json();

    if (!data.results || !Array.isArray(data.results)) {
      console.error('Invalid API response:', data);
      return [];
    }

    return data.results.map((movie: TMDBMovieRaw) => ({
      id: movie.id,
      title: movie.title || 'Unknown Title',
      year: movie.release_date ? new Date(movie.release_date).getFullYear() : 2024,
      genres: mapGenres(movie.genre_ids ?? []),
      rating: movie.vote_average
        ? convertTMDBRating(movie.vote_average, userScale, userPrecision)
        : 0,
      reviews: movie.vote_count || 0,
      image: movie.poster_path
        ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
        : '🎬',
      overview: movie.overview || '',
    }));
  } catch (error) {
    console.error('Error searching movies:', error);
    return [];
  }
}

// Helper to get all unique genres from current movies
export function getUniqueGenres(movies: Movie[]): string[] {
  const allGenres = movies.flatMap(movie => movie.genres);
  return ['All', ...Array.from(new Set(allGenres)).sort()];
}

export async function fetchMovieById(
  movieId: string,
  userScale: string = '5',
  userPrecision: string = 'whole'
): Promise<Movie | null> {
  try {
    const response = await fetch(
      `${BASE_URL}/movie/${movieId}?api_key=${API_KEY}&language=en-US`
    );

    if (!response.ok) {
      return null;
    }

    const movie = await response.json();

    return {
      id: movie.id,
      title: movie.title || 'Unknown Title',
      year: movie.release_date ? new Date(movie.release_date).getFullYear() : 2024,
      genres: movie.genres ? movie.genres.map((g: { id: number; name: string }) => g.name) : ['Unknown'],
      rating: movie.vote_average
        ? convertTMDBRating(movie.vote_average, userScale, userPrecision)
        : 0,
      reviews: movie.vote_count || 0,
      image: movie.poster_path
        ? `https://image.tmdb.org/t/p/w500${movie.poster_path}`
        : '🎬',
      overview: movie.overview || '',
    };
  } catch (error) {
    console.error('Error fetching movie by ID:', error);
    return null;
  }
}