const API_KEY = process.env.NEXT_PUBLIC_TMDB_API_KEY;
const BASE_URL = 'https://api.themoviedb.org/3';

export interface Movie {
  id: number;
  title: string;
  year: number;
  genre: string;
  rating: number;
  reviews: number;
  director?: string;
  duration?: string;
  image: string;
  poster_path?: string;
  overview?: string;
}

export async function fetchPopularMovies(): Promise<Movie[]> {
  try {
    const response = await fetch(
      `${BASE_URL}/movie/popular?api_key=${API_KEY}&language=en-US&page=1`
    );
    
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    
    const data = await response.json();
    
    // Check if results exist
    if (!data.results || !Array.isArray(data.results)) {
      console.error('Invalid API response:', data);
      return [];
    }
    
    return data.results.map((movie: any) => ({
      id: movie.id,
      title: movie.title || 'Unknown Title',
      year: movie.release_date ? new Date(movie.release_date).getFullYear() : 2024,
      genre: movie.genre,
      rating: movie.vote_average ? movie.vote_average / 2 : 0,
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

export async function searchMovies(query: string): Promise<Movie[]> {
  try {
    const response = await fetch(
      `${BASE_URL}/search/movie?api_key=${API_KEY}&language=en-US&query=${encodeURIComponent(query)}&page=1`
    );
    
    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }
    
    const data = await response.json();
    
    if (!data.results || !Array.isArray(data.results)) {
      console.error('Invalid API response:', data);
      return [];
    }
    
    return data.results.map((movie: any) => ({
      id: movie.id,
      title: movie.title || 'Unknown Title',
      year: movie.release_date ? new Date(movie.release_date).getFullYear() : 2024,
      genre: movie.genre,
      rating: movie.vote_average ? movie.vote_average / 2 : 0,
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