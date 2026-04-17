"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { Music2, X, Star, Clock, Play, Pause } from "lucide-react";
import Navbar from "../../components/Navbar";
import ItemCard from "../../components/ItemCard";
import RatingModal from "../../components/RatingModal";
import SearchFilter from "../../components/SearchAndFilter";
import ThemeWrapper from "../../components/ThemeWrapper";
import {
  fetchPopularMusic,
  searchMusic,
  fetchAlbumTracks,
  getUniqueMusicGenres,
  MusicItem,
} from "../../lib/musicApi";
import { useSession } from "next-auth/react";

type KindFilter = "All" | "Artists" | "Albums" | "Songs";

export default function MusicPage() {
  const { data: session } = useSession();
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<KindFilter>("All");
  const [selectedGenre, setSelectedGenre] = useState("All");
  const [filterOpen, setFilterOpen] = useState(false);
  const [items, setItems] = useState<MusicItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [userRatings, setUserRatings] = useState<Map<string, { rating: number; scale: string }>>(new Map());

  // Album panel state
  const [openAlbum, setOpenAlbum] = useState<MusicItem | null>(null);
  const [albumTracks, setAlbumTracks] = useState<MusicItem[]>([]);
  const [tracksLoading, setTracksLoading] = useState(false);

  // Rating modal (for songs from grid, tracks/album from panel)
  const [ratingTarget, setRatingTarget] = useState<MusicItem | null>(null);

  // Audio preview
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<number | null>(null);
  const [playProgress, setPlayProgress] = useState(0);

  const userScale = session?.user?.ratingScale || "5";

  const genres = getUniqueMusicGenres(items);

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.ontimeupdate = null;
      audioRef.current.onended = null;
      audioRef.current = null;
    }
    setPlayingTrackId(null);
    setPlayProgress(0);
  }, []);

  // Cleanup audio on unmount
  useEffect(() => () => stopAudio(), [stopAudio]);

  // Close album panel on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (ratingTarget) setRatingTarget(null);
        else if (openAlbum) closeAlbumPanel();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openAlbum, ratingTarget]);

  const closeAlbumPanel = () => {
    stopAudio();
    setOpenAlbum(null);
    setAlbumTracks([]);
  };

  const handlePlayPreview = (e: React.MouseEvent, track: MusicItem) => {
    e.stopPropagation();
    if (!track.previewUrl) return;
    if (playingTrackId === track.id) { stopAudio(); return; }
    stopAudio();
    const audio = new Audio(track.previewUrl);
    audioRef.current = audio;
    audio.ontimeupdate = () => {
      if (audio.duration) setPlayProgress(audio.currentTime / audio.duration);
    };
    audio.onended = () => { setPlayingTrackId(null); setPlayProgress(0); };
    audio.play().catch(() => stopAudio());
    setPlayingTrackId(track.id);
    setPlayProgress(0);
  };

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
    } else if (item.kind === "album") {
      openAlbumPanel(item);
    } else {
      // song — open rating modal (preview handled inside modal)
      setRatingTarget(item);
    }
  };

  const openAlbumPanel = async (album: MusicItem) => {
    setOpenAlbum(album);
    setAlbumTracks([]);
    setTracksLoading(true);
    try {
      const { tracks } = await fetchAlbumTracks(album.id);
      setAlbumTracks(tracks);
    } catch { /* silent */ } finally {
      setTracksLoading(false);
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
                    const urScale = parseInt(ur?.scale || userScale);
                    const newScale = parseInt(userScale);
                    const urConverted = ur
                      ? urScale === newScale
                        ? ur.rating
                        : Math.round((ur.rating / urScale) * newScale * 10) / 10
                      : undefined;
                    const isPlayingSong = item.kind === "song" && playingTrackId === item.id;

                    const musicRatingBottom = urConverted !== undefined ? (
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
                        showUserBadge={false}
                        bottomContent={musicRatingBottom}
                        playButton={
                          item.kind === "song" && item.previewUrl ? (
                            <button
                              onClick={(e) => handlePlayPreview(e, item)}
                              className="w-10 h-10 rounded-full bg-black/50 hover:bg-sky-500 backdrop-blur-sm flex items-center justify-center shadow-lg transition-all hover:scale-110 border border-white/20"
                              title={isPlayingSong ? "Pause" : "Play 30s preview"}
                            >
                              {isPlayingSong ? (
                                <Pause className="w-4 h-4 text-white fill-white" />
                              ) : (
                                <Play className="w-4 h-4 text-white fill-white ml-0.5" />
                              )}
                            </button>
                          ) : undefined
                        }
                        playProgress={isPlayingSong ? playProgress : undefined}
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

        {/* Album panel overlay */}
        {openAlbum && (
          <div className="fixed inset-0 z-40 overflow-y-auto">
            {/* Backdrop */}
            <div
              className="fixed inset-0 bg-black/70 backdrop-blur-sm"
              onClick={closeAlbumPanel}
            />

            {/* Centering wrapper */}
            <div className="flex min-h-full items-end sm:items-center justify-center p-0 sm:p-6">
            {/* Panel */}
            <div className="relative z-10 w-full sm:max-w-2xl bg-gradient-to-b from-slate-800 to-slate-900 border border-white/10 rounded-t-2xl sm:rounded-2xl shadow-2xl flex flex-col">
              {/* Close button */}
              <button
                onClick={closeAlbumPanel}
                className="absolute top-4 right-4 text-white/50 hover:text-white transition z-10"
              >
                <X className="w-5 h-5" />
              </button>

              {/* Album header */}
              <div className="flex flex-col sm:flex-row gap-4 pt-8 px-6 pb-4">
                {/* Album art */}
                <div className="w-24 h-24 sm:w-32 sm:h-32 flex-shrink-0 rounded-xl overflow-hidden mx-auto sm:mx-0 shadow-lg">
                  {typeof openAlbum.image === "string" && openAlbum.image.startsWith("http") ? (
                    <img src={openAlbum.image} alt={openAlbum.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-4xl bg-white/5">🎵</div>
                  )}
                </div>

                {/* Album meta */}
                {(() => {
                  const albumUr = userRatings.get(String(openAlbum.id));
                  return (
                    <div className="flex flex-col justify-between flex-1 min-w-0 text-center sm:text-left">
                      <div>
                        <p className="text-sky-400 text-xs font-semibold uppercase tracking-widest mb-1">Album</p>
                        <h2 className="text-xl font-bold text-white leading-tight mb-1">{openAlbum.title}</h2>
                        <p className="text-white/60 text-sm">
                          {openAlbum.subtitle && openAlbum.artistId ? (
                            <a
                              href={`/music/${openAlbum.artistId}`}
                              className="hover:text-sky-400 hover:underline transition"
                              onClick={closeAlbumPanel}
                            >
                              {openAlbum.subtitle}
                            </a>
                          ) : (
                            openAlbum.subtitle
                          )}
                          {openAlbum.year > 0 && ` • ${openAlbum.year}`}
                          {openAlbum.reviews > 0 && ` • ${openAlbum.reviews} tracks`}
                        </p>
                        {openAlbum.genres[0] && (
                          <span className="inline-block mt-1 px-2 py-0.5 bg-sky-500/20 text-sky-300 text-xs rounded-full">
                            {openAlbum.genres[0]}
                          </span>
                        )}
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-2 justify-center sm:justify-start">
                        {albumUr && (
                          <div className="flex items-center space-x-1 px-2.5 py-1 bg-yellow-400/15 border border-yellow-400/30 rounded-xl">
                            <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                            <span className="text-yellow-300 font-bold text-sm">{albumUr.rating}</span>
                            <span className="text-yellow-400/60 text-xs">/ {albumUr.scale}</span>
                          </div>
                        )}
                        <button
                          onClick={() => setRatingTarget(openAlbum)}
                          className={`flex items-center space-x-1.5 px-3 py-1.5 text-sm font-semibold rounded-xl transition ${
                            albumUr
                              ? "bg-white/10 hover:bg-white/20 text-white border border-white/20"
                              : "bg-sky-500 hover:bg-sky-400 text-white"
                          }`}
                        >
                          <Star className="w-3.5 h-3.5 fill-white" />
                          <span>{albumUr ? "Update Rating" : "Rate Album"}</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Divider */}
              <div className="border-t border-white/10 mx-6" />

              {/* Tracklist */}
              <div className="overflow-y-auto max-h-[50vh] pb-4">
                {tracksLoading && (
                  <div className="flex items-center justify-center py-10">
                    <div className="animate-spin rounded-full h-7 w-7 border-t-2 border-b-2 border-sky-400" />
                  </div>
                )}
                {!tracksLoading && albumTracks.length === 0 && (
                  <p className="text-center text-white/40 text-sm py-8">No track data available.</p>
                )}
                {!tracksLoading && albumTracks.length > 0 && (
                  <ul className="divide-y divide-white/5">
                    {albumTracks.map((track, index) => {
                      const ur = userRatings.get(String(track.id));
                      const isRated = ur !== undefined;
                      const isPlaying = playingTrackId === track.id;
                      const hasPreview = !!track.previewUrl;
                      return (
                        <li key={track.id} className={`relative ${isPlaying ? "bg-sky-500/10" : ""}`}>
                          <div className={`w-full flex items-center gap-3 px-5 py-3 transition group ${isRated && !isPlaying ? "bg-yellow-400/5" : ""}`}>
                            {/* Play/pause or track number */}
                            <div className="w-6 text-center flex-shrink-0">
                              {hasPreview ? (
                                <button
                                  onClick={(e) => handlePlayPreview(e, track)}
                                  className="w-6 h-6 flex items-center justify-center hover:scale-110 transition-transform"
                                  title={isPlaying ? "Pause" : "Play 30s preview"}
                                >
                                  {isPlaying ? (
                                    <Pause className="w-4 h-4 text-sky-400 fill-sky-400" />
                                  ) : (
                                    <>
                                      <span className="text-white/30 text-sm group-hover:hidden">{index + 1}</span>
                                      <Play className="w-4 h-4 text-sky-400 hidden group-hover:block" />
                                    </>
                                  )}
                                </button>
                              ) : (
                                <span className="text-white/30 text-sm">{index + 1}</span>
                              )}
                            </div>

                            {/* Title */}
                            <button
                              onClick={() => setRatingTarget(track)}
                              className="flex-1 min-w-0 text-left"
                            >
                              <p className={`text-sm font-medium truncate transition ${
                                isPlaying ? "text-sky-300" : isRated ? "text-white" : "text-white/80 group-hover:text-white"
                              }`}>
                                {track.title}
                              </p>
                            </button>

                            {/* Duration */}
                            {track.duration && (
                              <div className="flex items-center space-x-1 text-white/40 text-xs flex-shrink-0">
                                <Clock className="w-3 h-3" />
                                <span>{track.duration}</span>
                              </div>
                            )}

                            {/* Rating badge or Rate pill */}
                            <div className="flex-shrink-0">
                              {isRated ? (
                                <button
                                  onClick={() => setRatingTarget(track)}
                                  className="flex items-center space-x-1 px-2 py-1 bg-yellow-400/15 text-yellow-300 text-xs font-semibold rounded-full border border-yellow-400/30 hover:bg-yellow-400/25 transition"
                                >
                                  <Star className="w-3 h-3 fill-yellow-300" />
                                  <span>{ur.rating}</span>
                                </button>
                              ) : (
                                <button
                                  onClick={() => setRatingTarget(track)}
                                  className="flex items-center space-x-1 px-2 py-1 bg-sky-500/20 text-sky-300 text-xs font-medium rounded-full border border-sky-500/30 opacity-0 group-hover:opacity-100 transition"
                                >
                                  <Star className="w-3 h-3" />
                                  <span>Rate</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Progress bar */}
                          {isPlaying && (
                            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white/10">
                              <div
                                className="h-full bg-sky-400 transition-all duration-100"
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

        {/* Rating modal — songs from grid, tracks/album from panel */}
        <RatingModal
          isOpen={ratingTarget !== null}
          onClose={() => setRatingTarget(null)}
          itemType="music"
          item={
            ratingTarget
              ? {
                  id: ratingTarget.id,
                  title: ratingTarget.title,
                  subtitle: ratingTarget.subtitle || undefined,
                  year: ratingTarget.year,
                  rating: 0,
                  reviews: ratingTarget.reviews,
                  image: ratingTarget.image,
                  previewUrl: ratingTarget.previewUrl,
                  artistHref: ratingTarget.artistId
                    ? `/music/${ratingTarget.artistId}`
                    : undefined,
                }
              : null
          }
          onSubmit={() => { setRatingTarget(null); fetchUserRatings(); }}
        />
      </div>
    </ThemeWrapper>
  );
}
