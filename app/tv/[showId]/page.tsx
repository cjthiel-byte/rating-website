"use client"

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { Star, ChevronDown, ChevronUp, Clock, Calendar, Tv, ArrowLeft, Info } from 'lucide-react';
import Navbar from '../../../components/Navbar';
import RatingModal from '../../../components/RatingModal';
import {
  fetchShowDetails,
  fetchSeasonEpisodes,
  TVShowDetails,
  TVSeason,
  TVEpisode,
} from '../../../lib/tvApi';

// ── Tooltip component ──────────────────────────────────────────────────────────
// Positioned to the LEFT of the ? button so it never clips top or bottom.
function RatingTooltip({ text }: { text: string }) {
  return (
    <div className="relative group inline-flex items-center ml-1">
      <button className="w-4 h-4 rounded-full bg-white/20 text-white/60 text-[10px] font-bold flex items-center justify-center hover:bg-white/30 transition leading-none">
        ?
      </button>
      <div className="absolute right-full top-1/2 -translate-y-1/2 mr-2 px-3 py-2 bg-slate-800 border border-white/20 text-white/80 text-xs rounded-lg w-56 opacity-0 group-hover:opacity-100 transition pointer-events-none z-20 shadow-xl">
        {/* Arrow pointing right toward the ? button */}
        <div className="absolute left-full top-1/2 -translate-y-1/2 border-4 border-transparent border-l-slate-800" />
        {text}
      </div>
    </div>
  );
}

// ── Rating badge ───────────────────────────────────────────────────────────────
function RatingBadge({ rating, scale, label }: { rating: number; scale: string; label?: string }) {
  const userScale = parseInt(scale);
  const display = rating % 1 === 0 ? rating.toFixed(0) : rating.toFixed(1);
  return (
    <div className="flex flex-col items-center">
      {label && <span className="text-white/50 text-xs mb-1">{label}</span>}
      <div className="flex items-center gap-1 bg-yellow-400/20 border border-yellow-400/40 rounded-lg px-2 py-1">
        <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
        <span className="text-yellow-300 font-semibold text-sm">{display}</span>
        <span className="text-yellow-400/60 text-xs">/ {userScale}</span>
      </div>
    </div>
  );
}

// ── Avg badge ──────────────────────────────────────────────────────────────────
function AvgRatingBadge({
  rating,
  scale,
  label,
  tooltip,
}: {
  rating: number;
  scale: string;
  label?: string;
  tooltip: string;
}) {
  const userScale = parseInt(scale);
  const display = rating % 1 === 0 ? rating.toFixed(1) : rating.toFixed(1);
  return (
    <div className="flex flex-col items-center">
      {label && (
        <div className="flex items-center text-white/50 text-xs mb-1">
          <span>{label}</span>
          <RatingTooltip text={tooltip} />
        </div>
      )}
      <div className="flex items-center gap-1 bg-violet-400/20 border border-violet-400/40 rounded-lg px-2 py-1">
        <Star className="w-3 h-3 text-violet-300 fill-violet-300" />
        <span className="text-violet-200 font-semibold text-sm">{display}</span>
        <span className="text-violet-400/60 text-xs">/ {userScale}</span>
      </div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function TVShowDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const showId = Number(params.showId);

  const [show, setShow] = useState<TVShowDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedSeason, setExpandedSeason] = useState<number | null>(null);
  const [seasonEpisodes, setSeasonEpisodes] = useState<Record<number, TVEpisode[]>>({});
  const [loadingEpisodes, setLoadingEpisodes] = useState<Record<number, boolean>>({});
  const [userRatings, setUserRatings] = useState<Map<string, { rating: number; scale: string }>>(
    new Map()
  );
  const [ratingItem, setRatingItem] = useState<{ id: number | string; title: string; subtitle?: string; year?: number; rating: number; tmdbRating?: number; reviews: number; image: string } | null>(null);
  const [ratingItemType, setRatingItemType] = useState<string>('tv-show');
  const [modalOpen, setModalOpen] = useState(false);

  const userScale = session?.user?.ratingScale || '5';
  const userPrecision = session?.user?.ratingPrecision || 'whole';

  // ── Load show details ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!showId) return;
    (async () => {
      setLoading(true);
      const details = await fetchShowDetails(showId);
      setShow(details);
      setLoading(false);
    })();
  }, [showId]);

  // ── Load user ratings ──────────────────────────────────────────────────────
  const fetchUserRatings = useCallback(async () => {
    if (!session?.user || !showId) return;
    try {
      const [showRes, seasonRes, episodeRes] = await Promise.all([
        fetch('/api/ratings/user?itemType=tv-show'),
        fetch('/api/ratings/user?itemType=tv-season'),
        fetch('/api/ratings/user?itemType=tv-episode'),
      ]);

      const [showData, seasonData, episodeData] = await Promise.all([
        showRes.ok ? showRes.json() : [],
        seasonRes.ok ? seasonRes.json() : [],
        episodeRes.ok ? episodeRes.json() : [],
      ]);

      const map = new Map<string, { rating: number; scale: string }>();
      const sid = String(showId);

      const add = (items: { itemId: string; rating: number; ratingScale?: string }[], type: string) => {
        items
          .filter((r) => String(r.itemId) === sid || String(r.itemId).startsWith(`${sid}-`))
          .forEach((r) => {
            map.set(`${type}:${r.itemId}`, { rating: r.rating, scale: r.ratingScale || '5' });
          });
      };

      add(showData, 'tv-show');
      add(seasonData, 'tv-season');
      add(episodeData, 'tv-episode');
      setUserRatings(map);
    } catch {
      // ignore
    }
  }, [session, showId]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { fetchUserRatings(); }, [fetchUserRatings]);

  // ── Helpers ────────────────────────────────────────────────────────────────
  const getRating = useCallback((type: string, itemId: string) =>
    userRatings.get(`${type}:${itemId}`),
  [userRatings]);

  const convertRating = useCallback((rating: number, scale: string): number => {
    const origScale = parseInt(scale || '5');
    const newScale = parseInt(userScale);
    if (origScale === newScale) return rating;
    const c = (rating / origScale) * newScale;
    return userPrecision === 'whole' ? Math.round(c) : Math.round(c * 10) / 10;
  }, [userScale, userPrecision]);

  const formatRating = useCallback((rating: number, scale: string): number => {
    return convertRating(rating, scale);
  }, [convertRating]);

  // ── Avg rating calculations ────────────────────────────────────────────────
  // Show avg updates as each season is rated — no need to rate all seasons first.
  const showAvgRating = useMemo(() => {
    if (!show || show.seasons.length === 0) return null;
    const rated = show.seasons
      .map((s) => getRating('tv-season', `${showId}-${s.seasonNumber}`))
      .filter(Boolean) as { rating: number; scale: string }[];
    if (rated.length === 0) return null;
    const sum = rated.reduce((acc, r) => acc + convertRating(r.rating, r.scale), 0);
    return { avg: sum / rated.length, ratedCount: rated.length, totalCount: show.seasons.length };
  }, [show, userRatings, userScale, userPrecision, showId, getRating, convertRating]);

  // Compute season avg purely from userRatings map — no need to expand the season first.
  // We scan for all keys matching tv-episode:${showId}-${sn}-* and compare against episodeCount.
  const getSeasonAvgRating = useCallback(
    (season: TVSeason): number | null => {
      const prefix = `tv-episode:${showId}-${season.seasonNumber}-`;
      const epRatings: { rating: number; scale: string }[] = [];
      userRatings.forEach((val, key) => {
        if (key.startsWith(prefix)) epRatings.push(val);
      });
      // Only show avg when every episode in the season has been rated
      if (epRatings.length === 0 || epRatings.length < season.episodeCount) return null;
      const sum = epRatings.reduce((acc, r) => acc + convertRating(r.rating, r.scale), 0);
      return sum / epRatings.length;
    },
    [userRatings, showId, convertRating]
  );

  // ── Season expand / load episodes ─────────────────────────────────────────
  const toggleSeason = async (seasonNumber: number) => {
    if (expandedSeason === seasonNumber) {
      setExpandedSeason(null);
      return;
    }
    setExpandedSeason(seasonNumber);
    if (!seasonEpisodes[seasonNumber]) {
      setLoadingEpisodes((prev) => ({ ...prev, [seasonNumber]: true }));
      const episodes = await fetchSeasonEpisodes(showId, seasonNumber);
      setSeasonEpisodes((prev) => ({ ...prev, [seasonNumber]: episodes }));
      setLoadingEpisodes((prev) => ({ ...prev, [seasonNumber]: false }));
    }
  };

  // ── Open rating modal ──────────────────────────────────────────────────────
  const openShowRating = () => {
    if (!show) return;
    setRatingItem({
      id: show.id,
      title: show.title,
      subtitle: show.network || undefined,
      year: show.year,
      rating: 0,
      reviews: show.reviews,
      image: show.image,
    });
    setRatingItemType('tv-show');
    setModalOpen(true);
  };

  const openSeasonRating = (season: TVSeason) => {
    if (!show) return;
    setRatingItem({
      id: `${show.id}-${season.seasonNumber}`,
      title: season.name,
      subtitle: show.title,
      year: parseYear(season.airDate),
      rating: 0,
      reviews: season.episodeCount,
      image: season.image !== '📺' ? season.image : show.image,
    });
    setRatingItemType('tv-season');
    setModalOpen(true);
  };

  const openEpisodeRating = (episode: TVEpisode) => {
    if (!show) return;
    setRatingItem({
      id: `${show.id}-${episode.seasonNumber}-${episode.episodeNumber}`,
      title: episode.name,
      subtitle: `${show.title} — Season ${episode.seasonNumber}`,
      year: parseYear(episode.airDate),
      rating: 0,
      reviews: 0,
      image: episode.image || show.image,
    });
    setRatingItemType('tv-episode');
    setModalOpen(true);
  };

  // ── Loading / error states ─────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-violet-900 via-purple-900 to-indigo-900">
        <Navbar activePage="tv-shows" />
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-violet-400" />
        </div>
      </div>
    );
  }

  if (!show) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-violet-900 via-purple-900 to-indigo-900">
        <Navbar activePage="tv-shows" />
        <div className="text-center py-24 text-white/60">Show not found.</div>
      </div>
    );
  }

  const showRating = getRating('tv-show', String(showId));

  // Build year range string: "2005–2013", "2005–present", or "2005"
  const yearRange = (() => {
    if (!show.year) return '';
    if (show.inProduction) return `${show.year}–present`;
    if (show.lastAirYear && show.lastAirYear !== show.year) return `${show.year}–${show.lastAirYear}`;
    return String(show.year);
  })();

  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-900 via-purple-900 to-indigo-900">
      <Navbar activePage="tv-shows" />

      {/* ── Hero ──────────────────────────────────────────────────────────── */}
      <div className="relative">
        {show.backdropImage && (
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${show.backdropImage})` }}
          >
            <div className="absolute inset-0 bg-gradient-to-b from-black/70 via-violet-950/80 to-violet-900" />
          </div>
        )}

        <div className="relative max-w-7xl mx-auto px-6 pt-8 pb-12">
          <button
            onClick={() => router.push('/tv')}
            className="flex items-center gap-2 text-white/60 hover:text-white transition mb-6 text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to TV Shows
          </button>

          <div className="flex flex-col md:flex-row gap-8">
            {/* Poster */}
            <div className="flex-shrink-0">
              <div className="w-48 h-72 rounded-2xl overflow-hidden shadow-2xl border border-white/10">
                {show.image.startsWith('http') ? (
                  <img src={show.image} alt={show.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-violet-800/50 flex items-center justify-center text-6xl">
                    {show.image}
                  </div>
                )}
              </div>
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <h1 className="text-4xl md:text-5xl font-bold text-white mb-2">{show.title}</h1>

              <div className="flex flex-wrap items-center gap-3 mb-4 text-white/60 text-sm">
                {yearRange && (
                  <span className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    {yearRange}
                  </span>
                )}
                {show.network && (
                  <span className="flex items-center gap-1">
                    <Tv className="w-4 h-4" />
                    {show.network}
                  </span>
                )}
                {show.totalSeasons > 0 && (
                  <span>{show.totalSeasons} {show.totalSeasons === 1 ? 'Season' : 'Seasons'}</span>
                )}
                {show.status && (
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${
                    show.status === 'Ended'
                      ? 'bg-red-500/20 border-red-500/40 text-red-300'
                      : show.status === 'Returning Series'
                      ? 'bg-green-500/20 border-green-500/40 text-green-300'
                      : 'bg-white/10 border-white/20 text-white/60'
                  }`}>
                    {show.status}
                  </span>
                )}
              </div>

              {show.genres.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {show.genres.map((g) => (
                    <span
                      key={g}
                      className="px-3 py-1 bg-violet-500/20 border border-violet-500/30 text-violet-300 rounded-full text-xs"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              )}

              {show.overview && (
                <p className="text-white/70 leading-relaxed mb-6 max-w-2xl">{show.overview}</p>
              )}

              {/* Show-level ratings row */}
              <div className="flex flex-wrap items-center gap-4">
                <button
                  onClick={openShowRating}
                  className="px-5 py-2 bg-violet-600 hover:bg-violet-500 text-white font-semibold rounded-xl transition shadow-lg shadow-violet-900/50"
                >
                  {showRating ? 'Update Show Rating' : 'Rate Show'}
                </button>

                {showRating && (
                  <RatingBadge
                    rating={formatRating(showRating.rating, showRating.scale)}
                    scale={userScale}
                    label="My Rating"
                  />
                )}

                {showAvgRating !== null && (
                  <AvgRatingBadge
                    rating={showAvgRating.avg}
                    scale={userScale}
                    label={`Your Avg Season (${showAvgRating.ratedCount}/${showAvgRating.totalCount})`}
                    tooltip={`Average of your rated season scores. ${showAvgRating.ratedCount} of ${showAvgRating.totalCount} seasons rated.`}
                  />
                )}

                {show.rating > 0 && (
                  <div className="flex items-center gap-1 text-white/50 text-sm">
                    <Star className="w-4 h-4 text-yellow-500/60 fill-yellow-500/60" />
                    <span>{show.rating.toFixed(1)} TMDB</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Seasons ───────────────────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-6 pb-16">
        <h2 className="text-2xl font-bold text-white mb-5">Seasons</h2>

        <div className="space-y-3">
          {show.seasons.map((season) => {
            const isExpanded = expandedSeason === season.seasonNumber;
            const seasonRating = getRating('tv-season', `${showId}-${season.seasonNumber}`);
            const episodes = seasonEpisodes[season.seasonNumber];
            const seasonAvg = getSeasonAvgRating(season);
            const epLoadingNow = loadingEpisodes[season.seasonNumber];

            return (
              <div
                key={season.seasonNumber}
                className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden"
              >
                {/* Season header */}
                <div className="flex items-center gap-4 p-4">
                  {/* Season thumbnail */}
                  <div className="flex-shrink-0 w-12 h-16 rounded-lg overflow-hidden bg-violet-800/30">
                    {season.image.startsWith('http') ? (
                      <img
                        src={season.image}
                        alt={season.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-2xl">
                        📺
                      </div>
                    )}
                  </div>

                  {/* Season info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-white font-semibold">{season.name}</h3>
                      <span className="text-white/40 text-sm">
                        {season.episodeCount} {season.episodeCount === 1 ? 'episode' : 'episodes'}
                      </span>
                      {season.airDate && (
                        <span className="text-white/40 text-sm">{season.airDate.slice(0, 4)}</span>
                      )}
                    </div>
                    {season.tmdbRating > 0 && (
                      <div className="flex items-center gap-1 mt-1">
                        <Star className="w-3 h-3 text-yellow-500/60 fill-yellow-500/60" />
                        <span className="text-white/40 text-xs">{season.tmdbRating.toFixed(1)} TMDB</span>
                      </div>
                    )}
                  </div>

                  {/* Season ratings */}
                  <div className="flex flex-wrap items-center gap-3 flex-shrink-0">
                    {seasonRating && (
                      <RatingBadge
                        rating={formatRating(seasonRating.rating, seasonRating.scale)}
                        scale={userScale}
                        label="My Rating"
                      />
                    )}

                    {seasonAvg !== null && (
                      <AvgRatingBadge
                        rating={seasonAvg}
                        scale={userScale}
                        label="Your Avg Ep."
                        tooltip="Average of your individual episode ratings for this season. Only shown once all episodes are rated."
                      />
                    )}

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openSeasonRating(season);
                      }}
                      className="px-3 py-1.5 bg-violet-600/60 hover:bg-violet-600 text-white text-sm font-medium rounded-lg transition"
                    >
                      {seasonRating ? 'Edit' : 'Rate Season'}
                    </button>

                    <button
                      onClick={() => toggleSeason(season.seasonNumber)}
                      className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg transition"
                      aria-label={isExpanded ? 'Collapse season' : 'Expand season'}
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-5 h-5 text-white/70" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-white/70" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Episode list */}
                {isExpanded && (
                  <div className="border-t border-white/10">
                    {epLoadingNow ? (
                      <div className="flex items-center justify-center py-8">
                        <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-violet-400" />
                      </div>
                    ) : episodes && episodes.length > 0 ? (
                      <div className="divide-y divide-white/5">
                        {episodes.map((ep) => {
                          const epRating = getRating(
                            'tv-episode',
                            `${showId}-${ep.seasonNumber}-${ep.episodeNumber}`
                          );
                          return (
                            <EpisodeRow
                              key={ep.episodeNumber}
                              episode={ep}
                              userRating={epRating}
                              userScale={userScale}
                              userPrecision={userPrecision}
                              onRate={() => openEpisodeRating(ep)}
                            />
                          );
                        })}
                      </div>
                    ) : (
                      <div className="py-6 text-center text-white/40 text-sm">
                        No episodes found.
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Rating Modal ──────────────────────────────────────────────────── */}
      <RatingModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setRatingItem(null);
        }}
        item={ratingItem}
        itemType={ratingItemType}
        onSubmit={() => {
          setModalOpen(false);
          setRatingItem(null);
          fetchUserRatings();
        }}
      />
    </div>
  );
}

// ── Episode row component ──────────────────────────────────────────────────────
function EpisodeRow({
  episode,
  userRating,
  userScale,
  userPrecision,
  onRate,
}: {
  episode: TVEpisode;
  userRating?: { rating: number; scale: string };
  userScale: string;
  userPrecision: string;
  onRate: () => void;
}) {
  const [expanded, setExpanded] = useState(false);

  const convertRating = (rating: number, scale: string): number => {
    const origScale = parseInt(scale || '5');
    const newScale = parseInt(userScale);
    if (origScale === newScale) return rating;
    const c = (rating / origScale) * newScale;
    return userPrecision === 'whole' ? Math.round(c) : Math.round(c * 10) / 10;
  };

  const epNum = String(episode.episodeNumber).padStart(2, '0');

  return (
    <div onClick={onRate} className="px-4 py-3 hover:bg-white/[0.07] transition group cursor-pointer">
      <div className="flex items-start gap-3">
        {/* Episode still */}
        {episode.image ? (
          <div className="flex-shrink-0 w-20 h-12 rounded-lg overflow-hidden bg-violet-900/40 hidden sm:block">
            <img src={episode.image} alt={episode.name} className="w-full h-full object-cover" />
          </div>
        ) : (
          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-violet-700/40 flex items-center justify-center text-violet-300 font-mono text-xs font-bold hidden sm:flex">
            {epNum}
          </div>
        )}

        {/* Episode info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-violet-400 text-xs font-mono font-semibold sm:hidden">
              E{epNum}
            </span>
            <h4 className="text-white/90 font-medium text-sm truncate">{episode.name}</h4>
          </div>

          <div className="flex items-center gap-3 mt-0.5 text-white/40 text-xs">
            {episode.airDate && (
              <span>{new Date(episode.airDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
            )}
            {episode.runtime && (
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {episode.runtime}m
              </span>
            )}
            {episode.tmdbRating > 0 && (
              <span className="flex items-center gap-1">
                <Star className="w-3 h-3 text-yellow-500/60 fill-yellow-500/60" />
                {episode.tmdbRating.toFixed(1)} TMDB
              </span>
            )}
          </div>

          {episode.overview && (
            <div className="mt-1">
              <p className={`text-white/50 text-xs leading-relaxed ${expanded ? '' : 'line-clamp-2'}`}>
                {episode.overview}
              </p>
              {episode.overview.length > 120 && (
                <button
                  onClick={e => { e.stopPropagation(); setExpanded(!expanded); }}
                  className="text-violet-400 text-xs hover:text-violet-300 transition mt-0.5"
                >
                  {expanded ? 'Less' : 'More'}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Episode rating */}
        <div className="flex-shrink-0 flex flex-col items-end gap-2">
          {userRating && (
            <div className="flex items-center gap-1 bg-yellow-400/20 border border-yellow-400/30 rounded-lg px-2 py-0.5">
              <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
              <span className="text-yellow-300 font-semibold text-xs">
                {convertRating(userRating.rating, userRating.scale) % 1 === 0
                  ? convertRating(userRating.rating, userRating.scale).toFixed(0)
                  : convertRating(userRating.rating, userRating.scale).toFixed(1)}
              </span>
            </div>
          )}
          <button
            onClick={e => { e.stopPropagation(); onRate(); }}
            className="px-2.5 py-1 bg-violet-600/50 hover:bg-violet-600 text-white text-xs font-medium rounded-lg transition"
          >
            {userRating ? 'Edit' : 'Rate'}
          </button>
        </div>
      </div>
    </div>
  );
}

function parseYear(dateStr: string): number {
  if (!dateStr) return 0;
  return parseInt(dateStr.slice(0, 4)) || 0;
}
