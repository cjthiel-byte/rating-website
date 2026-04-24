"use client"

import React, { Suspense, useState, useEffect } from 'react';
import Navbar from '../../components/Navbar';
import ItemCard from '../../components/ItemCard';
import RatingModal from '../../components/RatingModal';
import SearchFilter from '../../components/SearchAndFilter';
import { fetchPopularGames, searchGames, getUniqueGenres, VideoGame } from '../../lib/videogamesApi';
import { useSearchParams } from 'next/navigation';
import ThemeWrapper from '../../components/ThemeWrapper';
import { useSession } from 'next-auth/react';

function VideoGamesPageInner() {
  const { data: session } = useSession();
  const searchParams = useSearchParams();
  const urlSearch = searchParams.get('search') || '';

  const [searchQuery, setSearchQuery] = useState(urlSearch);
  const [selectedGame, setSelectedGame] = useState<number | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [games, setGames] = useState<VideoGame[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [userRatings, setUserRatings] = useState<Map<string, { rating: number; scale: string }>>(new Map());

  const userScale = session?.user?.ratingScale || '5';
  const userPrecision = session?.user?.ratingPrecision || 'whole';

  const genres = getUniqueGenres(games);

  const fetchUserRatings = async () => {
    if (!session?.user) return;
    try {
      const res = await fetch('/api/ratings/user?itemType=video-game');
      if (!res.ok) return;
      const data = await res.json();
      const map = new Map<string, { rating: number; scale: string }>();
      for (const r of data) map.set(r.itemId, { rating: r.rating, scale: r.ratingScale || '5' });
      setUserRatings(map);
    } catch { /* silent */ }
  };

  useEffect(() => {
    loadInitialGames();
  }, [userScale, userPrecision]);

  useEffect(() => {
    fetchUserRatings();
  }, [session]);

  useEffect(() => {
    if (searchQuery.trim()) {
      const searchTimer = setTimeout(async () => {
        setLoading(true);
        try {
          const data = await searchGames(searchQuery, 1, userScale, userPrecision);
          setGames(data);
          setPage(1);
          setHasMore(data.length > 0);
        } catch (error) {
          console.error('Error searching games:', error);
        } finally {
          setLoading(false);
        }
      }, 500);

      return () => clearTimeout(searchTimer);
    } else {
      loadInitialGames();
    }
  }, [searchQuery, userScale, userPrecision]);

  const loadInitialGames = async () => {
    setLoading(true);
    try {
      const data = urlSearch
        ? await searchGames(urlSearch, 1, userScale, userPrecision)
        : await fetchPopularGames(1, userScale, userPrecision);
      setGames(data);
      setPage(1);
      setHasMore(data.length > 0);
    } catch (error) {
      console.error('Error fetching games:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadMore = async () => {
    setLoading(true);
    try {
      const nextPage = page + 1;
      const newGames = searchQuery.trim()
        ? await searchGames(searchQuery, nextPage, userScale, userPrecision)
        : await fetchPopularGames(nextPage, userScale, userPrecision);

      if (newGames.length > 0) {
        setGames([...games, ...newGames]);
        setPage(nextPage);
      } else {
        setHasMore(false);
      }
    } catch (error) {
      console.error('Error loading more games:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredGames = games.filter(game =>
    selectedGenre === 'All' || game.genres.includes(selectedGenre)
  );

  const selectedGameData = games.find(g => g.id === selectedGame);

  return (
    <ThemeWrapper theme="video-games">
      <Navbar activePage="video-games" />

      <div className="max-w-7xl mx-auto px-6 pt-12 pb-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-5xl font-bold text-white mb-2">Video Games</h1>
            <p className="text-white/70 text-lg">
              {searchQuery ? `Search results for "${searchQuery}"` : 'Discover and rate your favorite games'}
            </p>
            <p className="text-white/50 text-sm mt-1">
              Ratings shown in {userScale}-star scale ({userPrecision === 'decimal' ? 'with decimals' : 'whole numbers'})
            </p>
          </div>
          <div className="flex items-center space-x-4">
            <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl px-4 py-2">
              <span className="text-white font-semibold">{filteredGames.length} Games</span>
            </div>
          </div>
        </div>

        <SearchFilter
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search games..."
          filterOpen={filterOpen}
          onFilterToggle={() => setFilterOpen(!filterOpen)}
          filters={genres}
          selectedFilter={selectedGenre}
          onFilterSelect={setSelectedGenre}
          filterLabel="Filter by Genre"
        />

        {loading && games.length === 0 && (
          <div className="text-center py-16">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-cyan-400"></div>
            <p className="text-white/60 text-lg mt-4">Loading games...</p>
          </div>
        )}

        {games.length > 0 && (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredGames.map((game) => {
                const ur = userRatings.get(String(game.id));
                return (
                  <ItemCard
                    key={game.id}
                    id={game.id}
                    title={game.title}
                    year={game.year || undefined}
                    category={game.genres[0] || 'Game'}
                    rating={game.rating}
                    reviews={game.reviews}
                    image={typeof game.image === 'string' && game.image.startsWith('http')
                      ? game.image
                      : '🎮'}
                    onClick={setSelectedGame}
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
                  className="px-8 py-4 bg-violet-600 hover:bg-violet-500 text-white font-semibold rounded-xl hover:shadow-lg hover:shadow-violet-500/50 transition"
                >
                  Load More Games
                </button>
              </div>
            )}

            {loading && games.length > 0 && (
              <div className="text-center mt-12">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-cyan-400"></div>
              </div>
            )}
          </>
        )}

        {!loading && filteredGames.length === 0 && games.length > 0 && (
          <div className="text-center py-16">
            <p className="text-white/60 text-lg">No games found matching your criteria.</p>
          </div>
        )}

        {!loading && games.length === 0 && (
          <div className="text-center py-16">
            <p className="text-white/60 text-lg">No games found. Try a different search.</p>
          </div>
        )}
      </div>

      <RatingModal
        isOpen={selectedGame !== null}
        onClose={() => setSelectedGame(null)}
        itemType="video-game"
        item={
          selectedGameData
            ? {
              id: selectedGameData.id,
              title: selectedGameData.title,
              year: selectedGameData.year || undefined,
              rating: selectedGameData.rating || 0,
              reviews: selectedGameData.reviews || 0,
              image: selectedGameData.image || '🎮',
              clipUrl: selectedGameData.clipUrl,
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

export default function VideoGamesPage() {
  return (
    <Suspense fallback={null}>
      <VideoGamesPageInner />
    </Suspense>
  );
}
