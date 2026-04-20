"use client"

import React, { useState, useEffect, useMemo } from 'react';
import { Star, Calendar, Trash2, CheckCircle, XCircle, X, Search, LayoutGrid, List } from 'lucide-react';
import Link from 'next/link';
import Navbar from '../../components/Navbar';
import RatingModal from '../../components/RatingModal';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { fetchMovieById, Movie } from '../../lib/moviesApi';
import { fetchMusicById, MusicItem } from '../../lib/musicApi';
import { fetchTVRatingDetails, TVRatingDetails } from '../../lib/tvApi';
import { fetchBookRatingDetails, BookRatingDetails } from '../../lib/booksApi';
import { fetchGameById, VideoGame } from '../../lib/videogamesApi';
import { fetchPodcastById, PodcastItem } from '../../lib/podcastsApi';

interface UserRating {
  id: string;
  itemId: string;
  itemType: string;
  rating: number;
  ratingScale?: string;
  review: string | null;
  createdAt: string;
}

interface EnrichedRating extends UserRating {
  movieDetails?: Movie | null;
  musicDetails?: MusicItem | null;
  tvDetails?: TVRatingDetails | null;
  bookDetails?: BookRatingDetails | null;
  gameDetails?: VideoGame | null;
  podcastDetails?: PodcastItem | null;
}

type SortOption = 'newest' | 'oldest' | 'highest' | 'lowest' | 'az' | 'za';
type ViewMode = 'grid' | 'list';

const TV_TYPES = ['tv-show', 'tv-season', 'tv-episode'];
const BOOK_TYPES = ['book', 'book-author', 'book-series'];

export default function MyRatingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  const [ratings, setRatings] = useState<EnrichedRating[]>([]);
  const [allRawRatings, setAllRawRatings] = useState<UserRating[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [musicSubFilter, setMusicSubFilter] = useState<'all' | 'artist' | 'album' | 'song'>('all');
  const [tvSubFilter, setTvSubFilter] = useState<'all' | 'tv-show' | 'tv-season' | 'tv-episode'>('all');
  const [bookSubFilter, setBookSubFilter] = useState<'all' | 'book' | 'book-author' | 'book-series'>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [selectedItem, setSelectedItem] = useState<{
    id: number | string;
    title: string;
    subtitle?: string;
    year?: number;
    rating: number;
    tmdbRating?: number;
    reviews: number;
    image: string;
  } | null>(null);
  const [selectedItemType, setSelectedItemType] = useState<string>('movie');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ show: boolean; ratingId: string | null; title: string }>({
    show: false, ratingId: null, title: '',
  });
  const [toast, setToast] = useState<{ show: boolean; message: string; type: 'success' | 'error' }>({
    show: false, message: '', type: 'success',
  });

  // ── Theme config ─────────────────────────────────────────────────────────────
  const themeConfig = {
    movies: {
      bg: 'from-purple-900 via-pink-900 to-red-900',
      activeBtnBg: 'bg-gradient-to-r from-pink-500 to-purple-500',
      accentText: 'text-pink-400',
      spinnerColor: 'border-pink-500',
      cardBg: 'from-purple-600 to-pink-600',
    },
    music: {
      bg: 'from-blue-900 via-cyan-900 to-sky-900',
      activeBtnBg: 'bg-gradient-to-r from-sky-500 to-cyan-400',
      accentText: 'text-sky-400',
      spinnerColor: 'border-sky-400',
      cardBg: 'from-sky-600 to-cyan-600',
    },
    tv: {
      bg: 'from-violet-900 via-purple-900 to-indigo-900',
      activeBtnBg: 'bg-gradient-to-r from-violet-500 to-purple-500',
      accentText: 'text-violet-400',
      spinnerColor: 'border-violet-500',
      cardBg: 'from-violet-600 to-purple-600',
    },
    books: {
      bg: 'from-orange-900 via-amber-900 to-yellow-900',
      activeBtnBg: 'bg-gradient-to-r from-orange-500 to-amber-500',
      accentText: 'text-orange-400',
      spinnerColor: 'border-orange-500',
      cardBg: 'from-orange-600 to-amber-600',
    },
    videogames: {
      bg: 'from-violet-900 via-cyan-900 to-slate-900',
      activeBtnBg: 'bg-gradient-to-r from-violet-500 to-cyan-400',
      accentText: 'text-cyan-400',
      spinnerColor: 'border-cyan-400',
      cardBg: 'from-violet-600 to-cyan-600',
    },
    podcasts: {
      bg: 'from-rose-900 via-pink-900 to-slate-900',
      activeBtnBg: 'bg-gradient-to-r from-rose-500 to-pink-500',
      accentText: 'text-rose-400',
      spinnerColor: 'border-rose-500',
      cardBg: 'from-rose-600 to-pink-600',
    },
    default: {
      bg: 'from-slate-900 via-green-900 to-slate-900',
      activeBtnBg: 'bg-gradient-to-r from-green-500 to-emerald-500',
      accentText: 'text-green-400',
      spinnerColor: 'border-green-500',
      cardBg: 'from-green-600 to-emerald-600',
    },
  } as const;

  const activeTheme = useMemo<keyof typeof themeConfig>(() => {
    if (filter === 'movie') return 'movies';
    if (filter === 'music') return 'music';
    if (filter === 'tv') return 'tv';
    if (filter === 'book') return 'books';
    if (filter === 'video-game') return 'videogames';
    if (filter === 'podcast') return 'podcasts';
    return 'default';
  }, [filter]);

  const theme = themeConfig[activeTheme];

  const userScale = session?.user?.ratingScale || '5';
  const userPrecision = session?.user?.ratingPrecision || 'whole';

  // ── Helpers ──────────────────────────────────────────────────────────────────
  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast({ show: false, message: '', type: 'success' }), 3000);
  };

  const convertRating = (originalRating: number, originalScale?: string): number => {
    const newScale = parseInt(userScale);
    const origScale = parseInt(originalScale || '5');
    if (origScale === newScale) return originalRating;
    return Math.round(((originalRating / origScale) * newScale) * 10) / 10;
  };

  const formatRating = (rating: number, originalScale?: string): string => {
    const converted = convertRating(rating, originalScale);
    if (userPrecision === 'whole') return Math.round(converted).toString();
    return converted % 1 === 0 ? converted.toFixed(0) : converted.toFixed(1);
  };

  const getRatingTitle = (r: EnrichedRating): string => {
    const detail = r.movieDetails?.title || r.musicDetails?.title || r.tvDetails?.title ||
      r.bookDetails?.title || r.gameDetails?.title || r.podcastDetails?.title;
    if (detail) return detail;
    if (r.itemType === 'podcast') return 'Unknown Podcast';
    if (r.itemType === 'video-game') return 'Unknown Game';
    if (r.itemType === 'music') return 'Unknown Track';
    if (r.itemType === 'movie') return 'Unknown Movie';
    if (TV_TYPES.includes(r.itemType)) return 'Unknown Show';
    if (BOOK_TYPES.includes(r.itemType)) return 'Unknown Book';
    return 'Unknown Item';
  };

  const getRatingSubtitle = (r: EnrichedRating): string => {
    if (r.tvDetails?.subtitle) return r.tvDetails.subtitle;
    if (r.bookDetails?.subtitle) return `${r.bookDetails.subtitle}${r.bookDetails.year ? ` · ${r.bookDetails.year}` : ''}`;
    if (r.musicDetails?.subtitle) return `${r.musicDetails.subtitle}${r.musicDetails.year ? ` · ${r.musicDetails.year}` : ''}`;
    if (r.movieDetails?.year) return String(r.movieDetails.year);
    if (r.gameDetails?.genres?.length) return `${r.gameDetails.genres[0]}${r.gameDetails.year ? ` · ${r.gameDetails.year}` : ''}`;
    if (r.podcastDetails?.subtitle) return `${r.podcastDetails.subtitle}${r.podcastDetails.year ? ` · ${r.podcastDetails.year}` : ''}`;
    return '';
  };

  const getRatingImage = (r: EnrichedRating): string =>
    r.movieDetails?.image || r.musicDetails?.image || r.tvDetails?.image || r.bookDetails?.image || r.gameDetails?.image || r.podcastDetails?.image || '⭐';

  const getTypeLabel = (r: EnrichedRating): string => {
    if (TV_TYPES.includes(r.itemType)) return tvKindLabel(r.itemType);
    if (BOOK_TYPES.includes(r.itemType)) return bookKindLabel(r.itemType);
    if (r.itemType === 'music' && r.musicDetails?.kind) return r.musicDetails.kind;
    if (r.itemType === 'video-game') return 'Game';
    if (r.itemType === 'podcast') return r.podcastDetails?.kind === 'episode' ? 'Episode' : 'Podcast';
    return r.itemType;
  };

  const tvKindLabel = (t: string) =>
    t === 'tv-show' ? 'Show' : t === 'tv-season' ? 'Season' : t === 'tv-episode' ? 'Episode' : t;

  const bookKindLabel = (t: string) =>
    t === 'book' ? 'Book' : t === 'book-author' ? 'Author' : t === 'book-series' ? 'Series' : t;

  const canEdit = (rating: EnrichedRating) =>
    (rating.itemType === 'movie' && !!rating.movieDetails) ||
    (rating.itemType === 'music' && !!rating.musicDetails) ||
    (TV_TYPES.includes(rating.itemType) && !!rating.tvDetails) ||
    (BOOK_TYPES.includes(rating.itemType) && !!rating.bookDetails) ||
    (rating.itemType === 'video-game' && !!rating.gameDetails) ||
    (rating.itemType === 'podcast' && !!rating.podcastDetails);

  // Returns a navigable href for the item's detail page, or null if none exists
  const getDetailHref = (r: EnrichedRating): string | null => {
    if (r.itemType === 'music' && r.musicDetails?.kind === 'artist') return `/music/${r.itemId}`;
    if (r.itemType === 'music' && r.musicDetails?.artistId) return `/music/${r.musicDetails.artistId}`;
    if (r.itemType === 'tv-show') return `/tv/${r.itemId}`;
    if (r.itemType === 'tv-season' || r.itemType === 'tv-episode') return `/tv/${r.itemId.split('-')[0]}`;
    if (r.itemType === 'book-author') return `/books/author/${r.itemId}`;
    return null;
  };

  // Per-type left-border accent color for cards/rows
  const typeAccentBorder = (r: EnrichedRating): string => {
    if (r.itemType === 'movie') return 'border-l-pink-500/60';
    if (r.itemType === 'music') return 'border-l-sky-500/60';
    if (TV_TYPES.includes(r.itemType)) return 'border-l-violet-500/60';
    if (BOOK_TYPES.includes(r.itemType)) return 'border-l-orange-500/60';
    if (r.itemType === 'video-game') return 'border-l-cyan-500/60';
    if (r.itemType === 'podcast') return 'border-l-rose-500/60';
    return 'border-l-white/20';
  };

  // ── Stats (from all raw ratings, always up-to-date) ──────────────────────────
  const stats = useMemo(() => {
    const newScale = parseInt(userScale);
    const avgRaw = allRawRatings.length > 0
      ? allRawRatings.reduce((sum, r) => {
          const origScale = parseInt(r.ratingScale || '5');
          const converted = origScale === newScale ? r.rating : Math.round(((r.rating / origScale) * newScale) * 10) / 10;
          return sum + converted;
        }, 0) / allRawRatings.length
      : 0;
    const avg = userPrecision === 'whole'
      ? Math.round(avgRaw).toString()
      : avgRaw % 1 === 0 ? avgRaw.toFixed(0) : avgRaw.toFixed(1);

    return {
      avg,
      counts: {
        all: allRawRatings.length,
        movie: allRawRatings.filter(r => r.itemType === 'movie').length,
        music: allRawRatings.filter(r => r.itemType === 'music').length,
        tv: allRawRatings.filter(r => TV_TYPES.includes(r.itemType)).length,
        book: allRawRatings.filter(r => BOOK_TYPES.includes(r.itemType)).length,
        'video-game': allRawRatings.filter(r => r.itemType === 'video-game').length,
        podcast: allRawRatings.filter(r => r.itemType === 'podcast').length,
      },
    };
  }, [allRawRatings, userScale, userPrecision]);

  // ── Filtered + searched + sorted display list ────────────────────────────────
  const displayedRatings = useMemo(() => {
    let base = ratings;

    // Primary type filter (client-side guard so stale ratings never bleed through)
    if (filter === 'movie') base = base.filter(r => r.itemType === 'movie');
    else if (filter === 'music') base = base.filter(r => r.itemType === 'music');
    else if (filter === 'tv') base = base.filter(r => TV_TYPES.includes(r.itemType));
    else if (filter === 'book') base = base.filter(r => BOOK_TYPES.includes(r.itemType));
    else if (filter === 'video-game') base = base.filter(r => r.itemType === 'video-game');
    else if (filter === 'podcast') base = base.filter(r => r.itemType === 'podcast');

    // Sub-filters
    if (filter === 'music' && musicSubFilter !== 'all')
      base = base.filter(r => r.musicDetails?.kind === musicSubFilter);
    if (filter === 'tv' && tvSubFilter !== 'all')
      base = base.filter(r => r.itemType === tvSubFilter);
    if (filter === 'book' && bookSubFilter !== 'all')
      base = base.filter(r => r.itemType === bookSubFilter);

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      base = base.filter(r => {
        const title = getRatingTitle(r).toLowerCase();
        const subtitle = getRatingSubtitle(r).toLowerCase();
        return title.includes(q) || subtitle.includes(q);
      });
    }

    return [...base].sort((a, b) => {
      switch (sortBy) {
        case 'newest': return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        case 'oldest': return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case 'highest': return convertRating(b.rating, b.ratingScale) - convertRating(a.rating, a.ratingScale);
        case 'lowest': return convertRating(a.rating, a.ratingScale) - convertRating(b.rating, b.ratingScale);
        case 'az': return getRatingTitle(a).localeCompare(getRatingTitle(b));
        case 'za': return getRatingTitle(b).localeCompare(getRatingTitle(a));
      }
    });
  }, [ratings, filter, musicSubFilter, tvSubFilter, bookSubFilter, searchQuery, sortBy, userScale]);

  // ── Data fetching ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (status === 'unauthenticated') router.push('/auth');
    else if (status === 'authenticated') fetchAllRaw();
  }, [status]);

  useEffect(() => {
    if (status === 'authenticated') fetchRatings();
  }, [status, filter]);

  useEffect(() => {
    if (filter !== 'music') setMusicSubFilter('all');
    if (filter !== 'tv') setTvSubFilter('all');
    if (filter !== 'book') setBookSubFilter('all');
    setSearchQuery('');
  }, [filter]);

  const fetchAllRaw = async () => {
    try {
      const res = await fetch('/api/ratings/user');
      if (res.ok) setAllRawRatings(await res.json());
    } catch {}
  };

  const fetchRatings = async () => {
    setLoading(true);
    try {
      const url =
        filter === 'all' || filter === 'tv' || filter === 'book'
          ? '/api/ratings/user'
          : `/api/ratings/user?itemType=${filter}`;

      const response = await fetch(url);
      if (!response.ok) return;

      let data: UserRating[] = await response.json();
      if (filter === 'tv') data = data.filter(r => TV_TYPES.includes(r.itemType));
      else if (filter === 'book') data = data.filter(r => BOOK_TYPES.includes(r.itemType));

      const enriched = await Promise.all(
        data.map(async (rating) => {
          if (rating.itemType === 'movie')
            return { ...rating, movieDetails: await fetchMovieById(rating.itemId, userScale, userPrecision) };
          if (rating.itemType === 'music')
            return { ...rating, musicDetails: await fetchMusicById(rating.itemId) };
          if (TV_TYPES.includes(rating.itemType))
            return { ...rating, tvDetails: await fetchTVRatingDetails(rating.itemId, rating.itemType) };
          if (BOOK_TYPES.includes(rating.itemType))
            return { ...rating, bookDetails: await fetchBookRatingDetails(rating.itemId, rating.itemType) };
          if (rating.itemType === 'video-game')
            return { ...rating, gameDetails: await fetchGameById(rating.itemId) };
          if (rating.itemType === 'podcast')
            return { ...rating, podcastDetails: await fetchPodcastById(rating.itemId) };
          return rating;
        })
      );

      setRatings(enriched);
    } catch (error) {
      console.error('Error fetching ratings:', error);
    } finally {
      setLoading(false);
    }
  };

  // ── Actions ───────────────────────────────────────────────────────────────────
  const handleEditRating = (rating: EnrichedRating, e: React.MouseEvent) => {
    e.stopPropagation();
    if (rating.itemType === 'movie' && rating.movieDetails) {
      setSelectedItem({
        id: parseInt(rating.itemId),
        title: rating.movieDetails.title,
        year: rating.movieDetails.year,
        rating: rating.movieDetails.rating,
        tmdbRating: rating.movieDetails.tmdbRating,
        reviews: rating.movieDetails.reviews,
        image: rating.movieDetails.image,
      });
      setSelectedItemType('movie');
      setModalOpen(true);
    } else if (rating.itemType === 'music' && rating.musicDetails) {
      setSelectedItem({
        id: parseInt(rating.itemId),
        title: rating.musicDetails.title,
        subtitle: rating.musicDetails.subtitle || '',
        year: rating.musicDetails.year,
        rating: 0,
        reviews: rating.musicDetails.reviews,
        image: rating.musicDetails.image,
      });
      setSelectedItemType('music');
      setModalOpen(true);
    } else if (TV_TYPES.includes(rating.itemType) && rating.tvDetails) {
      setSelectedItem({
        id: rating.itemId,
        title: rating.tvDetails.title,
        subtitle: rating.tvDetails.subtitle || '',
        year: rating.tvDetails.year || 0,
        rating: 0,
        reviews: 0,
        image: rating.tvDetails.image,
      });
      setSelectedItemType(rating.itemType);
      setModalOpen(true);
    } else if (BOOK_TYPES.includes(rating.itemType) && rating.bookDetails) {
      setSelectedItem({
        id: rating.itemId,
        title: rating.bookDetails.title,
        subtitle: rating.bookDetails.subtitle || '',
        year: rating.bookDetails.year || 0,
        rating: 0,
        reviews: 0,
        image: rating.bookDetails.image || '📚',
      });
      setSelectedItemType(rating.itemType);
      setModalOpen(true);
    } else if (rating.itemType === 'video-game' && rating.gameDetails) {
      setSelectedItem({
        id: parseInt(rating.itemId),
        title: rating.gameDetails.title,
        year: rating.gameDetails.year,
        rating: rating.gameDetails.rawgRating || 0,
        reviews: rating.gameDetails.reviews,
        image: rating.gameDetails.image,
      });
      setSelectedItemType('video-game');
      setModalOpen(true);
    } else if (rating.itemType === 'podcast' && rating.podcastDetails) {
      setSelectedItem({
        id: parseInt(rating.itemId),
        title: rating.podcastDetails.title,
        subtitle: rating.podcastDetails.subtitle,
        year: rating.podcastDetails.year,
        rating: 0,
        reviews: 0,
        image: rating.podcastDetails.image,
      });
      setSelectedItemType('podcast');
      setModalOpen(true);
    }
  };

  const handleDeleteRating = (ratingId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const rating = ratings.find(r => r.id === ratingId);
    const title = rating ? getRatingTitle(rating) : 'this item';
    setDeleteConfirm({ show: true, ratingId, title });
  };

  const confirmDelete = async () => {
    if (!deleteConfirm.ratingId) return;
    try {
      const res = await fetch(`/api/ratings/${deleteConfirm.ratingId}`, { method: 'DELETE' });
      if (res.ok) {
        setRatings(prev => prev.filter(r => r.id !== deleteConfirm.ratingId));
        setAllRawRatings(prev => prev.filter(r => r.id !== deleteConfirm.ratingId));
        showToast('Rating deleted.', 'success');
      } else {
        showToast('Failed to delete. Please try again.', 'error');
      }
    } catch {
      showToast('Failed to delete. Please try again.', 'error');
    } finally {
      setDeleteConfirm({ show: false, ratingId: null, title: '' });
    }
  };

  const handleRatingUpdate = () => {
    setModalOpen(false);
    fetchAllRaw();
    fetchRatings();
  };

  // ── Loading state ─────────────────────────────────────────────────────────────
  if (status === 'loading' || loading) {
    return (
      <div className={`min-h-screen bg-gradient-to-br ${theme.bg}`}>
        <Navbar activePage="my-ratings" />
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className={`animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 ${theme.spinnerColor}`} />
        </div>
      </div>
    );
  }

  // ── Category pills (serve as both stats + filter controls) ────────────────────
  const categoryPills = [
    { key: 'all',        label: 'All',         icon: '⭐', count: stats.counts.all },
    { key: 'movie',      label: 'Movies',      icon: '🎬', count: stats.counts.movie },
    { key: 'music',      label: 'Music',       icon: '🎵', count: stats.counts.music },
    { key: 'tv',         label: 'TV Shows',    icon: '📺', count: stats.counts.tv },
    { key: 'book',       label: 'Books',       icon: '📚', count: stats.counts.book },
    { key: 'video-game', label: 'Video Games', icon: '🎮', count: stats.counts['video-game'] },
    { key: 'podcast',    label: 'Podcasts',    icon: '🎙️', count: stats.counts.podcast },
  ].filter(p => p.key === 'all' || p.count > 0);

  return (
    <div className="min-h-screen relative">
      {/* Animated background */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-green-900 to-slate-900" />
      <div className={`absolute inset-0 bg-gradient-to-br from-purple-900 via-pink-900 to-red-900 transition-opacity duration-700 ${activeTheme === 'movies' ? 'opacity-100' : 'opacity-0'}`} />
      <div className={`absolute inset-0 bg-gradient-to-br from-blue-900 via-cyan-900 to-sky-900 transition-opacity duration-700 ${activeTheme === 'music' ? 'opacity-100' : 'opacity-0'}`} />
      <div className={`absolute inset-0 bg-gradient-to-br from-violet-900 via-purple-900 to-indigo-900 transition-opacity duration-700 ${activeTheme === 'tv' ? 'opacity-100' : 'opacity-0'}`} />
      <div className={`absolute inset-0 bg-gradient-to-br from-orange-900 via-amber-900 to-yellow-900 transition-opacity duration-700 ${activeTheme === 'books' ? 'opacity-100' : 'opacity-0'}`} />
      <div className={`absolute inset-0 bg-gradient-to-br from-violet-900 via-cyan-900 to-slate-900 transition-opacity duration-700 ${activeTheme === 'videogames' ? 'opacity-100' : 'opacity-0'}`} />
      <div className={`absolute inset-0 bg-gradient-to-br from-rose-900 via-pink-900 to-slate-900 transition-opacity duration-700 ${activeTheme === 'podcasts' ? 'opacity-100' : 'opacity-0'}`} />

      <div className="relative z-10">
        <Navbar activePage="my-ratings" />

        {/* Delete confirmation modal */}
        {deleteConfirm.show && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-gradient-to-br from-slate-800 to-slate-900 border border-white/20 rounded-2xl max-w-md w-full p-8">
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Trash2 className="w-8 h-8 text-red-400" />
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">Delete Rating?</h3>
                <p className="text-white/70">
                  Remove your rating for{' '}
                  <span className="text-white font-semibold">{deleteConfirm.title}</span>?
                </p>
                <p className="text-white/40 text-sm mt-2">This cannot be undone.</p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setDeleteConfirm({ show: false, ratingId: null, title: '' })}
                  className="flex-1 px-4 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl transition font-semibold"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmDelete}
                  className="flex-1 px-4 py-3 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white rounded-xl transition font-semibold"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Toast */}
        {toast.show && (
          <div className="fixed top-6 right-6 z-[100]">
            <div className={`flex items-center gap-3 px-5 py-4 rounded-xl shadow-2xl backdrop-blur-lg border min-w-[280px] ${
              toast.type === 'success'
                ? 'bg-green-500/20 border-green-500/50 text-green-200'
                : 'bg-red-500/20 border-red-500/50 text-red-200'
            }`}>
              {toast.type === 'success'
                ? <CheckCircle className="w-5 h-5 flex-shrink-0" />
                : <XCircle className="w-5 h-5 flex-shrink-0" />}
              <p className="flex-1 text-sm font-medium">{toast.message}</p>
              <button onClick={() => setToast({ show: false, message: '', type: 'success' })} className="text-white/50 hover:text-white transition">
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <div className="max-w-7xl mx-auto px-6 pt-12 pb-16">

          {/* ── Stat header ──────────────────────────────────────────────────── */}
          <div className="mb-8">
            <h1 className="text-5xl font-bold text-white mb-1">My Ratings</h1>
            <p className="text-white/40 text-sm">
              {userScale}-star scale · {userPrecision === 'decimal' ? 'decimals on' : 'whole numbers'}
            </p>
          </div>

          {/* ── Unified filter block: category pills + optional sub-filter row ─── */}
          <div className="bg-white/[0.04] border border-white/10 rounded-2xl mb-6">
            {/* Category pills row — serve as both stats display and filter controls */}
            <div className="flex flex-wrap gap-2 p-3">
              {categoryPills.map(({ key, label, icon, count }) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border transition-all ${
                    filter === key
                      ? `${theme.activeBtnBg} border-transparent text-white shadow-lg scale-[1.02]`
                      : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10 hover:text-white hover:border-white/20'
                  }`}
                >
                  <span>{icon}</span>
                  <span className="font-bold text-lg leading-none">{count}</span>
                  <span className="text-sm opacity-80">{label}</span>
                </button>
              ))}
            </div>

            {/* Sub-filter row — only shown when a sub-filterable category is active */}
            {filter === 'music' && (
              <div className="border-t border-white/[0.06] px-3 py-2.5 flex gap-2">
                {(['all', 'artist', 'album', 'song'] as const).map(sub => (
                  <button
                    key={sub}
                    onClick={() => setMusicSubFilter(sub)}
                    className={`px-3 py-1.5 rounded-lg text-sm transition border ${
                      musicSubFilter === sub
                        ? 'bg-sky-500/25 text-sky-300 border-sky-500/50'
                        : 'bg-white/5 text-white/50 border-transparent hover:bg-white/10 hover:text-white/70'
                    }`}
                  >
                    {sub === 'all' ? 'All' : sub.charAt(0).toUpperCase() + sub.slice(1) + 's'}
                  </button>
                ))}
              </div>
            )}

            {filter === 'tv' && (
              <div className="border-t border-white/[0.06] px-3 py-2.5 flex gap-2">
                {([
                  { key: 'all', label: 'All' },
                  { key: 'tv-show', label: 'Shows' },
                  { key: 'tv-season', label: 'Seasons' },
                  { key: 'tv-episode', label: 'Episodes' },
                ] as const).map(({ key, label }) => (
                  <button
                    key={key}
                    onClick={() => setTvSubFilter(key)}
                    className={`px-3 py-1.5 rounded-lg text-sm transition border ${
                      tvSubFilter === key
                        ? 'bg-violet-500/25 text-violet-300 border-violet-500/50'
                        : 'bg-white/5 text-white/50 border-transparent hover:bg-white/10 hover:text-white/70'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {filter === 'book' && (
              <div className="border-t border-white/[0.06] px-3 py-2.5 flex gap-2">
                {([
                  { key: 'all', label: 'All' },
                  { key: 'book', label: 'Books' },
                  { key: 'book-author', label: 'Authors' },
                  { key: 'book-series', label: 'Series' },
                ] as const).map(({ key, label }) => (
                  <button
                    key={key}
                    onClick={() => setBookSubFilter(key)}
                    className={`px-3 py-1.5 rounded-lg text-sm transition border ${
                      bookSubFilter === key
                        ? 'bg-orange-500/25 text-orange-300 border-orange-500/50'
                        : 'bg-white/5 text-white/50 border-transparent hover:bg-white/10 hover:text-white/70'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ── Controls: search + sort + view toggle ─────────────────────────── */}
          <div className="flex items-center gap-3 mb-6">
            {/* Search */}
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30 pointer-events-none" />
              <input
                type="text"
                placeholder="Search your ratings..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-9 py-2.5 bg-white/[0.08] border border-white/10 rounded-xl text-white text-sm placeholder-white/30 focus:outline-none focus:border-white/25 focus:bg-white/10 transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/70 transition"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Sort */}
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as SortOption)}
              className="px-3 py-2.5 bg-white/[0.08] border border-white/10 rounded-xl text-white text-sm focus:outline-none focus:border-white/25 transition cursor-pointer appearance-none pr-8 relative"
              style={{ backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='rgba(255,255,255,0.4)'%3E%3Cpath stroke-linecap='round' stroke-linejoin='round' stroke-width='2' d='M19 9l-7 7-7-7'/%3E%3C/svg%3E")`, backgroundRepeat: 'no-repeat', backgroundPosition: 'right 0.6rem center', backgroundSize: '1rem' }}
            >
              <option value="newest"  className="bg-slate-800">Newest First</option>
              <option value="oldest"  className="bg-slate-800">Oldest First</option>
              <option value="highest" className="bg-slate-800">Highest Rated</option>
              <option value="lowest"  className="bg-slate-800">Lowest Rated</option>
              <option value="az"      className="bg-slate-800">A → Z</option>
              <option value="za"      className="bg-slate-800">Z → A</option>
            </select>

            {/* View toggle */}
            <div className="flex items-center bg-white/[0.08] border border-white/10 rounded-xl overflow-hidden">
              <button
                onClick={() => setViewMode('grid')}
                title="Grid view"
                className={`p-2.5 transition ${viewMode === 'grid' ? 'bg-white/20 text-white' : 'text-white/35 hover:text-white/70'}`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <div className="w-px h-4 bg-white/10" />
              <button
                onClick={() => setViewMode('list')}
                title="List view"
                className={`p-2.5 transition ${viewMode === 'list' ? 'bg-white/20 text-white' : 'text-white/35 hover:text-white/70'}`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>

            {/* Result count */}
            <p className="text-white/35 text-sm whitespace-nowrap ml-auto hidden sm:block">
              {displayedRatings.length} {displayedRatings.length === 1 ? 'result' : 'results'}
            </p>
          </div>

          {/* ── Content ───────────────────────────────────────────────────────── */}
          {displayedRatings.length === 0 ? (
            <div className="text-center py-20">
              <Star className="w-14 h-14 text-white/20 mx-auto mb-4" />
              <p className="text-white/50 text-lg mb-1">
                {searchQuery
                  ? `No results for "${searchQuery}"`
                  : ratings.length === 0
                  ? "You haven't rated anything yet."
                  : `No ${filter === 'book' ? 'book' : filter === 'tv' ? 'TV' : filter} ratings yet.`}
              </p>
              {!searchQuery && (
                <Link
                  href={filter === 'book' ? '/books' : filter === 'tv' ? '/tv' : filter === 'music' ? '/music' : '/movies'}
                  className={`inline-block mt-4 px-6 py-2.5 ${theme.activeBtnBg} text-white rounded-xl text-sm font-semibold hover:shadow-lg transition`}
                >
                  {filter === 'book' ? 'Browse Books' : filter === 'tv' ? 'Browse TV Shows' : filter === 'music' ? 'Browse Music' : 'Browse Movies'}
                </Link>
              )}
            </div>
          ) : viewMode === 'grid' ? (

            /* ── Grid view ───────────────────────────────────────────────────── */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {displayedRatings.map(rating => {
                const title    = getRatingTitle(rating);
                const subtitle = getRatingSubtitle(rating);
                const image    = getRatingImage(rating);
                const typeLabel = getTypeLabel(rating);
                const isBookCover = rating.itemType === 'movie' || rating.itemType === 'book';

                return (
                  <div
                    key={rating.id}
                    onClick={e => handleEditRating(rating, e)}
                    className={`group bg-white/5 border border-l-4 ${typeAccentBorder(rating)} border-white/10 rounded-2xl overflow-hidden hover:bg-white/[0.08] hover:border-white/20 transition-all ${canEdit(rating) ? 'cursor-pointer' : ''}`}
                  >
                    {/* Image */}
                    <div className={`h-48 bg-gradient-to-br ${theme.cardBg} flex items-center justify-center overflow-hidden relative`}>
                      {image.startsWith('http') ? (
                        <img
                          src={image}
                          alt={title}
                          className={isBookCover ? 'pt-3 max-h-full max-w-full object-contain' : 'w-full h-full object-cover'}
                        />
                      ) : (
                        <span className="text-7xl">{image}</span>
                      )}

                      {/* Rating badge on image */}
                      <div className="absolute bottom-3 left-3 flex items-center gap-1 bg-black/60 backdrop-blur-sm rounded-lg px-2.5 py-1.5">
                        <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                        <span className="text-white font-bold text-sm leading-none">
                          {formatRating(rating.rating, rating.ratingScale)}
                        </span>
                        <span className="text-white/45 text-xs">/ {userScale}</span>
                      </div>

                      {/* Hover action overlay */}
                      <div className="absolute inset-0 bg-black/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                        <button
                          onClick={e => handleDeleteRating(rating.id, e)}
                          className="flex items-center gap-1.5 px-4 py-2 bg-red-500/30 hover:bg-red-500/50 backdrop-blur-sm rounded-xl text-red-300 text-sm font-medium transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>

                    {/* Card body */}
                    <div className="p-5">
                      <p className={`text-xs ${theme.accentText} uppercase tracking-widest font-semibold mb-1`}>
                        {typeLabel}
                      </p>
                      {getDetailHref(rating) ? (
                        <Link href={getDetailHref(rating)!} className="hover:underline decoration-white/40" onClick={e => e.stopPropagation()}>
                          <h3 className="text-white font-semibold text-base line-clamp-1 mb-0.5">{title}</h3>
                        </Link>
                      ) : (
                        <h3 className="text-white font-semibold text-base line-clamp-1 mb-0.5">{title}</h3>
                      )}
                      {subtitle && (
                        <p className="text-white/45 text-sm line-clamp-1 mb-2">{subtitle}</p>
                      )}
                      {rating.review && (
                        <p className="text-white/55 text-sm line-clamp-2 italic mb-3">
                          &quot;{rating.review}&quot;
                        </p>
                      )}
                      <div className="flex items-center text-white/30 text-xs">
                        <Calendar className="w-3 h-3 mr-1" />
                        {new Date(rating.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

          ) : (

            /* ── List view ───────────────────────────────────────────────────── */
            <div className="flex flex-col gap-2">
              {displayedRatings.map(rating => {
                const title    = getRatingTitle(rating);
                const subtitle = getRatingSubtitle(rating);
                const image    = getRatingImage(rating);
                const typeLabel = getTypeLabel(rating);

                return (
                  <div
                    key={rating.id}
                    onClick={e => handleEditRating(rating, e)}
                    className={`group flex items-center gap-4 px-4 py-3 bg-white/5 border border-l-4 ${typeAccentBorder(rating)} border-white/10 rounded-xl hover:bg-white/[0.08] hover:border-white/20 transition-all ${canEdit(rating) ? 'cursor-pointer' : ''}`}
                  >
                    {/* Thumbnail */}
                    <div className={`w-10 h-14 rounded-lg flex-shrink-0 overflow-hidden bg-gradient-to-br ${theme.cardBg} flex items-center justify-center`}>
                      {image.startsWith('http') ? (
                        <img src={image} alt={title} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-lg">{image}</span>
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs ${theme.accentText} uppercase tracking-widest font-semibold leading-none mb-1`}>
                        {typeLabel}
                      </p>
                      {getDetailHref(rating) ? (
                        <Link href={getDetailHref(rating)!} className="hover:underline decoration-white/40" onClick={e => e.stopPropagation()}>
                          <h3 className="text-white font-semibold text-sm truncate leading-tight">{title}</h3>
                        </Link>
                      ) : (
                        <h3 className="text-white font-semibold text-sm truncate leading-tight">{title}</h3>
                      )}
                      {subtitle && (
                        <p className="text-white/40 text-xs truncate">{subtitle}</p>
                      )}
                    </div>

                    {/* Rating */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                      <span className="text-white font-bold text-sm">
                        {formatRating(rating.rating, rating.ratingScale)}
                      </span>
                      <span className="text-white/35 text-xs">/ {userScale}</span>
                    </div>

                    {/* Date */}
                    <div className="text-white/30 text-xs flex-shrink-0 w-20 text-right hidden md:block">
                      {new Date(rating.createdAt).toLocaleDateString()}
                    </div>

                    {/* Actions (reveal on hover) */}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition flex-shrink-0">
                      <button
                        onClick={e => handleDeleteRating(rating.id, e)}
                        title="Delete rating"
                        className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {selectedItem && (
          <RatingModal
            isOpen={modalOpen}
            onClose={() => { setModalOpen(false); setSelectedItem(null); }}
            item={selectedItem}
            itemType={selectedItemType}
            onSubmit={handleRatingUpdate}
          />
        )}
      </div>
    </div>
  );
}
