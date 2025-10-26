"use client"

import React, { useState, useEffect } from 'react';
import { TrendingUp } from 'lucide-react';
import Navbar from '../../components/Navbar';
import ItemCard from '../../components/ItemCard';
import RatingModal from '../../components/RatingModal';
import SearchFilter from '../../components/SearchAndFilter';
import ThemeWrapper from "../../components/ThemeWrapper";
import { fetchPopularMovies, searchMovies, Movie } from '../../lib/moviesApi';

export default function BooksPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMovie, setSelectedMovie] = useState<number | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);

  const genres = ['All', 'Action', 'Drama', 'Sci-Fi', 'Thriller', 'Mystery', 'Comedy', 'Horror'];

  // Fetch movies on component mount
  useEffect(() => {
    async function loadMovies() {
      setLoading(true);
      try {
        const data = await fetchPopularMovies();
        setMovies(data);
      } catch (error) {
        console.error('Error fetching movies:', error);
      } finally {
        setLoading(false);
      }
    }
    loadMovies();
  }, []);

  // Search movies when query changes
  useEffect(() => {
    if (searchQuery.trim()) {
      const searchTimer = setTimeout(async () => {
        setLoading(true);
        try {
          const data = await searchMovies(searchQuery);
          setMovies(data);
        } catch (error) {
          console.error('Error searching movies:', error);
        } finally {
          setLoading(false);
        }
      }, 500); // Debounce search

      return () => clearTimeout(searchTimer);
    } else {
      // Reload popular movies if search is cleared
      async function loadMovies() {
        setLoading(true);
        try {
          const data = await fetchPopularMovies();
          setMovies(data);
        } catch (error) {
          console.error('Error fetching movies:', error);
        } finally {
          setLoading(false);
        }
      }
      loadMovies();
    }
  }, [searchQuery]);

  const filteredMovies = movies.filter(movie => 
    selectedGenre === 'All' || movie.genre === selectedGenre
  );

  return (
    <ThemeWrapper theme="books">
      <Navbar activePage="books" />

      <div className="max-w-7xl mx-auto px-6 pt-12 pb-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-5xl font-bold text-white mb-2">Movies</h1>
            <p className="text-white/70 text-lg">Discover and rate the latest films</p>
          </div>
          <div className="flex items-center space-x-4">
            <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl px-4 py-2">
              <div className="flex items-center space-x-2">
                <TrendingUp className="w-5 h-5 text-[var(--accent-from)]-400" />
                <span className="text-white font-semibold">{movies.length} Movies</span>
              </div>
            </div>
          </div>
        </div>

        {/* Search and Filter */}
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

        {/* Loading State */}
        {loading && (
          <div className="text-center py-16">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[var(--accent-from)]-500"></div>
            <p className="text-white/60 text-lg mt-4">Loading movies...</p>
          </div>
        )}

        {/* Movies Grid */}
        {!loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredMovies.map((movie) => (
              <ItemCard
                key={movie.id}
                id={movie.id}
                title={movie.title}
                year={movie.year}
                category={movie.genre}
                rating={movie.rating}
                reviews={movie.reviews}
                subtitle={movie.director}
                duration={movie.duration}
                image={typeof movie.image === 'string' && movie.image.startsWith('http') 
                  ? movie.image 
                  : '🎬'}
                onClick={setSelectedMovie}
              />
            ))}
          </div>
        )}

        {/* No Results */}
        {!loading && filteredMovies.length === 0 && (
          <div className="text-center py-16">
            <p className="text-white/60 text-lg">No movies found matching your criteria.</p>
          </div>
        )}
      </div>

      {/* Rating Modal */}
      <RatingModal
        isOpen={selectedMovie !== null}
        onClose={() => setSelectedMovie(null)}
        item={
          selectedMovie
            ? {
                id: selectedMovie,
                title: movies.find((m) => m.id === selectedMovie)?.title || '',
                subtitle: movies.find((m) => m.id === selectedMovie)?.director,
                year: movies.find((m) => m.id === selectedMovie)?.year,
                rating: movies.find((m) => m.id === selectedMovie)?.rating || 0,
                reviews: movies.find((m) => m.id === selectedMovie)?.reviews || 0,
                image: movies.find((m) => m.id === selectedMovie)?.image || '🎬',
              }
            : null
        }
        onSubmit={(rating) => {
          alert(`You rated this movie ${rating} stars!`);
        }}
      />
    </ThemeWrapper>
  );
}