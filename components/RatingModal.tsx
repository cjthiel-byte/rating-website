"use client"

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Star, X, CheckCircle, XCircle, Play, Pause, Volume2, VolumeX } from 'lucide-react';
import { useSession } from 'next-auth/react';

interface RatingModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: {
    id: number | string;
    title: string;
    subtitle?: string;
    seriesLabel?: string; // e.g. "Kingsbridge #1"
    year?: number;
    rating: number;
    tmdbRating?: number;
    reviews: number;
    image: string;
    artistHref?: string; // when set, subtitle renders as a link to the artist page
    previewUrl?: string; // 30-second iTunes audio preview
    clipUrl?: string;   // short gameplay video clip (video games)
  } | null;
  itemType: string;
  onSubmit?: (rating: number) => void;
}

interface ToastState {
  show: boolean;
  message: string;
  type: 'success' | 'error';
}

interface ExistingRating {
  id: string;
  rating: number;
  review?: string;
  ratingScale?: string;
}

export default function RatingModal({ isOpen, onClose, item, itemType, onSubmit }: RatingModalProps) {
  const { data: session } = useSession();
  const [userRating, setUserRating] = useState(-1);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [review, setReview] = useState('');
  const [loading, setLoading] = useState(false);
  const [existingRating, setExistingRating] = useState<ExistingRating | null>(null);
  const [toast, setToast] = useState<ToastState>({ show: false, message: '', type: 'success' });

  // Audio preview
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [previewProgress, setPreviewProgress] = useState(0);

  // Video clip
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isMuted, setIsMuted] = useState(true);

  // Get user's rating preferences
  const userScale = session?.user?.ratingScale || '5';
  const maxRating = parseInt(userScale);
  const useDecimals = session?.user?.ratingPrecision === 'decimal';

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ show: true, message, type });
    setTimeout(() => {
      setToast({ show: false, message: '', type: 'success' });
    }, 3000);
  };

  const stopPreview = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.ontimeupdate = null;
      audioRef.current.onended = null;
      audioRef.current = null;
    }
    setIsPlaying(false);
    setPreviewProgress(0);
  }, []);

  // Stop audio when modal closes or item changes
  useEffect(() => {
    if (!isOpen) stopPreview();
  }, [isOpen, stopPreview]);

  useEffect(() => () => stopPreview(), [stopPreview]);

  const togglePreview = () => {
    if (!item?.previewUrl) return;
    if (isPlaying) {
      stopPreview();
      return;
    }
    stopPreview();
    const audio = new Audio(item.previewUrl);
    audioRef.current = audio;
    audio.ontimeupdate = () => {
      if (audio.duration) setPreviewProgress(audio.currentTime / audio.duration);
    };
    audio.onended = () => { setIsPlaying(false); setPreviewProgress(0); };
    audio.play().catch(() => stopPreview());
    setIsPlaying(true);
    setPreviewProgress(0);
  };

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

          // Convert the rating from its original scale to current user's scale
          const originalScale = parseInt(data.ratingScale || '5');
          const currentScale = parseInt(userScale);

          let convertedRating = data.rating;

          // Only convert if scales are different
          if (originalScale !== currentScale) {
            convertedRating = (data.rating / originalScale) * currentScale;
            // Round to 1 decimal place
            convertedRating = Math.round(convertedRating * 10) / 10;
          }

          setUserRating(convertedRating);
          setReview(data.review || '');
        }
      }
    } catch (error) {
      console.error('Error fetching rating:', error);
    }
  };

  const handleSubmit = async () => {
    if (userRating < 0) return;

    if (!session?.user) {
      showToast('Please log in to rate items', 'error');
      setTimeout(() => {
        window.location.href = '/auth';
      }, 1500);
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
          ratingScale: userScale,  // Add this to save the scale used
          review: review || null,
        }),
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        console.error(`Rating save failed [${response.status}]:`, errText);
        throw new Error(errText || 'Failed to save rating');
      }

      const savedRating = await response.json();
      setExistingRating(savedRating);

      if (onSubmit) {
        onSubmit(userRating);
      }

      showToast(
        existingRating
          ? 'Rating updated successfully! 🎉'
          : 'Rating added successfully! 🎉',
        'success'
      );

      setTimeout(() => {
        handleClose();
      }, 1500);
    } catch (error) {
      console.error('Error saving rating:', error);
      showToast('Failed to save rating. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    stopPreview();
    setIsMuted(true);
    setUserRating(-1);
    setHoverRating(null);
    setReview('');
    setExistingRating(null);
    onClose();
  };

  // Handle star click for whole numbers
  const handleStarClick = (star: number) => {
    if (!useDecimals) {
      setUserRating(star);
    }
  };

  // Handle click within star for decimal ratings
  const handleStarDecimalClick = (star: number, e: React.MouseEvent<HTMLButtonElement>) => {
    if (!useDecimals) {
      setUserRating(star);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const percentage = Math.min(1, Math.max(0, clickX / rect.width));

    // Map position within star to a value, e.g. star=3 at 60% → 2.6
    const raw = (star - 1) + percentage;
    const decimalRating = Math.max(0, Math.min(maxRating, Math.round(raw * 10) / 10));
    setUserRating(decimalRating);
  };

  // Handle hover for whole numbers
  const handleStarHover = (star: number, e: React.MouseEvent<HTMLButtonElement>) => {
    if (!useDecimals) {
      setHoverRating(star);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const hoverX = e.clientX - rect.left;
    const percentage = Math.min(1, Math.max(0, hoverX / rect.width));

    const raw = (star - 1) + percentage;
    const decimalHover = Math.max(0, Math.min(maxRating, Math.round(raw * 10) / 10));
    setHoverRating(decimalHover);
  };

  // Calculate star fill percentage
  const getStarFillPercentage = (starIndex: number, rating: number) => {
    if (rating >= starIndex) return 100;
    if (rating < starIndex - 1) return 0;
    return (rating - (starIndex - 1)) * 100;
  };

  const displayRating = hoverRating !== null ? hoverRating : userRating;

  const getRatingLabel = (rating: number) => {
    const pct = rating / maxRating;
    if (pct <= 0.2) return 'Terrible';
    if (pct <= 0.4) return 'Poor';
    if (pct <= 0.55) return 'Okay';
    if (pct <= 0.7) return 'Good';
    if (pct <= 0.85) return 'Great';
    return 'Excellent';
  };

  if (!isOpen || !item) return null;

  return (
    <>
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

      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50"
        onClick={handleClose}
      >
        <div
          className="bg-[#0d0d1a] border border-white/[0.1] rounded-2xl max-w-lg w-full p-8 relative max-h-[90vh] overflow-y-auto shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={handleClose}
            className="absolute top-4 right-4 text-white/60 hover:text-white transition"
          >
            <X className="w-6 h-6" />
          </button>

          <div className="text-center mb-6">
            <div className="h-64 bg-[#0d0d1a] flex items-center justify-center text-8xl overflow-hidden relative">
              {item.clipUrl ? (
                <>
                  <video
                    ref={videoRef}
                    src={item.clipUrl}
                    className="w-full h-full object-cover"
                    muted={isMuted}
                    loop
                    autoPlay
                    playsInline
                  />
                  <button
                    onClick={() => setIsMuted(!isMuted)}
                    className="absolute bottom-2 right-2 w-8 h-8 rounded-full bg-black/60 hover:bg-black/80 flex items-center justify-center transition"
                    title={isMuted ? 'Unmute' : 'Mute'}
                  >
                    {isMuted ? (
                      <VolumeX className="w-4 h-4 text-white" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-white" />
                    )}
                  </button>
                </>
              ) : typeof item.image === 'string' && item.image.startsWith('http') ? (
                <img src={item.image} alt={item.title} className="pt-4 max-h-full max-w-full object-contain" />
              ) : (
                <span>{item.image}</span>
              )}
            </div>
            <h2 className="text-3xl font-bold text-white mb-2">{item.title}</h2>
            {item.seriesLabel && (
              <div className="flex justify-center mb-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-orange-500/20 border border-orange-500/40 text-orange-300 text-xs font-semibold rounded-full">
                  {item.seriesLabel}
                </span>
              </div>
            )}
            {item.subtitle && (
              <p className="text-white/70">
                {item.artistHref ? (
                  <a
                    href={item.artistHref}
                    className="hover:text-sky-400 hover:underline transition"
                    onClick={onClose}
                  >
                    {item.subtitle}
                  </a>
                ) : (
                  item.subtitle
                )}
                {item.year ? ` • ${item.year}` : ''}
              </p>
            )}
          </div>

          {/* Audio preview player */}
          {item.previewUrl && (
            <div className="bg-white/[0.04] border border-white/[0.06] rounded-xl px-4 py-3 mb-4 flex items-center gap-3">
              <button
                onClick={togglePreview}
                className="w-9 h-9 flex-shrink-0 rounded-full bg-amber-500 hover:bg-amber-400 flex items-center justify-center transition shadow-lg shadow-amber-500/20"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4 text-white fill-white" />
                ) : (
                  <Play className="w-4 h-4 text-white fill-white ml-0.5" />
                )}
              </button>
              <div className="flex-1 min-w-0">
                <p className="text-white/50 text-xs mb-1.5">30-second preview</p>
                <div className="h-1 bg-white/[0.08] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-100 rounded-full"
                    style={{ width: `${previewProgress * 100}%` }}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="bg-white/[0.04] border border-white/[0.06] rounded-xl p-6 mb-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-white/80">Average Rating</span>
              <div className="flex items-center space-x-2">
                <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
                <span className="text-white font-semibold">
                  {item.rating % 1 === 0 ? item.rating.toFixed(0) : item.rating.toFixed(1)}
                </span>
                <span className="text-white/50">/ {maxRating}</span>
              </div>
            </div>
            <p className="text-white/60 text-sm">
              Based on {item.reviews.toLocaleString()} reviews
            </p>
          </div>

          {existingRating && (
            <div className="bg-amber-400/10 border border-amber-400/20 rounded-xl p-4 mb-6">
              <p className="text-amber-200 text-sm">
                You previously rated this {existingRating.rating} out of {existingRating.ratingScale || '5'}
                {parseInt(existingRating.ratingScale || '5') !== maxRating && (
                  <span className="block mt-1 text-amber-300/70">
                    (converted to {userRating} out of {maxRating} for your current scale)
                  </span>
                )}
              </p>
            </div>
          )}

          <div className="text-center mb-6">
            <h3 className="text-white font-semibold mb-2 text-lg">
              {existingRating ? 'Update Your Rating' : 'Rate This'}
            </h3>

            {/* Extension zones + stars row */}
            <div className={`flex justify-center items-center ${maxRating === 10 ? 'gap-x-1' : 'gap-x-2'}`}>
              {/* Left extension — drag past first star for 0 */}
              <div
                className="w-6 self-stretch cursor-pointer flex-shrink-0"
                onMouseEnter={() => setHoverRating(0)}
                onMouseLeave={() => setHoverRating(null)}
                onClick={() => setUserRating(0)}
              />

              {Array.from({ length: maxRating }, (_, i) => i + 1).map((star) => {
                const fillPercentage = getStarFillPercentage(star, Math.max(0, displayRating));

                return (
                  <button
                    key={star}
                    onMouseEnter={(e) => handleStarHover(star, e)}
                    onMouseMove={(e) => handleStarHover(star, e)}
                    onMouseLeave={() => setHoverRating(null)}
                    onClick={(e) => handleStarDecimalClick(star, e)}
                    className="transition-transform hover:scale-110 relative"
                  >
                    <Star className={`w-${maxRating === 10 ? '10' : '12'} h-${maxRating === 10 ? '10' : '12'} text-white/30`} />

                    <div
                      className="absolute inset-0 overflow-hidden"
                      style={{ clipPath: `inset(0 ${100 - fillPercentage}% 0 0)` }}
                    >
                      <Star className={`w-${maxRating === 10 ? '10' : '12'} h-${maxRating === 10 ? '10' : '12'} text-amber-400 fill-amber-400`} />
                    </div>
                  </button>
                );
              })}

              {/* Right extension — drag past last star for max */}
              <div
                className="w-6 self-stretch cursor-pointer flex-shrink-0"
                onMouseEnter={() => setHoverRating(maxRating)}
                onMouseLeave={() => setHoverRating(null)}
                onClick={() => setUserRating(maxRating)}
              />
            </div>

            <div className="mt-4 h-16 flex flex-col items-center justify-center">
              {displayRating >= 0 ? (
                <>
                  <p className="text-4xl font-bold text-white leading-none">
                    {useDecimals ? displayRating.toFixed(1) : displayRating}
                    <span className="text-white/40 text-xl font-normal"> / {maxRating}</span>
                  </p>
                  <p className="text-white/60 text-sm mt-1">{getRatingLabel(displayRating)}</p>
                </>
              ) : (
                <p className="text-white/30 text-sm">Hover over a star to preview</p>
              )}
            </div>
          </div>

          <div className="mb-6">
            <label className="block text-white/80 text-sm font-medium mb-2">
              Add a review (optional)
            </label>
            <textarea
              value={review}
              onChange={(e) => setReview(e.target.value)}
              placeholder="Share your thoughts..."
              rows={4}
              className="w-full px-4 py-3 bg-white/[0.05] border border-white/[0.1] rounded-xl text-white placeholder-white/30 focus:outline-none focus:border-amber-400/50 focus:ring-1 focus:ring-amber-400/20 transition resize-none"
            />
          </div>

          <button
            onClick={handleSubmit}
            disabled={userRating < 0 || loading}
            className={`w-full py-3 rounded-xl font-semibold transition ${userRating >= 0 && !loading
                ? 'bg-amber-500 hover:bg-amber-400 text-white shadow-lg shadow-amber-500/20'
                : 'bg-white/[0.06] text-white/30 cursor-not-allowed'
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
    </>
  );
}