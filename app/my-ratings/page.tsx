"use client"

import React, { useState, useEffect, useMemo } from 'react';
import { Star, Calendar, MoreVertical, Edit2, Trash2, CheckCircle, XCircle, X } from 'lucide-react';
import Navbar from '../../components/Navbar';
import RatingModal from '../../components/RatingModal';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { fetchMovieById, Movie } from '../../lib/moviesApi';
import { fetchMusicById, MusicItem } from '../../lib/musicApi';
import { fetchTVRatingDetails, TVRatingDetails } from '../../lib/tvApi';
import { fetchBookRatingDetails, BookRatingDetails } from '../../lib/booksApi';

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
}

const TV_TYPES = ['tv-show', 'tv-season', 'tv-episode'];
const BOOK_TYPES = ['book', 'book-author', 'book-series'];

export default function MyRatingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [ratings, setRatings] = useState<EnrichedRating[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [musicSubFilter, setMusicSubFilter] = useState<'all' | 'artist' | 'album' | 'song'>('all');
  const [tvSubFilter, setTvSubFilter] = useState<'all' | 'tv-show' | 'tv-season' | 'tv-episode'>('all');
  const [bookSubFilter, setBookSubFilter] = useState<'all' | 'book' | 'book-author' | 'book-series'>('all');
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [selectedItemType, setSelectedItemType] = useState<string>('movie');
  const [modalOpen, setModalOpen] = useState(false);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ show: boolean; ratingId: string | null; title: string }>({
    show: false,
    ratingId: null,
    title: ''
  });
  const [toast, setToast] = useState<{ show: boolean; message: string; type: 'success' | 'error' }>({
    show: false,
    message: '',
    type: 'success'
  });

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
    return 'default';
  }, [filter]);

  const theme = themeConfig[activeTheme];

  const userScale = session?.user?.ratingScale || '5';
  const userPrecision = session?.user?.ratingPrecision || 'whole';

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

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth');
    } else if (status === 'authenticated') {
      fetchRatings();
    }
  }, [status, filter]);

  useEffect(() => {
    if (filter !== 'music') setMusicSubFilter('all');
    if (filter !== 'tv') setTvSubFilter('all');
    if (filter !== 'book') setBookSubFilter('all');
  }, [filter]);

  const displayedRatings = useMemo(() => {
    let base = ratings;
    if (filter === 'music' && musicSubFilter !== 'all') {
      base = ratings.filter(r => r.musicDetails?.kind === musicSubFilter);
    }
    if (filter === 'tv' && tvSubFilter !== 'all') {
      base = ratings.filter(r => r.itemType === tvSubFilter);
    }
    if (filter === 'book' && bookSubFilter !== 'all') {
      base = ratings.filter(r => r.itemType === bookSubFilter);
    }
    return base;
  }, [ratings, filter, musicSubFilter, tvSubFilter, bookSubFilter]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest('.menu-button') && !target.closest('.menu-dropdown')) {
        setOpenMenuId(null);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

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

      if (filter === 'tv') {
        data = data.filter(r => TV_TYPES.includes(r.itemType));
      } else if (filter === 'book') {
        data = data.filter(r => BOOK_TYPES.includes(r.itemType));
      }

      const enrichedRatings = await Promise.all(
        data.map(async (rating: UserRating) => {
          if (rating.itemType === 'movie') {
            const movieDetails = await fetchMovieById(rating.itemId, userScale, userPrecision);
            return { ...rating, movieDetails };
          }
          if (rating.itemType === 'music') {
            const musicDetails = await fetchMusicById(rating.itemId);
            return { ...rating, musicDetails };
          }
          if (TV_TYPES.includes(rating.itemType)) {
            const tvDetails = await fetchTVRatingDetails(rating.itemId, rating.itemType);
            return { ...rating, tvDetails };
          }
          if (BOOK_TYPES.includes(rating.itemType)) {
            const bookDetails = await fetchBookRatingDetails(rating.itemId, rating.itemType);
            return { ...rating, bookDetails };
          }
          return rating;
        })
      );

      setRatings(enrichedRatings);
    } catch (error) {
      console.error('Error fetching ratings:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleMenu = (ratingId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenMenuId(openMenuId === ratingId ? null : ratingId);
  };

  const handleEditRating = (rating: EnrichedRating, e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenMenuId(null);

    if (rating.itemType === 'movie' && rating.movieDetails) {
      setSelectedItem({
        id: parseInt(rating.itemId),
        title: rating.movieDetails.title,
        subtitle: '',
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
    }
  };

  const handleDeleteRating = async (ratingId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenMenuId(null);
    const rating = ratings.find(r => r.id === ratingId);
    const title =
      rating?.movieDetails?.title ||
      rating?.musicDetails?.title ||
      rating?.tvDetails?.title ||
      rating?.bookDetails?.title ||
      'this item';
    setDeleteConfirm({ show: true, ratingId, title });
  };

  const confirmDelete = async () => {
    if (!deleteConfirm.ratingId) return;
    try {
      const response = await fetch(`/api/ratings/${deleteConfirm.ratingId}`, { method: 'DELETE' });
      if (response.ok) {
        setRatings(ratings.filter(r => r.id !== deleteConfirm.ratingId));
        showToast('Rating deleted successfully!', 'success');
      } else {
        showToast('Failed to delete rating. Please try again.', 'error');
      }
    } catch {
      showToast('Failed to delete rating. Please try again.', 'error');
    } finally {
      setDeleteConfirm({ show: false, ratingId: null, title: '' });
    }
  };

  const handleRatingUpdate = () => {
    setModalOpen(false);
    fetchRatings();
  };

  const tvKindLabel = (itemType: string) => {
    if (itemType === 'tv-show') return 'Show';
    if (itemType === 'tv-season') return 'Season';
    if (itemType === 'tv-episode') return 'Episode';
    return itemType;
  };

  const bookKindLabel = (itemType: string) => {
    if (itemType === 'book') return 'Book';
    if (itemType === 'book-author') return 'Author';
    if (itemType === 'book-series') return 'Series';
    return itemType;
  };

  const canEdit = (rating: EnrichedRating) =>
    (rating.itemType === 'movie' && !!rating.movieDetails) ||
    (rating.itemType === 'music' && !!rating.musicDetails) ||
    (TV_TYPES.includes(rating.itemType) && !!rating.tvDetails) ||
    (BOOK_TYPES.includes(rating.itemType) && !!rating.bookDetails);

  if (status === 'loading' || loading) {
    return (
      <div className={`min-h-screen bg-gradient-to-br ${theme.bg}`}>
        <Navbar activePage="my-ratings" />
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className={`inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 ${theme.spinnerColor}`} />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen relative">
      {/* Animated background layers */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-green-900 to-slate-900" />
      <div className={`absolute inset-0 bg-gradient-to-br from-purple-900 via-pink-900 to-red-900 transition-opacity duration-700 ${activeTheme === 'movies' ? 'opacity-100' : 'opacity-0'}`} />
      <div className={`absolute inset-0 bg-gradient-to-br from-blue-900 via-cyan-900 to-sky-900 transition-opacity duration-700 ${activeTheme === 'music' ? 'opacity-100' : 'opacity-0'}`} />
      <div className={`absolute inset-0 bg-gradient-to-br from-violet-900 via-purple-900 to-indigo-900 transition-opacity duration-700 ${activeTheme === 'tv' ? 'opacity-100' : 'opacity-0'}`} />
      <div className={`absolute inset-0 bg-gradient-to-br from-orange-900 via-amber-900 to-yellow-900 transition-opacity duration-700 ${activeTheme === 'books' ? 'opacity-100' : 'opacity-0'}`} />

      <div className="relative z-10">
        <Navbar activePage="my-ratings" />

        {/* Delete Confirmation Modal */}
        {deleteConfirm.show && (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-gradient-to-br from-slate-800 to-slate-900 border border-white/20 rounded-2xl max-w-md w-full p-8">
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Trash2 className="w-8 h-8 text-red-400" />
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">Delete Rating?</h3>
                <p className="text-white/70">
                  Are you sure you want to delete your rating for{' '}
                  <span className="text-white font-semibold">{deleteConfirm.title}</span>?
                </p>
                <p className="text-white/50 text-sm mt-2">This action cannot be undone.</p>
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
          <div className="fixed top-6 right-6 z-[100] animate-slideIn">
            <div className={`
              flex items-center space-x-3 px-6 py-4 rounded-xl shadow-2xl backdrop-blur-lg border
              ${toast.type === 'success'
                ? 'bg-green-500/20 border-green-500/50 text-green-200'
                : 'bg-red-500/20 border-red-500/50 text-red-200'
              }
              min-w-[300px] max-w-md
            `}>
              {toast.type === 'success' ? (
                <CheckCircle className="w-6 h-6 flex-shrink-0" />
              ) : (
                <XCircle className="w-6 h-6 flex-shrink-0" />
              )}
              <p className="flex-1 font-medium">{toast.message}</p>
              <button
                onClick={() => setToast({ show: false, message: '', type: 'success' })}
                className="text-white/60 hover:text-white transition flex-shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        <div className="max-w-7xl mx-auto px-6 pt-12 pb-8">
          <div className="mb-8">
            <h1 className="text-5xl font-bold text-white mb-2">My Ratings</h1>
            <p className="text-white/70 text-lg">
              You've rated {ratings.length} {ratings.length === 1 ? 'item' : 'items'}
            </p>
            <p className="text-white/50 text-sm mt-1">
              Showing ratings in your preferred {userScale}-star scale ({userPrecision === 'decimal' ? 'with decimals' : 'whole numbers'})
            </p>
          </div>

          {/* Primary filter tabs */}
          <div className="flex flex-wrap gap-3 mb-3">
            {[
              { key: 'all', label: 'All' },
              { key: 'movie', label: 'Movies' },
              { key: 'music', label: 'Music' },
              { key: 'tv', label: 'TV Shows' },
              { key: 'book', label: 'Books' },
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`px-4 py-2 rounded-lg transition ${
                  filter === key
                    ? `${theme.activeBtnBg} text-white`
                    : 'bg-white/10 text-white/70 hover:bg-white/20'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Music sub-filter */}
          {filter === 'music' && (
            <div className="flex gap-2 mb-8 pl-1">
              {(['all', 'artist', 'album', 'song'] as const).map((sub) => (
                <button
                  key={sub}
                  onClick={() => setMusicSubFilter(sub)}
                  className={`px-3 py-1.5 rounded-lg text-sm transition ${
                    musicSubFilter === sub
                      ? 'bg-sky-500/30 text-sky-300 border border-sky-500/50'
                      : 'bg-white/5 text-white/50 hover:bg-white/10 hover:text-white/70 border border-transparent'
                  }`}
                >
                  {sub === 'all' ? 'All' : sub.charAt(0).toUpperCase() + sub.slice(1) + 's'}
                </button>
              ))}
            </div>
          )}

          {/* TV sub-filter */}
          {filter === 'tv' && (
            <div className="flex gap-2 mb-8 pl-1">
              {([
                { key: 'all', label: 'All' },
                { key: 'tv-show', label: 'Shows' },
                { key: 'tv-season', label: 'Seasons' },
                { key: 'tv-episode', label: 'Episodes' },
              ] as const).map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setTvSubFilter(key)}
                  className={`px-3 py-1.5 rounded-lg text-sm transition ${
                    tvSubFilter === key
                      ? 'bg-violet-500/30 text-violet-300 border border-violet-500/50'
                      : 'bg-white/5 text-white/50 hover:bg-white/10 hover:text-white/70 border border-transparent'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* Books sub-filter */}
          {filter === 'book' && (
            <div className="flex gap-2 mb-8 pl-1">
              {([
                { key: 'all', label: 'All' },
                { key: 'book', label: 'Books' },
                { key: 'book-author', label: 'Authors' },
                { key: 'book-series', label: 'Series' },
              ] as const).map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setBookSubFilter(key)}
                  className={`px-3 py-1.5 rounded-lg text-sm transition ${
                    bookSubFilter === key
                      ? 'bg-orange-500/30 text-orange-300 border border-orange-500/50'
                      : 'bg-white/5 text-white/50 hover:bg-white/10 hover:text-white/70 border border-transparent'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {/* No sub-filter spacer */}
          {filter !== 'music' && filter !== 'tv' && filter !== 'book' && (
            <div className="mb-8" />
          )}

          {displayedRatings.length === 0 ? (
            <div className="text-center py-16">
              <Star className="w-16 h-16 text-white/30 mx-auto mb-4" />
              <p className="text-white/60 text-lg">
                {ratings.length === 0
                  ? "You haven't rated anything yet. Start exploring!"
                  : `No ${filter === 'book' ? 'book' : filter === 'tv' ? 'TV' : filter} ratings yet.`}
              </p>
              <a
                href={filter === 'book' ? '/books' : filter === 'tv' ? '/tv' : '/movies'}
                className={`inline-block mt-4 px-6 py-3 ${theme.activeBtnBg} text-white rounded-xl hover:shadow-lg transition`}
              >
                {filter === 'book' ? 'Browse Books' : filter === 'tv' ? 'Browse TV Shows' : 'Browse Movies'}
              </a>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayedRatings.map((rating) => (
                <div
                  key={rating.id}
                  className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl overflow-hidden hover:bg-white/10 transition relative"
                >
                  <div className="absolute top-4 right-4 z-10">
                    <button
                      onClick={(e) => toggleMenu(rating.id, e)}
                      className="menu-button p-2 bg-black/50 backdrop-blur-sm rounded-full hover:bg-black/70 transition"
                    >
                      <MoreVertical className="w-5 h-5 text-white" />
                    </button>

                    {openMenuId === rating.id && (
                      <div className="menu-dropdown absolute top-12 right-0 bg-white/10 backdrop-blur-lg border border-white/20 rounded-xl overflow-hidden shadow-lg min-w-[150px]">
                        {canEdit(rating) && (
                          <button
                            onClick={(e) => handleEditRating(rating, e)}
                            className="w-full px-4 py-3 text-left text-white hover:bg-white/10 transition flex items-center space-x-2"
                          >
                            <Edit2 className="w-4 h-4" />
                            <span>Edit Rating</span>
                          </button>
                        )}
                        <button
                          onClick={(e) => handleDeleteRating(rating.id, e)}
                          className="w-full px-4 py-3 text-left text-red-400 hover:bg-red-500/10 transition flex items-center space-x-2"
                        >
                          <Trash2 className="w-4 h-4" />
                          <span>Delete</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Card image */}
                  {rating.itemType === 'movie' && rating.movieDetails ? (
                    <div className={`h-64 bg-gradient-to-br ${theme.cardBg} flex items-center justify-center overflow-hidden transition-colors duration-700`}>
                      {typeof rating.movieDetails.image === 'string' && rating.movieDetails.image.startsWith('http') ? (
                        <img src={rating.movieDetails.image} alt={rating.movieDetails.title} className="pt-4 max-h-full max-w-full object-contain" />
                      ) : (
                        <span className="text-8xl">{rating.movieDetails.image}</span>
                      )}
                    </div>
                  ) : rating.itemType === 'music' && rating.musicDetails ? (
                    <div className="h-64 bg-gradient-to-br from-sky-600 to-cyan-600 flex items-center justify-center overflow-hidden relative">
                      {rating.musicDetails.image.startsWith('http') ? (
                        <img src={rating.musicDetails.image} alt={rating.musicDetails.title} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-white font-black text-7xl tracking-tighter select-none drop-shadow-lg">
                          {rating.musicDetails.title.split(/\s+/).map(w => w[0] ?? '').join('').toUpperCase().slice(0, 2)}
                        </span>
                      )}
                    </div>
                  ) : TV_TYPES.includes(rating.itemType) && rating.tvDetails ? (
                    <div className="h-64 bg-gradient-to-br from-violet-600 to-purple-600 flex items-center justify-center overflow-hidden">
                      {rating.tvDetails.image.startsWith('http') ? (
                        <img src={rating.tvDetails.image} alt={rating.tvDetails.title} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-8xl">📺</span>
                      )}
                    </div>
                  ) : BOOK_TYPES.includes(rating.itemType) && rating.bookDetails ? (
                    <div className="h-64 bg-gradient-to-br from-orange-700 to-amber-700 flex items-center justify-center overflow-hidden">
                      {rating.bookDetails.image.startsWith('http') ? (
                        <img
                          src={rating.bookDetails.image}
                          alt={rating.bookDetails.title}
                          className={
                            rating.itemType === 'book'
                              ? 'pt-4 max-h-full max-w-full object-contain'
                              : 'w-full h-full object-cover'
                          }
                        />
                      ) : rating.itemType === 'book-author' ? (
                        <span className="text-white font-black text-7xl tracking-tighter select-none drop-shadow-lg">
                          {rating.bookDetails.title.split(/\s+/).map(w => w[0] ?? '').join('').toUpperCase().slice(0, 2)}
                        </span>
                      ) : rating.itemType === 'book-series' ? (
                        <span className="text-8xl">📚</span>
                      ) : (
                        <span className="text-8xl">📚</span>
                      )}
                    </div>
                  ) : (
                    <div className="h-64 bg-gradient-to-br from-slate-600 to-slate-700 flex items-center justify-center text-8xl">
                      ⭐
                    </div>
                  )}

                  {/* Card body */}
                  <div className="p-6">
                    <div className="flex items-center justify-between mb-4">
                      <span className={`text-sm ${theme.accentText} capitalize`}>
                        {TV_TYPES.includes(rating.itemType)
                          ? tvKindLabel(rating.itemType)
                          : BOOK_TYPES.includes(rating.itemType)
                          ? bookKindLabel(rating.itemType)
                          : rating.itemType === 'music' && rating.musicDetails?.kind
                          ? rating.musicDetails.kind
                          : rating.itemType}
                      </span>
                      <div className="flex items-center space-x-1">
                        <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                        <span className="text-white font-semibold">
                          {formatRating(rating.rating, rating.ratingScale)}
                        </span>
                        <span className="text-white/50 text-sm">/ {userScale}</span>
                      </div>
                    </div>

                    <h3 className="text-xl font-semibold text-white mb-2">
                      {rating.movieDetails?.title ||
                        rating.musicDetails?.title ||
                        rating.tvDetails?.title ||
                        rating.bookDetails?.title ||
                        `Item ID: ${rating.itemId}`}
                    </h3>

                    {/* Subtitle row */}
                    {(rating.movieDetails?.year ||
                      rating.musicDetails?.subtitle ||
                      rating.musicDetails?.year ||
                      rating.tvDetails?.subtitle ||
                      rating.bookDetails?.subtitle ||
                      rating.bookDetails?.year) && (
                      <p className="text-white/60 text-sm mb-3">
                        {rating.tvDetails?.subtitle
                          ? rating.tvDetails.subtitle
                          : rating.bookDetails?.subtitle
                          ? `${rating.bookDetails.subtitle}${rating.bookDetails.year ? ` • ${rating.bookDetails.year}` : ''}`
                          : rating.musicDetails?.subtitle
                          ? `${rating.musicDetails.subtitle}${rating.musicDetails.year ? ` • ${rating.musicDetails.year}` : ''}`
                          : rating.movieDetails?.year}
                      </p>
                    )}

                    {rating.review && (
                      <p className="text-white/70 text-sm mb-4 line-clamp-3">
                        "{rating.review}"
                      </p>
                    )}

                    <div className="flex items-center text-white/50 text-sm">
                      <Calendar className="w-4 h-4 mr-1" />
                      {new Date(rating.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {selectedItem && (
          <RatingModal
            isOpen={modalOpen}
            onClose={() => {
              setModalOpen(false);
              setSelectedItem(null);
            }}
            item={selectedItem}
            itemType={selectedItemType}
            onSubmit={handleRatingUpdate}
          />
        )}
      </div>
    </div>
  );
}
