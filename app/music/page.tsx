"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Music2 } from "lucide-react";
import Navbar from "../../components/Navbar";
import ItemCard from "../../components/ItemCard";
import RatingModal from "../../components/RatingModal";
import SearchFilter from "../../components/SearchAndFilter";
import ThemeWrapper from "../../components/ThemeWrapper";
import {
  fetchPopularMusic,
  searchMusic,
  getUniqueMusicGenres,
  MusicItem,
} from "../../lib/musicApi";
import { useSession } from "next-auth/react";

type KindFilter = "All" | "Artists" | "Albums" | "Songs";

export default function MusicPage() {
  const { data: session } = useSession();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedItem, setSelectedItem] = useState<MusicItem | null>(null);
  const [kindFilter, setKindFilter] = useState<KindFilter>("All");
  const [selectedGenre, setSelectedGenre] = useState("All");
  const [filterOpen, setFilterOpen] = useState(false);
  const [items, setItems] = useState<MusicItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [userRatings, setUserRatings] = useState<Map<string, { rating: number; scale: string }>>(new Map());

  const userScale = session?.user?.ratingScale || "5";
  const userPrecision = session?.user?.ratingPrecision || "whole";

  const genres = getUniqueMusicGenres(items);

  const fetchUserRatings = async () => {
    if (!session?.user) return;
    try {
      const res = await fetch('/api/ratings/user?itemType=music');
      if (!res.ok) return;
      const data = await res.json();
      const map = new Map<string, { rating: number; scale: string }>();
      for (const r of data) map.set(r.itemId, { rating: r.rating, scale: r.ratingScale || '5' });
      setUserRatings(map);
    } catch { /* silent */ }
  };

  // Initial load
  useEffect(() => {
    loadPopular();
  }, []);

  useEffect(() => {
    fetchUserRatings();
  }, [session]);

  // Debounced search
  useEffect(() => {
    if (!searchQuery.trim()) {
      loadPopular();
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const results = await searchMusic(searchQuery);
        setItems(results);
      } catch (err) {
        console.error("Error searching music:", err);
      } finally {
        setLoading(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadPopular = async () => {
    setLoading(true);
    try {
      const data = await fetchPopularMusic();
      setItems(data);
    } catch (err) {
      console.error("Error fetching popular music:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleItemClick = (id: number) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;

    if (item.kind === "artist") {
      router.push(`/music/${item.id}`);
    } else {
      setSelectedItem(item);
    }
  };

  // Apply kind + genre filters
  const kindMap: Record<KindFilter, MusicItem["kind"] | null> = {
    All: null,
    Artists: "artist",
    Albums: "album",
    Songs: "song",
  };

  const filteredItems = items.filter((item) => {
    const kindMatch = kindMap[kindFilter] === null || item.kind === kindMap[kindFilter];
    const genreMatch = selectedGenre === "All" || item.genres.includes(selectedGenre);
    return kindMatch && genreMatch;
  });

  const kindFilters: KindFilter[] = ["All", "Artists", "Albums", "Songs"];

  return (
    <ThemeWrapper theme="music">
      <div data-theme="music">
        <Navbar activePage="music" />

        <div className="max-w-7xl mx-auto px-6 pt-12 pb-8">
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-5xl font-bold text-white mb-2">Music</h1>
              <p className="text-white/70 text-lg">
                {searchQuery
                  ? `Search results for "${searchQuery}"`
                  : "Discover and rate your favorite albums, songs, and artists"}
              </p>
            </div>
            <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl px-4 py-2">
              <span className="text-white font-semibold">
                {filteredItems.length}{" "}
                {kindFilter === "All" ? "Results" : kindFilter}
              </span>
            </div>
          </div>

          {/* Kind filter tabs */}
          <div className="flex space-x-2 mb-6">
            {kindFilters.map((k) => (
              <button
                key={k}
                onClick={() => setKindFilter(k)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                  kindFilter === k
                    ? "bg-sky-500 text-white"
                    : "bg-white/10 text-white/70 hover:bg-white/20 hover:text-white"
                }`}
              >
                {k}
              </button>
            ))}
          </div>

          {/* Search + genre filter */}
          <SearchFilter
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            searchPlaceholder="Search artists, albums, or songs..."
            filterOpen={filterOpen}
            onFilterToggle={() => setFilterOpen(!filterOpen)}
            filters={genres}
            selectedFilter={selectedGenre}
            onFilterSelect={setSelectedGenre}
            filterLabel="Filter by Genre"
          />

          {/* Loading state */}
          {loading && items.length === 0 && (
            <div className="text-center py-16">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-sky-400" />
              <p className="text-white/60 text-lg mt-4">Loading music...</p>
            </div>
          )}

          {/* Results grid */}
          {filteredItems.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredItems.map((item) => (
                <div key={item.id} className="relative">
                  {/* Kind badge */}
                  <div className="absolute top-3 left-3 z-10">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wide ${
                        item.kind === "artist"
                          ? "bg-sky-500/80 text-white"
                          : item.kind === "album"
                          ? "bg-cyan-500/80 text-white"
                          : "bg-blue-500/80 text-white"
                      }`}
                    >
                      {item.kind}
                    </span>
                  </div>
                  {(() => {
                    const ur = userRatings.get(String(item.id));
                    return (
                      <ItemCard
                        id={item.id}
                        title={item.title}
                        year={item.year || 0}
                        category={item.genres[0] || "Music"}
                        rating={0}
                        reviews={item.reviews}
                        subtitle={item.subtitle || undefined}
                        duration={item.duration}
                        image={
                          typeof item.image === "string" &&
                          item.image.startsWith("http")
                            ? item.image
                            : item.kind === "artist"
                            ? "🎤"
                            : "🎵"
                        }
                        onClick={handleItemClick}
                        maxRating={parseInt(userScale)}
                        userRating={ur?.rating}
                        userRatingScale={ur?.scale}
                        isArtist={item.kind === "artist"}
                      />
                    );
                  })()}
                </div>
              ))}
            </div>
          )}

          {/* Empty states */}
          {!loading && items.length === 0 && (
            <div className="text-center py-16">
              <Music2 className="w-16 h-16 text-white/20 mx-auto mb-4" />
              <p className="text-white/60 text-lg">
                {searchQuery
                  ? "No results found. Try a different search."
                  : "Nothing to show yet."}
              </p>
            </div>
          )}

          {!loading && filteredItems.length === 0 && items.length > 0 && (
            <div className="text-center py-16">
              <p className="text-white/60 text-lg">
                No {kindFilter.toLowerCase()} match your filters.
              </p>
            </div>
          )}
        </div>

        {/* Rating modal — only for albums and songs */}
        <RatingModal
          isOpen={selectedItem !== null}
          onClose={() => setSelectedItem(null)}
          itemType="music"
          item={
            selectedItem
              ? {
                  id: selectedItem.id,
                  title: selectedItem.title,
                  subtitle: selectedItem.subtitle || undefined,
                  year: selectedItem.year,
                  rating: 0,
                  reviews: selectedItem.reviews,
                  image: selectedItem.image,
                  artistHref: selectedItem.artistId
                    ? `/music/${selectedItem.artistId}`
                    : undefined,
                }
              : null
          }
          onSubmit={() => fetchUserRatings()}
        />
      </div>
    </ThemeWrapper>
  );
}
