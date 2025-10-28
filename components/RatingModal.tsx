"use client"

import React, { useState, useEffect } from 'react';
import { Star, X } from 'lucide-react';
import { useSession } from 'next-auth/react';

interface RatingModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: {
    id: number;
    title: string;
    subtitle?: string;
    year?: number;
    rating: number;
    reviews: number;
    image: string;
  } | null;
  itemType: string; // 'movie', 'book', 'game', etc.
  onSubmit?: (rating: number) => void;
}

export default function RatingModal({ isOpen, onClose, item, itemType, onSubmit }: RatingModalProps) {
  const { data: session } = useSession();
  const [userRating, setUserRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [review, setReview] = useState('');
  const [loading, setLoading] = useState(false);
  const [existingRating, setExistingRating] = useState<any>(null);

  // Fetch existing rating when modal opens
  useEffect(() => {
    if (isOpen && item && session?.user) {
      fetchExistingRating();
    }
  }, [isOpen, item, session]);

  const fetchExistingRating = async () => {
    if (!item || !session?.user) return;

    try {
      const response = await fetch(
        `/api/ratings?itemId=${item.id}&itemType=${itemType}`
      );

      if (response.ok) {
        const data = await response.json();
        if (data) {
          setExistingRating(data);
          setUserRating(data.rating);
          setReview(data.review || '');
        }
      }
    } catch (error) {
      console.error('Error fetching rating:', error);
    }
  };

  const handleSubmit = async () => {
    if (userRating === 0) return;

    if (!session?.user) {
      alert('Please log in to rate items');
      window.location.href = '/auth';
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/ratings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          itemId: item?.id,
          itemType,
          rating: userRating,
          review: review || null,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to save rating');
      }

      const savedRating = await response.json();
      setExistingRating(savedRating);
      
      if (onSubmit) {
        onSubmit(userRating);
      }

      alert(
        existingRating 
          ? 'Rating updated successfully!' 
          : 'Rating saved successfully!'
      );
      
      handleClose();
    } catch (error) {
      console.error('Error saving rating:', error);
      alert('Failed to save rating. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setUserRating(0);
    setHoverRating(0);
    setReview('');
    setExistingRating(null);
    onClose();
  };

  if (!isOpen || !item) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-gradient-to-br from-[var(--accent-from)]-800 to-[var(--accent-to)]-900 border border-white/20 rounded-2xl max-w-lg w-full p-8 relative max-h-[90vh] overflow-y-auto">
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 text-white/60 hover:text-white transition"
        >
          <X className="w-6 h-6" />
        </button>

        <div className="text-center mb-6">
          <div className="h-64 bg-gradient-to-br from-[var(--accent-from)] to-[var(--accent-to)] flex items-center justify-center text-8xl overflow-hidden">
  {typeof item.image === 'string' && item.image.startsWith('http') ? (
    <img src={item.image} alt={item.title} className="pt-4 max-h-full max-w-full object-contain" />
  ) : (
    <span>{item.image}</span>
  )}
</div>
          <h2 className="text-3xl font-bold text-white mb-2">{item.title}</h2>
          {item.subtitle && (
            <p className="text-white/70">
              {item.subtitle}
              {item.year && ` • ${item.year}`}
            </p>
          )}
        </div>

        <div className="bg-white/5 rounded-xl p-6 mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-white/80">Average Rating</span>
            <div className="flex items-center space-x-2">
              <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
              <span className="text-white font-semibold">{item.rating}</span>
            </div>
          </div>
          <p className="text-white/60 text-sm">
            Based on {item.reviews.toLocaleString()} reviews
          </p>
        </div>

        {existingRating && (
          <div className="bg-[var(--accent-from)]-500/20 border border-[var(--accent-from)]-500/50 rounded-xl p-4 mb-6">
            <p className="text-green-200 text-sm">
              You previously rated this {existingRating.rating} star{existingRating.rating !== 1 ? 's' : ''}
            </p>
          </div>
        )}

        <div className="text-center mb-6">
          <h3 className="text-white font-semibold mb-4 text-lg">
            {existingRating ? 'Update Your Rating' : 'Rate This'}
          </h3>
          <div className="flex justify-center space-x-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                onMouseEnter={() => setHoverRating(star)}
                onMouseLeave={() => setHoverRating(0)}
                onClick={() => setUserRating(star)}
                className="transition-transform hover:scale-110"
              >
                <Star
                  className={`w-12 h-12 ${
                    star <= (hoverRating || userRating)
                      ? 'text-yellow-400 fill-yellow-400'
                      : 'text-white/30'
                  }`}
                />
              </button>
            ))}
          </div>
          {userRating > 0 && (
            <p className="text-white mt-4 font-semibold">
              {userRating} star{userRating !== 1 ? 's' : ''}!
            </p>
          )}
        </div>

        {/* Optional Review */}
        <div className="mb-6">
          <label className="block text-white/80 text-sm font-medium mb-2">
            Add a review (optional)
          </label>
          <textarea
            value={review}
            onChange={(e) => setReview(e.target.value)}
            placeholder="Share your thoughts..."
            rows={4}
            className="w-full px-4 py-3 bg-white/5 border border-white/20 rounded-xl text-white placeholder-white/50 focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/50 transition resize-none"
          />
        </div>

        <button
          onClick={handleSubmit}
          disabled={userRating === 0 || loading}
          className={`w-full py-3 rounded-xl font-semibold transition ${
            userRating > 0 && !loading
              ? 'bg-gradient-to-r from-[var(--accent-from)]-500 to-[var(--accent-to)]-500 border border-white/20 text-white hover:shadow-lg hover:shadow-[var(--accent-shadow)]-500/50'
              : 'bg-white/10 text-white/40 cursor-not-allowed'
          }`}
        >
          {loading ? (
            <div className="flex items-center justify-center space-x-2">
              <div className="w-5 h-5 border-t-2 border-b-2 border-white rounded-full animate-spin"></div>
              <span>Saving...</span>
            </div>
          ) : (
            <span>{existingRating ? 'Update Rating' : 'Submit Rating'}</span>
          )}
        </button>

        {!session?.user && (
          <p className="text-center text-white/60 text-sm mt-4">
            <a href="/auth" className="text-white-400 hover:text-white-300">
              Log in
            </a>{' '}
            to save your ratings
          </p>
        )}
      </div>
    </div>
  );
}