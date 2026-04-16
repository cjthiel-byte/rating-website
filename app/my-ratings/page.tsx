"use client"

import React, { useState, useEffect, useMemo } from 'react';
import { Star, Calendar, MoreVertical, Edit2, Trash2, CheckCircle, XCircle, X } from 'lucide-react';
import Navbar from '../../components/Navbar';
import RatingModal from '../../components/RatingModal';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { fetchMovieById, Movie } from '../../lib/moviesApi';
import { fetchMusicById, MusicItem } from '../../lib/musicApi';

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
}

export default function MyRatingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [ratings, setRatings] = useState<EnrichedRating[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [musicSubFilter, setMusicSubFilter] = useState<'all' | 'artist' | 'album' | 'song'>('all');
  const [selectedItem, setSelectedItem] = useState<any>(null);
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
    return 'default';
  }, [filter]);

  const theme = themeConfig[activeTheme];

  // Get user's current rating preferences
  const userScale = session?.user?.ratingScale || '5';
  const userPrecision = session?.user?.ratingPrecision || 'whole';

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ show: true, message, type });
    setTimeout(() => {
      setToast({ show: false, message: '', type: 'success' });
    }, 3000);
  };

  // Convert rating from the scale it was created with to current user preference
  const convertRating = (originalRating: number, originalScale?: string): number => {
    const newScale = parseInt(userScale);
    const origScale = parseInt(originalScale || '5');

    // If scales match, no conversion needed
    if (origScale === newScale) {
      return originalRating;
    }

    // Convert: (rating / originalScale) * newScale
    let converted = (originalRating / origScale) * newScale;

    // Round to 1 decimal place to preserve precision
    return Math.round(converted * 10) / 10;
  };

  // Format rating for display based on precision preference
  const formatRating = (rating: number, originalScale?: string): string => {
    const converted = convertRating(rating, originalScale);

    if (userPrecision === 'whole') {
      return Math.round(converted).toString();
    } else {
      // Show with decimal, but strip .0 for whole numbers
      return converted % 1 === 0 ? converted.toFixed(0) : converted.toFixed(1);
    }
  };

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth');
    } else if (status === 'authenticated') {
      fetchRatings();
    }
  }, [status, filter]);

  // Reset music sub-filter when leaving music tab
  useEffect(() => {
    if (filter !== 'music') setMusicSubFilter('all');
  }, [filter]);

  // Client-side music sub-filter
  const displayedRatings = useMemo(() => {
    if (filter === 'music' && musicSubFilter !== 'all') {
      return ratings.filter(r => r.musicDetails?.kind === musicSubFilter);
    }
    return ratings;
  }, [ratings, filter, musicSubFilter]);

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
      const url = filter === 'all'
        ? '/api/ratings/user'
        : `/api/ratings/user?itemType=${filter}`;

      const response = await fetch(url);

      if (response.ok) {
        const data = await response.json();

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
            return rating;
          })
        );

        setRatings(enrichedRatings);
      }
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
      setModalOpen(true);
    }
  };

  const handleDeleteRating = async (ratingId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenMenuId(null);

    // Find the rating to get the title
    const rating = ratings.find(r => r.id === ratingId);
    const title = rating?.movieDetails?.title || rating?.musicDetails?.title || 'this item';

    // Show custom confirmation dialog
    setDeleteConfirm({ show: true, ratingId, title });
  };

  const confirmDelete = async () => {
    if (!deleteConfirm.ratingId) return;

    try {
      const response = await fetch(`/api/ratings/${deleteConfirm.ratingId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setRatings(ratings.filter(r => r.id !== deleteConfirm.ratingId));
        showToast('Rating deleted successfully! 🗑️', 'success');
      } else {
        showToast('Failed to delete rating. Please try again.', 'error');
      }
    } catch (error) {
      console.error('Error deleting rating:', error);
      showToast('Failed to delete rating. Please try again.', 'error');
    } finally {
      setDeleteConfirm({ show: false, ratingId: null, title: '' });
    }
  };

  const handleRatingUpdate = () => {
    setModalOpen(false);
    fetchRatings();
  };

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
      <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-green-900 to-slate-900" />
      <div className={`absolute inset-0 bg-gradient-to-br from-purple-900 via-pink-900 to-red-900 transition-opacity duration-700 ${activeTheme === 'movies' ? 'opacity-100' : 'opacity-0'}`} />
      <div className={`absolute inset-0 bg-gradient-to-br from-blue-900 via-cyan-900 to-sky-900 transition-opacity duration-700 ${activeTheme === 'music' ? 'opacity-100' : 'opacity-0'}`} />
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

      {/* Toast Notification */}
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
          {['all', 'movie', 'book', 'game', 'music', 'tvshow', 'podcast'].map((type) => (
            <button
              key={type}
              onClick={() => setFilter(type)}
              className={`px-4 py-2 rounded-lg transition ${filter === type
                  ? `${theme.activeBtnBg} text-white`
                  : 'bg-white/10 text-white/70 hover:bg-white/20'
                }`}
            >
              {type.charAt(0).toUpperCase() + type.slice(1)}
            </button>
          ))}
        </div>

        {/* Music sub-filter tabs */}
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
                {sub.charAt(0).toUpperCase() + sub.slice(1)}s
              </button>
            ))}
          </div>
        )}

        {displayedRatings.length === 0 ? (
          <div className="text-center py-16">
            <Star className="w-16 h-16 text-white/30 mx-auto mb-4" />
            <p className="text-white/60 text-lg">
              {ratings.length === 0
                ? "You haven't rated anything yet. Start exploring!"
                : `No ${musicSubFilter === 'all' ? 'music' : musicSubFilter} ratings yet.`}
            </p>
            <a href="/movies"
              className={`inline-block mt-4 px-6 py-3 ${theme.activeBtnBg} text-white rounded-xl hover:shadow-lg transition`}
            >
              Browse Movies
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
                      {((rating.itemType === 'movie' && rating.movieDetails) ||
                        (rating.itemType === 'music' && rating.musicDetails)) && (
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

                {rating.itemType === 'movie' && rating.movieDetails ? (
                  <div className={`h-64 bg-gradient-to-br ${theme.cardBg} flex items-center justify-center overflow-hidden transition-colors duration-700`}>
                    {typeof rating.movieDetails.image === 'string' && rating.movieDetails.image.startsWith('http') ? (
                      <img
                        src={rating.movieDetails.image}
                        alt={rating.movieDetails.title}
                        className="pt-4 max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-8xl">{rating.movieDetails.image}</span>
                    )}
                  </div>
                ) : rating.itemType === 'music' && rating.musicDetails ? (
                  <div className="h-64 bg-gradient-to-br from-sky-600 to-cyan-600 flex items-center justify-center overflow-hidden relative">
                    {rating.musicDetails.image.startsWith('http') ? (
                      <img
                        src={rating.musicDetails.image}
                        alt={rating.musicDetails.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      // Initials fallback for artists without artwork
                      <span className="text-white font-black text-7xl tracking-tighter select-none drop-shadow-lg">
                        {rating.musicDetails.title.split(/\s+/).map(w => w[0] ?? '').join('').toUpperCase().slice(0, 2)}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="h-64 bg-gradient-to-br from-green-600 to-emerald-600 flex items-center justify-center text-8xl">
                    {rating.itemType === 'book' ? '📚' :
                      rating.itemType === 'game' ? '🎮' :
                        rating.itemType === 'music' ? '🎵' :
                          rating.itemType === 'tvshow' ? '📺' :
                            rating.itemType === 'podcast' ? '🎙️' : '⭐'}
                  </div>
                )}

                <div className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <span className={`text-sm ${theme.accentText} capitalize`}>
                      {rating.itemType === 'music' && rating.musicDetails?.kind
                        ? rating.musicDetails.kind
                        : rating.itemType}
                    </span>
                    <div className="flex flex-col items-end">
                      <div className="flex items-center space-x-1">
                        <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                        <span className="text-white font-semibold">
                          {formatRating(rating.rating, rating.ratingScale)}
                        </span>
                        <span className="text-white/50 text-sm">/ {userScale}</span>
                      </div>
                    </div>
                  </div>

                  <h3 className="text-xl font-semibold text-white mb-2">
                    {rating.movieDetails?.title ||
                      rating.musicDetails?.title ||
                      `Item ID: ${rating.itemId}`}
                  </h3>

                  {(rating.movieDetails?.year || rating.musicDetails?.year ||
                    rating.musicDetails?.subtitle) && (
                    <p className="text-white/60 text-sm mb-3">
                      {rating.musicDetails?.subtitle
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
          itemType={filter === 'music' ? 'music' : 'movie'}
          onSubmit={handleRatingUpdate}
        />
      )}
      </div>
    </div>
  );
}