"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { Mic2, X, Star, Clock, Play, Pause, Search } from "lucide-react";
import Navbar from "../../components/Navbar";
import ItemCard from "../../components/ItemCard";
import RatingModal from "../../components/RatingModal";
import SearchFilter from "../../components/SearchAndFilter";
import ThemeWrapper from "../../components/ThemeWrapper";
import {
  fetchPopularPodcasts,
  searchPodcasts,
  fetchPodcastEpisodes,
  getUniquePodcastGenres,
  PodcastItem,
} from "../../lib/podcastsApi";
import { useSession } from "next-auth/react";

type KindFilter = "All" | "Podcasts" | "Episodes";

export default function PodcastsPage() {
  const { data: session } = useSession();

  const [searchQuery, setSearchQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<KindFilter>("All");
  const [selectedGenre, setSelectedGenre] = useState("All");
  const [filterOpen, setFilterOpen] = useState(false);
  const [items, setItems] = useState<PodcastItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [userRatings, setUserRatings] = useState<Map<string, { rating: number; scale: string }>>(new Map());

  // Episode panel
  const [openPodcast, setOpenPodcast] = useState<PodcastItem | null>(null);
  const [episodes, setEpisodes] = useState<PodcastItem[]>([]);
  const [episodesLoading, setEpisodesLoading] = useState(false);
  const [episodeSearch, setEpisodeSearch] = useState("");

  // Rating modal
  const [ratingTarget, setRatingTarget] = useState<PodcastItem | null>(null);

  // Audio preview
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingId, setPlayingId] = useState<number | null>(null);
  const [playProgress, setPlayProgress] = useState(0);

  const userScale = session?.user?.ratingScale || "5";
  const genres = getUniquePodcastGenres(items);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.ontimeupdate = null;
      audioRef.current.onended = null;
      audioRef.current = null;
    }
    setPlayingId(null);
    setPlayProgress(0);
  }, []);

  // Cleanup on unmount
  useEffect(() => () => stopAudio(), [stopAudio]);

  // Close panel on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (ratingTarget) setRatingTarget(null);
        else if (openPodcast) closePodcastPanel();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openPodcast, ratingTarget]);

  const closePodcastPanel = () => {
    stopAudio();
    setOpenPodcast(null);
    setEpisodes([]);
    setEpisodeSearch("");
  };

  const handlePlayPreview = (e: React.MouseEvent, episode: PodcastItem) => {
    e.stopPropagation();
    if (!episode.previewUrl) return;
    if (playingId === episode.id) { stopAudio(); return; }
    stopAudio();
    const audio = new Audio(episode.previewUrl);
    audioRef.current = audio;
    audio.ontimeupdate = () => {
      if (audio.duration) setPlayProgress(audio.currentTime / audio.duration);
    };
    audio.onended = () => { setPlayingId(null); setPlayProgress(0); };
    audio.play().catch(() => stopAudio());
    setPlayingId(episode.id);
    setPlayProgress(0);
  };

  const fetchUserRatings = async () => {
    if (!session?.user) return;
    try {
      const res = await fetch("/api/ratings/user?itemType=podcast");
      if (!res.ok) return;
      const data = await res.json();
      const map = new Map<string, { rating: number; scale: string }>();
      for (const r of data) map.set(r.itemId, { rating: r.rating, scale: r.ratingScale || "5" });
      setUserRatings(map);
    } catch { /* silent */ }
  };

  useEffect(() => { loadPopular(); }, []);
  useEffect(() => { fetchUserRatings(); }, [session]);

  // Debounced search
  useEffect(() => {
    if (!searchQuery.trim()) { loadPopular(); return; }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const results = await searchPodcasts(searchQuery);
        setItems(results);
      } catch (err) {
        console.error("Error searching podcasts:", err);
      } finally {
        setLoading(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const loadPopular = async () => {
    setLoading(true);
    try {
      const data = await fetchPopularPodcasts();
      setItems(data);
    } catch (err) {
      console.error("Error fetching popular podcasts:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleItemClick = (id: number) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    if (item.kind === "podcast") openEpisodePanel(item);
    else setRatingTarget(item);
  };

  const openEpisodePanel = async (podcast: PodcastItem) => {
    setOpenPodcast(podcast);
    setEpisodes([]);
    setEpisodeSearch("");
    setEpisodesLoading(true);
    try {
      const { podcast: enriched, episodes } = await fetchPodcastEpisodes(podcast.id);
      if (enriched) setOpenPodcast(enriched);
      setEpisodes(episodes);
    } catch { /* silent */ } finally {
      setEpisodesLoading(false);
    }
  };

  const kindMap: Record<KindFilter, PodcastItem["kind"] | null> = {
    All: null, Podcasts: "podcast", Episodes: "episode",
  };

  const filteredItems = items.filter((item) => {
    const kindMatch = kindMap[kindFilter] === null || item.kind === kindMap[kindFilter];
    const genreMatch = selectedGenre === "All" || item.genres.includes(selectedGenre);
    return kindMatch && genreMatch;
  });

  const filteredEpisodes = episodes.filter((ep) =>
    episodeSearch.trim() === "" ||
    ep.title.toLowerCase().includes(episodeSearch.toLowerCase())
  );

  const kindFilters: KindFilter[] = ["All", "Podcasts", "Episodes"];

  return (
    <ThemeWrapper theme="podcasts">
      <div data-theme="podcasts">
        <Navbar activePage="podcasts" />

        <div className="max-w-7xl mx-auto px-6 pt-12 pb-8">
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-5xl font-bold text-white mb-2">Podcasts</h1>
              <p className="text-white/70 text-lg">
                {searchQuery
                  ? `Search results for "${searchQuery}"`
                  : "Discover and rate your favorite podcasts and episodes"}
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
                    ? "bg-rose-500 text-white"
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
            searchPlaceholder="Search podcasts or episodes..."
            filterOpen={filterOpen}
            onFilterToggle={() => setFilterOpen(!filterOpen)}
            filters={genres}
            selectedFilter={selectedGenre}
            onFilterSelect={setSelectedGenre}
            filterLabel="Filter by Genre"
          />

          {/* Loading */}
          {loading && items.length === 0 && (
            <div className="text-center py-16">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-rose-400" />
              <p className="text-white/60 text-lg mt-4">Loading podcasts...</p>
            </div>
          )}

          {/* Results grid */}
          {filteredItems.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredItems.map((item) => {
                const ur = userRatings.get(String(item.id));
                const urScale = parseInt(ur?.scale || userScale);
                const newScale = parseInt(userScale);
                const urConverted = ur
                  ? urScale === newScale
                    ? ur.rating
                    : Math.round((ur.rating / urScale) * newScale * 10) / 10
                  : undefined;

                const ratingBottom = urConverted !== undefined ? (
                  <div>
                    <p className="text-white/40 text-[10px] mb-0.5">My Rating</p>
                    <div className="flex items-center gap-1">
                      <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                      <span className="text-white font-semibold text-sm">
                        {urConverted % 1 === 0 ? urConverted.toFixed(0) : urConverted.toFixed(1)}
                      </span>
                      <span className="text-white/40 text-xs">/ {userScale}</span>
                    </div>
                  </div>
                ) : undefined;

                return (
                  <div key={item.id} className="relative">
                    <div className="absolute top-3 left-3 z-10">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wide ${
                        item.kind === "podcast" ? "bg-rose-500/80 text-white" : "bg-orange-500/80 text-white"
                      }`}>
                        {item.kind === "podcast" ? "Podcast" : "Episode"}
                      </span>
                    </div>
                    <ItemCard
                      id={item.id}
                      title={item.title}
                      year={item.year || 0}
                      category={item.genres[0] || "Podcast"}
                      rating={0}
                      reviews={item.kind === "podcast" ? (item.episodeCount ?? 0) : 0}
                      reviewsLabel={item.kind === "podcast" ? "episodes" : ""}
                      subtitle={item.subtitle || undefined}
                      duration={item.duration}
                      image={
                        typeof item.image === "string" && item.image.startsWith("http")
                          ? item.image : "🎙️"
                      }
                      onClick={handleItemClick}
                      maxRating={parseInt(userScale)}
                      userRating={ur?.rating}
                      userRatingScale={ur?.scale}
                      showUserBadge={false}
                      bottomContent={ratingBottom}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* Empty states */}
          {!loading && items.length === 0 && (
            <div className="text-center py-16">
              <Mic2 className="w-16 h-16 text-white/20 mx-auto mb-4" />
              <p className="text-white/60 text-lg">
                {searchQuery ? "No results found. Try a different search." : "Nothing to show yet."}
              </p>
            </div>
          )}
          {!loading && filteredItems.length === 0 && items.length > 0 && (
            <div className="text-center py-16">
              <p className="text-white/60 text-lg">No {kindFilter.toLowerCase()} match your filters.</p>
            </div>
          )}
        </div>

        {/* Episode panel overlay */}
        {openPodcast && (
          <div className="fixed inset-0 z-40 overflow-y-auto">
            <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={closePodcastPanel} />
            <div className="flex min-h-full items-end sm:items-center justify-center p-0 sm:p-6">
              <div className="relative z-10 w-full sm:max-w-2xl bg-gradient-to-b from-slate-800 to-slate-900 border border-white/10 rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col">

                {/* Close */}
                <button
                  onClick={closePodcastPanel}
                  className="absolute top-4 right-4 text-white/50 hover:text-white transition z-10"
                >
                  <X className="w-5 h-5" />
                </button>

                {/* Podcast header */}
                <div className="flex flex-col sm:flex-row gap-4 pt-8 px-6 pb-4">
                  <div className="w-24 h-24 sm:w-32 sm:h-32 flex-shrink-0 rounded-xl overflow-hidden mx-auto sm:mx-0 shadow-lg">
                    {typeof openPodcast.image === "string" && openPodcast.image.startsWith("http") ? (
                      <img src={openPodcast.image} alt={openPodcast.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-4xl bg-white/5">🎙️</div>
                    )}
                  </div>

                  {(() => {
                    const podcastUr = userRatings.get(String(openPodcast.id));
                    return (
                      <div className="flex flex-col justify-between flex-1 min-w-0 text-center sm:text-left">
                        <div>
                          <p className="text-rose-400 text-xs font-semibold uppercase tracking-widest mb-1">Podcast</p>
                          <h2 className="text-xl font-bold text-white leading-tight mb-1">{openPodcast.title}</h2>
                          <p className="text-white/60 text-sm">
                            {openPodcast.subtitle}
                            {openPodcast.episodeCount != null && ` • ${openPodcast.episodeCount} episodes`}
                          </p>
                          {openPodcast.genres[0] && (
                            <span className="inline-block mt-1 px-2 py-0.5 bg-rose-500/20 text-rose-300 text-xs rounded-full">
                              {openPodcast.genres[0]}
                            </span>
                          )}
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-2 justify-center sm:justify-start">
                          {podcastUr && (
                            <div className="flex items-center space-x-1 px-2.5 py-1 bg-yellow-400/15 border border-yellow-400/30 rounded-xl">
                              <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                              <span className="text-yellow-300 font-bold text-sm">{podcastUr.rating}</span>
                              <span className="text-yellow-400/60 text-xs">/ {podcastUr.scale}</span>
                            </div>
                          )}
                          <button
                            onClick={() => setRatingTarget(openPodcast)}
                            className={`flex items-center space-x-1.5 px-3 py-1.5 text-sm font-semibold rounded-xl transition ${
                              podcastUr
                                ? "bg-white/10 hover:bg-white/20 text-white border border-white/20"
                                : "bg-rose-500 hover:bg-rose-400 text-white"
                            }`}
                          >
                            <Star className="w-3.5 h-3.5 fill-white" />
                            <span>{podcastUr ? "Update Rating" : "Rate Podcast"}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <div className="border-t border-white/10 mx-6" />

                {/* Episode search bar */}
                {!episodesLoading && episodes.length > 0 && (
                  <div className="px-5 pt-3 pb-2">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
                      <input
                        type="text"
                        value={episodeSearch}
                        onChange={(e) => setEpisodeSearch(e.target.value)}
                        placeholder="Search episodes..."
                        className="w-full bg-white/5 border border-white/10 rounded-lg pl-8 pr-3 py-2 text-sm text-white placeholder-white/30 focus:outline-none focus:border-rose-500/50 focus:bg-white/8 transition"
                      />
                      {episodeSearch && (
                        <button
                          onClick={() => setEpisodeSearch("")}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 transition"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Episodes list */}
                <div className="overflow-y-auto max-h-[50vh] pb-4">
                  {episodesLoading && (
                    <div className="flex items-center justify-center py-10">
                      <div className="animate-spin rounded-full h-7 w-7 border-t-2 border-b-2 border-rose-400" />
                    </div>
                  )}

                  {!episodesLoading && episodes.length === 0 && (
                    <p className="text-center text-white/40 text-sm py-8">No episode data available.</p>
                  )}

                  {!episodesLoading && episodes.length > 0 && filteredEpisodes.length === 0 && (
                    <p className="text-center text-white/40 text-sm py-8">No episodes match &ldquo;{episodeSearch}&rdquo;.</p>
                  )}

                  {!episodesLoading && filteredEpisodes.length > 0 && (
                    <ul className="divide-y divide-white/5">
                      {filteredEpisodes.map((episode) => {
                        const ur = userRatings.get(String(episode.id));
                        const isRated = ur !== undefined;
                        const isPlaying = playingId === episode.id;
                        const hasPreview = !!episode.previewUrl;

                        return (
                          <li key={episode.id} className={`relative ${isPlaying ? "bg-rose-500/10" : ""}`}>
                            <div className={`w-full flex items-start gap-3 px-5 py-3.5 transition group ${
                              isRated && !isPlaying ? "bg-yellow-400/5" : ""
                            }`}>

                              {/* Play/pause button */}
                              {hasPreview && (
                                <button
                                  onClick={(e) => handlePlayPreview(e, episode)}
                                  className="flex-shrink-0 mt-0.5 w-7 h-7 rounded-full bg-white/10 hover:bg-rose-500 flex items-center justify-center transition-all hover:scale-110 border border-white/10"
                                  title={isPlaying ? "Pause" : "Play preview"}
                                >
                                  {isPlaying ? (
                                    <Pause className="w-3 h-3 text-white fill-white" />
                                  ) : (
                                    <Play className="w-3 h-3 text-white fill-white ml-0.5" />
                                  )}
                                </button>
                              )}

                              {/* Episode info — clicking opens rating */}
                              <button
                                onClick={() => setRatingTarget(episode)}
                                className="flex-1 min-w-0 text-left"
                              >
                                <p className={`text-sm font-medium leading-snug mb-1 transition ${
                                  isPlaying ? "text-rose-300" : isRated ? "text-white" : "text-white/80 group-hover:text-white"
                                }`}>
                                  {episode.title}
                                </p>

                                {episode.description && (
                                  <p className="text-white/40 text-xs leading-relaxed line-clamp-2 mb-1.5">
                                    {episode.description}
                                  </p>
                                )}

                                <div className="flex items-center gap-3">
                                  {episode.year > 0 && (
                                    <span className="text-white/30 text-xs">{episode.year}</span>
                                  )}
                                  {episode.duration && (
                                    <div className="flex items-center gap-1 text-white/30 text-xs">
                                      <Clock className="w-3 h-3" />
                                      <span>{episode.duration}</span>
                                    </div>
                                  )}
                                </div>
                              </button>

                              {/* Rating badge or Rate pill */}
                              <div className="flex-shrink-0 pt-0.5">
                                {isRated ? (
                                  <button
                                    onClick={() => setRatingTarget(episode)}
                                    className="flex items-center space-x-1 px-2 py-1 bg-yellow-400/15 text-yellow-300 text-xs font-semibold rounded-full border border-yellow-400/30 hover:bg-yellow-400/25 transition"
                                  >
                                    <Star className="w-3 h-3 fill-yellow-300" />
                                    <span>{ur.rating}</span>
                                  </button>
                                ) : (
                                  <button
                                    onClick={() => setRatingTarget(episode)}
                                    className="flex items-center space-x-1 px-2 py-1 bg-rose-500/20 text-rose-300 text-xs font-medium rounded-full border border-rose-500/30 opacity-0 group-hover:opacity-100 transition"
                                  >
                                    <Star className="w-3 h-3" />
                                    <span>Rate</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Playback progress bar */}
                            {isPlaying && (
                              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/10">
                                <div
                                  className="h-full bg-rose-400 transition-all duration-100"
                                  style={{ width: `${playProgress * 100}%` }}
                                />
                              </div>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Rating modal */}
        <RatingModal
          isOpen={ratingTarget !== null}
          onClose={() => setRatingTarget(null)}
          itemType="podcast"
          item={
            ratingTarget
              ? {
                  id: ratingTarget.id,
                  title: ratingTarget.title,
                  subtitle: ratingTarget.subtitle || undefined,
                  year: ratingTarget.year,
                  rating: 0,
                  reviews: ratingTarget.kind === "podcast" ? (ratingTarget.episodeCount ?? 0) : 0,
                  image: ratingTarget.image,
                }
              : null
          }
          onSubmit={() => { setRatingTarget(null); fetchUserRatings(); }}
        />
      </div>
    </ThemeWrapper>
  );
}
