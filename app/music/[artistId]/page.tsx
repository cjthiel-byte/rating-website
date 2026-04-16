"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Disc3, Music2, X, Star, Clock, Play, Pause, Volume2 } from "lucide-react";
import Navbar from "../../../components/Navbar";

// Deterministic gradient per artist (matches ItemCard logic)
const ARTIST_GRADIENTS: [string, string][] = [
  ['#7c3aed', '#4f46e5'],
  ['#0284c7', '#0369a1'],
  ['#059669', '#0f766e'],
  ['#e11d48', '#be185d'],
  ['#d97706', '#c2410c'],
  ['#0891b2', '#0284c7'],
  ['#9333ea', '#7c3aed'],
  ['#db2777', '#9333ea'],
];

function artistGradientStyle(name: string): React.CSSProperties {
  const idx = ((name.charCodeAt(0) || 0) + (name.charCodeAt(1) || 0)) % ARTIST_GRADIENTS.length;
  const [from, to] = ARTIST_GRADIENTS[idx];
  return { background: `linear-gradient(135deg, ${from}, ${to})` };
}

function getInitials(name: string): string {
  return name.split(/\s+/).map(w => w[0] ?? '').join('').toUpperCase().slice(0, 2);
}
import RatingModal from "../../../components/RatingModal";
import ThemeWrapper from "../../../components/ThemeWrapper";
import {
  fetchArtistDiscography,
  fetchAlbumTracks,
  MusicItem,
} from "../../../lib/musicApi";
import { useSession } from "next-auth/react";

export default function ArtistPage() {
  const { artistId } = useParams<{ artistId: string }>();
  const router = useRouter();
  const { data: session } = useSession();

  const [artist, setArtist] = useState<MusicItem | null>(null);
  const [albums, setAlbums] = useState<MusicItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Album detail panel
  const [openAlbum, setOpenAlbum] = useState<MusicItem | null>(null);
  const [albumTracks, setAlbumTracks] = useState<MusicItem[]>([]);
  const [tracksLoading, setTracksLoading] = useState(false);

  // Rating modal
  const [ratingTarget, setRatingTarget] = useState<MusicItem | null>(null);

  // User's existing ratings
  const [userRatings, setUserRatings] = useState<Map<string, { rating: number; scale: string }>>(new Map());

  // Audio preview
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playingTrackId, setPlayingTrackId] = useState<number | null>(null);
  const [playProgress, setPlayProgress] = useState(0);

  const userScale = session?.user?.ratingScale || "5";

  useEffect(() => {
    if (!artistId) return;
    loadDiscography();
  }, [artistId]);

  useEffect(() => {
    fetchUserRatings();
  }, [session]);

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

  // Close panel on Escape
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

  const loadDiscography = async () => {
    setLoading(true);
    try {
      const { artist, albums } = await fetchArtistDiscography(parseInt(artistId));
      setArtist(artist);
      setAlbums(albums);
    } catch (err) {
      console.error("Error loading discography:", err);
    } finally {
      setLoading(false);
    }
  };

  const openAlbumPanel = useCallback(async (album: MusicItem) => {
    setOpenAlbum(album);
    setAlbumTracks([]);
    setTracksLoading(true);
    try {
      const { tracks } = await fetchAlbumTracks(album.id);
      setAlbumTracks(tracks);
    } catch (err) {
      console.error("Error loading tracks:", err);
    } finally {
      setTracksLoading(false);
    }
  }, []);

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

  const closeAlbumPanel = () => {
    stopAudio();
    setOpenAlbum(null);
    setAlbumTracks([]);
  };

  // Cleanup audio on unmount
  useEffect(() => () => stopAudio(), [stopAudio]);

  const handlePlayPreview = (e: React.MouseEvent, track: MusicItem) => {
    e.stopPropagation();
    if (!track.previewUrl) return;

    // Toggle off if this track is already playing
    if (playingTrackId === track.id) {
      stopAudio();
      return;
    }

    // Stop whatever is currently playing
    stopAudio();

    const audio = new Audio(track.previewUrl);
    audioRef.current = audio;

    audio.ontimeupdate = () => {
      if (audio.duration) setPlayProgress(audio.currentTime / audio.duration);
    };
    audio.onended = () => {
      setPlayingTrackId(null);
      setPlayProgress(0);
    };

    audio.play().catch(() => stopAudio());
    setPlayingTrackId(track.id);
    setPlayProgress(0);
  };

  return (
    <ThemeWrapper theme="music">
      <div data-theme="music">
        <Navbar activePage="music" />

        <div className="max-w-7xl mx-auto px-6 pt-10 pb-16">
          {/* Back */}
          <button
            onClick={() => router.back()}
            className="flex items-center space-x-2 text-white/60 hover:text-white transition mb-8 group"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            <span>Back to Music</span>
          </button>

          {/* Loading */}
          {loading && (
            <div className="text-center py-24">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-sky-400" />
              <p className="text-white/60 text-lg mt-4">Loading discography...</p>
            </div>
          )}

          {!loading && !artist && albums.length === 0 && (
            <div className="text-center py-24">
              <Music2 className="w-16 h-16 text-white/20 mx-auto mb-4" />
              <p className="text-white/60 text-lg">Artist not found.</p>
            </div>
          )}

          {!loading && (
            <>
              {/* Artist hero */}
              <div className="mb-12">
                {/* Banner with album art mosaic */}
                <div className="relative rounded-2xl overflow-hidden mb-6">
                  {/* Album art mosaic background */}
                  {albums.filter(a => a.image.startsWith("http")).length > 0 ? (
                    <div className="absolute inset-0 flex">
                      {albums
                        .filter(a => a.image.startsWith("http"))
                        .slice(0, 6)
                        .map((album, i) => (
                          <div key={i} className="flex-1 relative">
                            <img
                              src={album.image}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ))}
                    </div>
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-sky-800 to-cyan-900" />
                  )}

                  {/* Blur + darken overlay */}
                  <div className="absolute inset-0 backdrop-blur-xl bg-black/55" />

                  {/* Hero content */}
                  <div className="relative z-10 p-8 flex items-end gap-6">
                    {/* Artist avatar — album cover if available, initials otherwise */}
                    <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-2xl flex-shrink-0 shadow-2xl border border-white/20 overflow-hidden">
                      {artist?.image?.startsWith('http') ? (
                        <img
                          src={artist.image}
                          alt={artist.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          className="w-full h-full flex items-center justify-center"
                          style={artistGradientStyle(artist?.title ?? "?")}
                        >
                          <span className="text-white font-black text-5xl sm:text-6xl tracking-tighter select-none drop-shadow-lg">
                            {getInitials(artist?.title ?? "?")}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="pb-1">
                      <p className="text-sky-300 text-xs font-semibold uppercase tracking-widest mb-2">
                        Artist
                      </p>
                      <h1 className="text-4xl sm:text-5xl font-black text-white mb-3 drop-shadow-lg">
                        {artist?.title ?? "Unknown Artist"}
                      </h1>
                      {artist?.genres?.[0] && (
                        <span className="inline-block px-3 py-1 bg-white/15 backdrop-blur-sm text-white/80 rounded-full text-sm border border-white/20">
                          {artist.genres[0]}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Stats + actions bar */}
                <div className="flex flex-wrap items-center gap-4">
                  <div className="bg-white/5 border border-white/10 rounded-xl px-5 py-3 flex items-center space-x-3">
                    <Disc3 className="w-5 h-5 text-sky-400" />
                    <div>
                      <p className="text-white font-semibold">{albums.length}</p>
                      <p className="text-white/50 text-xs">Albums</p>
                    </div>
                  </div>

                  {/* Rate artist */}
                  {artist && (() => {
                    const ur = userRatings.get(String(artist.id));
                    return (
                      <button
                        onClick={() => setRatingTarget(artist)}
                        className={`flex items-center space-x-2 px-4 py-2 text-sm font-semibold rounded-xl transition shadow-lg ${
                          ur
                            ? "bg-yellow-400/20 border border-yellow-400/40 text-yellow-300 hover:bg-yellow-400/30"
                            : "bg-sky-500 hover:bg-sky-400 text-white shadow-sky-500/30"
                        }`}
                      >
                        <Star className={`w-4 h-4 ${ur ? "fill-yellow-300" : "fill-white"}`} />
                        {ur ? (
                          <span>Your Rating: {ur.rating} — Update</span>
                        ) : (
                          <span>Rate this Artist</span>
                        )}
                      </button>
                    );
                  })()}
                </div>
              </div>

              {/* Discography grid */}
              {albums.length > 0 ? (
                <>
                  <h2 className="text-2xl font-bold text-white mb-6">Discography</h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
                    {albums.map((album) => {
                      const ur = userRatings.get(String(album.id));
                      const isRated = ur !== undefined;
                      return (
                        <button
                          key={album.id}
                          onClick={() => openAlbumPanel(album)}
                          className={`group text-left bg-white/5 border rounded-xl overflow-hidden hover:bg-white/10 hover:scale-105 transition-all duration-200 ${
                            openAlbum?.id === album.id
                              ? "border-sky-400 ring-2 ring-sky-400/40"
                              : isRated
                              ? "border-yellow-400/50"
                              : "border-white/10 hover:border-sky-500/50"
                          }`}
                        >
                          <div className="aspect-square bg-gradient-to-br from-sky-800 to-cyan-900 overflow-hidden relative">
                            {album.image.startsWith("http") ? (
                              <img
                                src={album.image}
                                alt={album.title}
                                className="w-full h-full object-cover group-hover:opacity-90 transition"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-5xl">
                                🎵
                              </div>
                            )}
                            {isRated && (
                              <div className="absolute bottom-1.5 left-1.5 flex items-center space-x-1 px-2 py-0.5 bg-black/70 backdrop-blur-sm rounded-full">
                                <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                                <span className="text-white font-bold text-xs">{ur.rating}</span>
                              </div>
                            )}
                          </div>
                          <div className="p-3">
                            <p className="text-white font-semibold text-sm leading-tight line-clamp-2 mb-1">
                              {album.title}
                            </p>
                            <div className="flex items-center justify-between">
                              {album.year > 0 && (
                                <span className="text-white/50 text-xs">{album.year}</span>
                              )}
                              {album.reviews > 0 && (
                                <span className="text-white/40 text-xs">
                                  {album.reviews} tracks
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="text-center py-16">
                  <Disc3 className="w-12 h-12 text-white/20 mx-auto mb-3" />
                  <p className="text-white/50">No albums found for this artist.</p>
                </div>
              )}
            </>
          )}
        </div>

        {/* ── Album detail panel ── */}
        {openAlbum && (
          <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-0 sm:p-6">
            {/* Backdrop */}
            <div
              className="absolute inset-0 bg-black/70 backdrop-blur-sm"
              onClick={closeAlbumPanel}
            />

            {/* Panel */}
            <div className="relative w-full sm:max-w-3xl max-h-[90vh] bg-gradient-to-br from-slate-900 via-sky-950 to-slate-900 border border-white/15 rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden">

              {/* Close button */}
              <button
                onClick={closeAlbumPanel}
                className="absolute top-4 right-4 z-10 w-8 h-8 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center transition"
              >
                <X className="w-4 h-4 text-white" />
              </button>

              {/* Header: art + album info */}
              <div className="flex flex-col sm:flex-row gap-0 sm:gap-6 p-5 sm:p-6 border-b border-white/10">
                {/* Album art */}
                <div className="w-full sm:w-36 h-40 sm:h-36 rounded-xl overflow-hidden bg-gradient-to-br from-sky-700 to-cyan-800 flex-shrink-0 mx-auto sm:mx-0">
                  {openAlbum.image.startsWith("http") ? (
                    <img
                      src={openAlbum.image}
                      alt={openAlbum.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-5xl">🎵</div>
                  )}
                </div>

                {/* Album meta */}
                {(() => {
                  const albumUr = userRatings.get(String(openAlbum.id));
                  return (
                    <div className="flex flex-col justify-between mt-3 sm:mt-0 flex-1 min-w-0 text-center sm:text-left">
                      <div>
                        <p className="text-sky-400 text-xs font-semibold uppercase tracking-widest mb-1">
                          Album
                        </p>
                        <h2 className="text-2xl font-bold text-white leading-tight mb-1">
                          {openAlbum.title}
                        </h2>
                        <p className="text-white/60 text-sm">
                          {openAlbum.subtitle}
                          {openAlbum.year > 0 && ` • ${openAlbum.year}`}
                          {openAlbum.reviews > 0 && ` • ${openAlbum.reviews} tracks`}
                        </p>
                        {openAlbum.genres[0] && (
                          <span className="inline-block mt-2 px-2 py-0.5 bg-sky-500/20 text-sky-300 text-xs rounded-full">
                            {openAlbum.genres[0]}
                          </span>
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-3 justify-center sm:justify-start">
                        {/* Existing rating display */}
                        {albumUr && (
                          <div className="flex items-center space-x-1.5 px-3 py-1.5 bg-yellow-400/15 border border-yellow-400/30 rounded-xl">
                            <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                            <span className="text-yellow-300 font-bold text-sm">{albumUr.rating}</span>
                            <span className="text-yellow-400/60 text-xs">/ {albumUr.scale}</span>
                          </div>
                        )}

                        {/* Rate / update button */}
                        <button
                          onClick={() => setRatingTarget(openAlbum)}
                          className={`flex items-center space-x-2 px-4 py-2 text-sm font-semibold rounded-xl transition shadow-lg ${
                            albumUr
                              ? "bg-white/10 hover:bg-white/20 text-white border border-white/20"
                              : "bg-sky-500 hover:bg-sky-400 text-white shadow-sky-500/30"
                          }`}
                        >
                          <Star className="w-4 h-4 fill-white" />
                          <span>{albumUr ? "Update Rating" : "Rate this Album"}</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Tracklist */}
              <div className="flex-1 overflow-y-auto">
                {tracksLoading && (
                  <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-sky-400" />
                  </div>
                )}

                {!tracksLoading && albumTracks.length === 0 && (
                  <div className="text-center py-10">
                    <p className="text-white/40 text-sm">No track data available.</p>
                  </div>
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
                          <div
                            className={`w-full flex items-center gap-4 px-5 sm:px-6 py-3 transition group ${
                              isRated && !isPlaying ? "bg-yellow-400/5" : ""
                            }`}
                          >
                            {/* Play/pause button or track number */}
                            <div className="w-6 text-center flex-shrink-0">
                              {hasPreview ? (
                                <button
                                  onClick={(e) => handlePlayPreview(e, track)}
                                  className="w-6 h-6 flex items-center justify-center hover:scale-110 transition-transform"
                                  title={isPlaying ? "Pause preview" : "Play 30s preview"}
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

                            {/* Track title */}
                            <button
                              onClick={() => setRatingTarget(track)}
                              className="flex-1 min-w-0 text-left hover:text-sky-300 transition"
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

                            {/* Rating badge (if rated) or Rate pill (on hover) */}
                            <div className="flex-shrink-0">
                              {isRated ? (
                                <button
                                  onClick={() => setRatingTarget(track)}
                                  className="flex items-center space-x-1 px-2.5 py-1 bg-yellow-400/15 text-yellow-300 text-xs font-semibold rounded-full border border-yellow-400/30 hover:bg-yellow-400/25 transition"
                                >
                                  <Star className="w-3 h-3 fill-yellow-300" />
                                  <span>{ur.rating}</span>
                                </button>
                              ) : (
                                <button
                                  onClick={() => setRatingTarget(track)}
                                  className="flex items-center space-x-1 px-2.5 py-1 bg-sky-500/20 text-sky-300 text-xs font-medium rounded-full border border-sky-500/30 opacity-0 group-hover:opacity-100 transition"
                                >
                                  <Star className="w-3 h-3" />
                                  <span>Rate</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Progress bar for playing track */}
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
        )}

        {/* Rating modal */}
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
                }
              : null
          }
          onSubmit={() => { setRatingTarget(null); fetchUserRatings(); }}
        />
      </div>
    </ThemeWrapper>
  );
}
