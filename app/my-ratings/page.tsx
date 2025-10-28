"use client"

import React, { useState, useEffect } from 'react';
import { Star, Calendar, Edit2, Trash2 } from 'lucide-react';
import Navbar from '../../components/Navbar';
import RatingModal from '../../components/RatingModal';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { fetchMovieById, Movie } from '../../lib/moviesApi';

interface UserRating {
  id: string;
  itemId: string;
  itemType: string;
  rating: number;
  review: string | null;
  createdAt: string;
}

interface EnrichedRating extends UserRating {
  movieDetails?: Movie | null;
}

export default function MyRatingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [ratings, setRatings] = useState<EnrichedRating[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/auth');
    } else if (status === 'authenticated') {
      fetchRatings();
    }
  }, [status, filter]);

  const fetchRatings = async () => {
    setLoading(true);
    try {
      const url = filter === 'all' 
        ? '/api/ratings/user'
        : `/api/ratings/user?itemType=${filter}`;
      
      const response = await fetch(url);
      
      if (response.ok) {
        const data = await response.json();
        
        // Fetch movie details for each rating
        const enrichedRatings = await Promise.all(
          data.map(async (rating: UserRating) => {
            if (rating.itemType === 'movie') {
              const movieDetails = await fetchMovieById(rating.itemId);
              return { ...rating, movieDetails };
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

  const handleEditRating = (rating: EnrichedRating) => {
    if (rating.itemType === 'movie' && rating.movieDetails) {
      setSelectedItem({
        id: parseInt(rating.itemId),
        title: rating.movieDetails.title,
        subtitle: '',
        year: rating.movieDetails.year,
        rating: rating.movieDetails.rating,
        reviews: rating.movieDetails.reviews,
        image: rating.movieDetails.image,
      });
      setModalOpen(true);
    }
  };

  const handleDeleteRating = async (ratingId: string) => {
    if (!confirm('Are you sure you want to delete this rating?')) {
      return;
    }

    try {
      const response = await fetch(`/api/ratings/${ratingId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        setRatings(ratings.filter(r => r.id !== ratingId));
        alert('Rating deleted successfully!');
      } else {
        alert('Failed to delete rating');
      }
    } catch (error) {
      console.error('Error deleting rating:', error);
      alert('Failed to delete rating');
    }
  };

  const handleRatingUpdate = () => {
    setModalOpen(false);
    fetchRatings(); // Refresh the list
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-green-900 to-slate-900">
        <Navbar activePage="my-ratings" />
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-green-500"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-green-900 to-slate-900">
      <Navbar activePage="my-ratings" />

      <div className="max-w-7xl mx-auto px-6 pt-12 pb-8">
        <div className="mb-8">
          <h1 className="text-5xl font-bold text-white mb-2">My Ratings</h1>
          <p className="text-white/70 text-lg">
            You've rated {ratings.length} {ratings.length === 1 ? 'item' : 'items'}
          </p>
        </div>

        {/* Filter Buttons */}
        <div className="flex flex-wrap gap-3 mb-8">
          {['all', 'movie', 'book', 'game', 'music', 'tvshow', 'podcast'].map((type) => (
            <button
              key={type}
              onClick={() => setFilter(type)}
              className={`px-4 py-2 rounded-lg transition ${
                filter === type
                  ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white'
                  : 'bg-white/10 text-white/70 hover:bg-white/20'
              }`}
            >
              {type.charAt(0).toUpperCase() + type.slice(1)}
            </button>
          ))}
        </div>

        {/* Ratings List */}
        {ratings.length === 0 ? (
          <div className="text-center py-16">
            <Star className="w-16 h-16 text-white/30 mx-auto mb-4" />
            <p className="text-white/60 text-lg">
              You haven't rated anything yet. Start exploring!
            </p>
            
              <a href="/movies"
              className="inline-block mt-4 px-6 py-3 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-xl hover:shadow-lg hover:shadow-green-500/50 transition"
            >
              Browse Movies
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {ratings.map((rating) => (
              <div
                key={rating.id}
                className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl overflow-hidden hover:bg-white/10 transition"
              >
                {/* Image/Poster */}
                {rating.itemType === 'movie' && rating.movieDetails ? (
                  <div className="h-64 bg-gradient-to-br from[var(--accent-from)]-600 to[var(--accent-to)]-600 flex items-center justify-center overflow-hidden">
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
                    <span className="text-sm text-green-400 capitalize">
                      {rating.itemType}
                    </span>
                    <div className="flex items-center space-x-1">
                      <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                      <span className="text-white font-semibold">{rating.rating}</span>
                    </div>
                  </div>

                  <h3 className="text-xl font-semibold text-white mb-2">
                    {rating.movieDetails?.title || `Item ID: ${rating.itemId}`}
                  </h3>

                  {rating.movieDetails?.year && (
                    <p className="text-white/60 text-sm mb-3">
                      {rating.movieDetails.year}
                    </p>
                  )}

                  {rating.review && (
                    <p className="text-white/70 text-sm mb-4 line-clamp-3">
                      "{rating.review}"
                    </p>
                  )}

                  <div className="flex items-center justify-between text-white/50 text-sm mb-4">
                    <div className="flex items-center">
                      <Calendar className="w-4 h-4 mr-1" />
                      {new Date(rating.createdAt).toLocaleDateString()}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-2">
                    {rating.itemType === 'movie' && rating.movieDetails && (
                      <button
                        onClick={() => handleEditRating(rating)}
                        className="flex-1 px-4 py-2 bg-green-500/20 border border-green-500/50 text-green-400 rounded-lg hover:bg-green-500/30 transition flex items-center justify-center space-x-2"
                      >
                        <Edit2 className="w-4 h-4" />
                        <span>Edit</span>
                      </button>
                    )}
                    <button
                      onClick={() => handleDeleteRating(rating.id)}
                      className="flex-1 px-4 py-2 bg-red-500/20 border border-red-500/50 text-red-400 rounded-lg hover:bg-red-500/30 transition flex items-center justify-center space-x-2"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rating Modal for Editing */}
      {selectedItem && (
        <RatingModal
          isOpen={modalOpen}
          onClose={() => {
            setModalOpen(false);
            setSelectedItem(null);
          }}
          item={selectedItem}
          itemType="movie"
          onSubmit={handleRatingUpdate}
        />
      )}
    </div>
  );
}