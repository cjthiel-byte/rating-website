"use client"

import React, { Suspense, useState, useEffect } from 'react';
import { TrendingUp } from 'lucide-react';
import Navbar from '../../components/Navbar';
import ItemCard from '../../components/ItemCard';
import RatingModal from '../../components/RatingModal';
import SearchFilter from '../../components/SearchAndFilter';
import { fetchPopularMovies, searchMovies, getUniqueGenres, Movie } from '../../lib/moviesApi';
import { useSearchParams } from 'next/navigation';
import ThemeWrapper from '../../components/ThemeWrapper';
import { useSession } from 'next-auth/react';

function MoviesPageInner() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const urlSearch = searchParams.get('search') || '';

  const [searchQuery, setSearchQuery] = useState(urlSearch);
  const [selectedMovie, setSelectedMovie] = useState<number | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [userRatings, setUserRatings] = useState<Map<string, { rating: number; scale: string }>>(new Map());

  // Get user's rating preferences
  const userScale = session?.user?.ratingScale || '5';
  const userPrecision = session?.user?.ratingPrecision || 'whole';

  const genres = getUniqueGenres(movies);

  // Fetch user's existing ratings for movies
  const fetchUserRatings = async () => {
    if (!session?.user) return;
    try {
      const res = await fetch('/api/ratings/user?itemType=movie');
      if (!res.ok) return;
      const data = await res.json();
      const map = new Map<string, { rating: number; scale: string }>();
      for (const r of data) map.set(r.itemId, { rating: r.rating, scale: r.ratingScale || '5' });
      setUserRatings(map);
    } catch { /* silent */ }
  };

  // Initial load or when URL search param changes
  useEffect(() => {
    loadInitialMovies();
  }, [userScale, userPrecision]); // Reload when preferences change

  useEffect(() => {
    fetchUserRatings();
  }, [session]);

  // Search when query changes
  useEffect(() => {
    if (searchQuery.trim()) {
      const searchTimer = setTimeout(async () => {
        setLoading(true);
        try {
          const data = await searchMovies(searchQuery, 1, userScale, userPrecision);
          setMovies(data);
          setPage(1);
          setHasMore(data.length > 0);
        } catch (error) {
          console.error('Error searching movies:', error);
        } finally {
          setLoading(false);
        }
      }, 500);

      return () => clearTimeout(searchTimer);
    } else {
      loadInitialMovies();
    }
  }, [searchQuery, userScale, userPrecision]);

  const loadInitialMovies = async () => {
    setLoading(true);
    try {
      const data = urlSearch
        ? await searchMovies(urlSearch, 1, userScale, userPrecision)
        : await fetchPopularMovies(1, userScale, userPrecision);
      setMovies(data);
      setPage(1);
      setHasMore(data.length > 0);
    } catch (error) {
      console.error('Error fetching movies:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadMore = async () => {
    setLoading(true);
    try {
      const nextPage = page + 1;
      const newMovies = searchQuery.trim()
        ? await searchMovies(searchQuery, nextPage, userScale, userPrecision)
        : await fetchPopularMovies(nextPage, userScale, userPrecision);

      if (newMovies.length > 0) {
        setMovies([...movies, ...newMovies]);
        setPage(nextPage);
      } else {
        setHasMore(false);
      }
    } catch (error) {
      console.error('Error loading more movies:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredMovies = movies.filter(movie =>
    selectedGenre === 'All' || movie.genres.includes(selectedGenre)
  );

  // Format rating for display
  const formatRating = (rating: number): string => {
    return userPrecision === 'decimal' ? rating.toFixed(1) : Math.round(rating).toString();
  };

  return (
    <ThemeWrapper theme="movies">
      <Navbar activePage="movies" />

      <div className="max-w-7xl mx-auto px-6 pt-12 pb-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-5xl font-bold text-white mb-2">Movies</h1>
            <p className="text-white/70 text-lg">
              {searchQuery ? `Search results for "${searchQuery}"` : 'Discover and rate the latest films'}
            </p>
            <p className="text-white/50 text-sm mt-1">
              Ratings shown in {userScale}-star scale ({userPrecision === 'decimal' ? 'with decimals' : 'whole numbers'})
            </p>
          </div>
          <div className="flex items-center space-x-4">
            <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl px-4 py-2">
              <div className="flex items-center space-x-2">
                <span className="text-white font-semibold">{filteredMovies.length} Movies</span>
              </div>
            </div>
          </div>
        </div>

        <SearchFilter
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search movies..."
          filterOpen={filterOpen}
          onFilterToggle={() => setFilterOpen(!filterOpen)}
          filters={genres}
          selectedFilter={selectedGenre}
          onFilterSelect={setSelectedGenre}
          filterLabel="Filter by Genre"
        />

        {loading && movies.length === 0 && (
          <div className="text-center py-16">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purples-500"></div>
            <p className="text-white/60 text-lg mt-4">Loading movies...</p>
          </div>
        )}

        {movies.length > 0 && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredMovies.map((movie) => {
                const ur = userRatings.get(String(movie.id));
                return (
                  <ItemCard
                    key={movie.id}
                    id={movie.id}
                    title={movie.title}
                    year={movie.year}
                    category={movie.genres[0] || 'Movie'}
                    rating={movie.rating}
                    reviews={movie.reviews}
                    subtitle={movie.director}
                    duration={movie.duration}
                    image={typeof movie.image === 'string' && movie.image.startsWith('http')
                      ? movie.image
                      : '🎬'}
                    onClick={setSelectedMovie}
                    maxRating={parseInt(userScale)}
                    userRating={ur?.rating}
                    userRatingScale={ur?.scale}
                  />
                );
              })}
            </div>

            {hasMore && !loading && (
              <div className="text-center mt-12">
                <button
                  onClick={loadMore}
                  className="px-8 py-4 bg-gradient-to-r from-[var(--accent-from)]-500 to-[var(--accent-to)]-500 border border-white-50 text-white font-semibold rounded-xl hover:shadow-lg hover:shadow-[var(--accent-shadow)]-500/50 transition"
                >
                  Load More Movies
                </button>
              </div>
            )}

            {loading && movies.length > 0 && (
              <div className="text-center mt-12">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-green-500"></div>
              </div>
            )}
          </>
        )}

        {!loading && filteredMovies.length === 0 && movies.length > 0 && (
          <div className="text-center py-16">
            <p className="text-white/60 text-lg">No movies found matching your criteria.</p>
          </div>
        )}

        {!loading && movies.length === 0 && (
          <div className="text-center py-16">
            <p className="text-white/60 text-lg">No movies found. Try a different search.</p>
          </div>
        )}
      </div>

      <RatingModal
        isOpen={selectedMovie !== null}
        onClose={() => setSelectedMovie(null)}
        itemType="movie"
        item={
          selectedMovie
            ? {
              id: selectedMovie,
              title: movies.find((m) => m.id === selectedMovie)?.title || '',
              subtitle: movies.find((m) => m.id === selectedMovie)?.director,
              year: movies.find((m) => m.id === selectedMovie)?.year,
              rating: movies.find((m) => m.id === selectedMovie)?.rating || 0,
              tmdbRating: movies.find((m) => m.id === selectedMovie)?.tmdbRating || 0, // Add this line
              reviews: movies.find((m) => m.id === selectedMovie)?.reviews || 0,
              image: movies.find((m) => m.id === selectedMovie)?.image || '🎬',
            }
            : null
        }
        onSubmit={() => {
          fetchUserRatings();
        }}
      />
    </ThemeWrapper>
  );
}

export default function MoviesPage() {
  return (
    <Suspense fallback={null}>
      <MoviesPageInner />
    </Suspense>
  );
}