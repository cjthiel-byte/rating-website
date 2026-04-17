"use client"

import React, { useState, useEffect, useCallback } from 'react';
import { Star } from 'lucide-react';
import { useSession } from 'next-auth/react';
import { useRouter, useSearchParams } from 'next/navigation';
import Navbar from '../../components/Navbar';
import ItemCard from '../../components/ItemCard';
import SearchAndFilter from '../../components/SearchAndFilter';
import { fetchPopularShows, searchShows, getUniqueGenres, TVShow } from '../../lib/tvApi';

export default function TVShowsPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [shows, setShows] = useState<TVShow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [genres, setGenres] = useState<string[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  // tv-show ratings: showId -> { rating, scale }
  const [showRatings, setShowRatings] = useState<Map<string, { rating: number; scale: string }>>(new Map());
  // tv-season avg per show: showId -> { avg, count }
  const [seasonAvgs, setSeasonAvgs] = useState<Map<string, { avg: number; count: number }>>(new Map());

  const userScale = session?.user?.ratingScale || '5';
  const userPrecision = session?.user?.ratingPrecision || 'whole';

  const convertRating = (rating: number, scale: string): number => {
    const origScale = parseInt(scale || '5');
    const newScale = parseInt(userScale);
    if (origScale === newScale) return rating;
    const converted = (rating / origScale) * newScale;
    return userPrecision === 'whole' ? Math.round(converted) : Math.round(converted * 10) / 10;
  };

  const fetchUserRatings = useCallback(async () => {
    if (!session?.user) return;
    try {
      const [showRes, seasonRes] = await Promise.all([
        fetch('/api/ratings/user?itemType=tv-show'),
        fetch('/api/ratings/user?itemType=tv-season'),
      ]);

      if (showRes.ok) {
        const data = await showRes.json();
        const map = new Map<string, { rating: number; scale: string }>();
        data.forEach((r: any) =>
          map.set(String(r.itemId), { rating: r.rating, scale: r.ratingScale || '5' })
        );
        setShowRatings(map);
      }

      if (seasonRes.ok) {
        const data = await seasonRes.json();
        // Group season ratings by showId and compute avg
        const byShow = new Map<string, { rating: number; scale: string }[]>();
        data.forEach((r: any) => {
          const showId = String(r.itemId).split('-')[0];
          if (!byShow.has(showId)) byShow.set(showId, []);
          byShow.get(showId)!.push({ rating: r.rating, scale: r.ratingScale || '5' });
        });

        const avgMap = new Map<string, { avg: number; count: number }>();
        byShow.forEach((ratings, showId) => {
          const converted = ratings.map((r) => convertRating(r.rating, r.scale));
          const sum = converted.reduce((a, b) => a + b, 0);
          avgMap.set(showId, { avg: sum / converted.length, count: converted.length });
        });
        setSeasonAvgs(avgMap);
      }
    } catch {
      // ignore
    }
  }, [session, userScale]);

  useEffect(() => {
    fetchUserRatings();
  }, [fetchUserRatings]);

  useEffect(() => {
    const initialQuery = searchParams.get('search') || '';
    if (initialQuery) {
      setSearchQuery(initialQuery);
      handleSearch(initialQuery);
    } else {
      loadPopular(1);
    }
  }, []);

  const loadPopular = async (p: number) => {
    if (p === 1) setLoading(true);
    else setLoadingMore(true);
    try {
      const results = await fetchPopularShows(p);
      if (p === 1) {
        setShows(results);
        setGenres(getUniqueGenres(results));
      } else {
        setShows((prev) => {
          const merged = [...prev, ...results];
          setGenres(getUniqueGenres(merged));
          return merged;
        });
      }
      setHasMore(results.length > 0);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const handleSearch = async (query: string) => {
    setLoading(true);
    setPage(1);
    setSelectedGenre('All');
    try {
      const results = query.trim() ? await searchShows(query) : await fetchPopularShows(1);
      setShows(results);
      setGenres(getUniqueGenres(results));
      setHasMore(!query.trim() && results.length > 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      handleSearch(searchQuery);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadMore = async () => {
    const nextPage = page + 1;
    setPage(nextPage);
    await loadPopular(nextPage);
  };

  const filteredShows = selectedGenre === 'All'
    ? shows
    : shows.filter((s) => s.genres.includes(selectedGenre));

  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-900 via-purple-900 to-indigo-900">
      <Navbar activePage="tv-shows" />

      <div className="max-w-7xl mx-auto px-6 pt-10 pb-16">
        <div className="mb-8">
          <h1 className="text-5xl font-bold text-white mb-2">TV Shows</h1>
          <p className="text-white/60">Discover and rate your favorite series</p>
        </div>

        <SearchAndFilter
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search TV shows..."
          filterOpen={filterOpen}
          onFilterToggle={() => setFilterOpen((o) => !o)}
          filters={['All', ...genres]}
          selectedFilter={selectedGenre}
          onFilterSelect={(g) => { setSelectedGenre(g); setFilterOpen(false); }}
          filterLabel="Filter by Genre"
        />

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-violet-400" />
          </div>
        ) : filteredShows.length === 0 ? (
          <div className="text-center py-24 text-white/50 text-lg">
            No shows found. Try a different search.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
              {filteredShows.map((show) => {
                const ur = showRatings.get(String(show.id));
                const sa = seasonAvgs.get(String(show.id));
                const urConverted = ur ? convertRating(ur.rating, ur.scale) : undefined;

                const bottomContent = (ur || sa) ? (
                  <div className={`grid gap-3 ${ur && sa ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    {ur && (
                      <div>
                        <p className="text-white/40 text-[10px] mb-0.5">My Rating</p>
                        <div className="flex items-center gap-1">
                          <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                          <span className="text-white font-semibold text-sm">
                            {urConverted! % 1 === 0 ? urConverted!.toFixed(0) : urConverted!.toFixed(1)}
                          </span>
                          <span className="text-white/40 text-xs">/ {userScale}</span>
                        </div>
                      </div>
                    )}
                    {sa && (
                      <div>
                        <p className="text-white/40 text-[10px] mb-0.5">Avg Season</p>
                        <div className="flex items-center gap-1">
                          <Star className="w-3 h-3 text-violet-400 fill-violet-400" />
                          <span className="text-violet-200 font-semibold text-sm">
                            {sa.avg % 1 === 0 ? sa.avg.toFixed(0) : sa.avg.toFixed(1)}
                          </span>
                          <span className="text-violet-400/60 text-xs">/ {userScale}</span>
                        </div>
                      </div>
                    )}
                  </div>
                ) : undefined;

                return (
                  <ItemCard
                    key={show.id}
                    id={show.id}
                    title={show.title}
                    year={show.year}
                    category={show.genres[0] || 'TV'}
                    rating={show.rating}
                    reviews={show.reviews}
                    subtitle={show.network}
                    image={show.image}
                    maxRating={parseInt(userScale)}
                    precision={userPrecision}
                    userRating={urConverted}
                    userRatingScale={ur?.scale}
                    showUserBadge={false}
                    bottomContent={bottomContent}
                    onClick={(id) => router.push(`/tv/${id}`)}
                  />
                );
              })}
            </div>

            {hasMore && !searchQuery && (
              <div className="text-center mt-10">
                <button
                  onClick={loadMore}
                  disabled={loadingMore}
                  className="px-8 py-3 bg-violet-600 hover:bg-violet-500 text-white font-semibold rounded-xl transition disabled:opacity-50"
                >
                  {loadingMore ? 'Loading...' : 'Load More'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
