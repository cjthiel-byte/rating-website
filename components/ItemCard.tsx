"use client"

import React from 'react';
import { Star, Calendar } from 'lucide-react';

// Deterministic gradient colors per artist — safe from Tailwind purging (inline styles)
const ARTIST_GRADIENTS: [string, string][] = [
  ['#7c3aed', '#4f46e5'], // violet → indigo
  ['#0284c7', '#0369a1'], // sky → blue
  ['#059669', '#0f766e'], // emerald → teal
  ['#e11d48', '#be185d'], // rose → pink
  ['#d97706', '#c2410c'], // amber → orange
  ['#0891b2', '#0284c7'], // cyan → sky
  ['#9333ea', '#7c3aed'], // purple → violet
  ['#db2777', '#9333ea'], // pink → purple
];

function artistGradientStyle(name: string): React.CSSProperties {
  const idx = ((name.charCodeAt(0) || 0) + (name.charCodeAt(1) || 0)) % ARTIST_GRADIENTS.length;
  const [from, to] = ARTIST_GRADIENTS[idx];
  return { background: `linear-gradient(135deg, ${from}, ${to})` };
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map(w => w[0] ?? '')
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

interface ItemCardProps {
  id: number;
  title: string;
  year?: number;
  category: string;
  rating: number;
  reviews: number;
  subtitle?: string;
  duration?: string;
  image: string;
  onClick?: (id: number) => void;
  maxRating?: number;
  precision?: string;
  userRating?: number;
  userRatingScale?: string;
  isArtist?: boolean; // renders initials avatar instead of emoji
  reviewsLabel?: string; // override the reviews unit label (default: "albums" for artists, "reviews" for others)
  playButton?: React.ReactNode; // optional overlay in the image area
  playProgress?: number;        // 0–1, shows progress bar at bottom of image when > 0
  showUserBadge?: boolean;      // set false to hide the image-corner badge (ratings shown elsewhere)
  bottomContent?: React.ReactNode; // rendered at the bottom of the card body
}

export default function ItemCard({
  id,
  title,
  year,
  category,
  rating,
  reviews,
  subtitle,
  duration,
  image,
  onClick,
  maxRating = 5,
  precision = 'whole',
  userRating,
  userRatingScale,
  isArtist = false,
  reviewsLabel,
  playButton,
  playProgress,
  showUserBadge = true,
  bottomContent,
}: ItemCardProps) {
  const [imgError, setImgError] = React.useState(false);
  const displayRating = rating.toFixed(1);
  const isRated = userRating !== undefined;

  const displayUserRating = (() => {
    if (!isRated) return null;
    const origScale = parseInt(userRatingScale || String(maxRating));
    if (origScale === maxRating) return userRating;
    const converted = (userRating / origScale) * maxRating;
    return Math.round(converted * 10) / 10;
  })();

  const isHttpImage = typeof image === 'string' && image.startsWith('http') && !imgError;

  return (
    <div
      onClick={() => onClick?.(id)}
      className={`bg-white/[0.04] border rounded-2xl overflow-hidden hover:bg-white/[0.07] hover:border-white/20 transition-colors cursor-pointer ${
        isRated ? 'border-amber-400/40' : 'border-white/[0.08]'
      }`}
    >
      {/* Image / avatar area */}
      <div className="h-64 flex items-center justify-center overflow-hidden relative">
        {isHttpImage ? (
          <>
            <div
              className="absolute inset-0 bg-gradient-to-br"
              style={{ background: 'var(--card-bg, #1e293b)' }}
            />
            <img
              src={image}
              alt={title}
              className="relative pt-4 max-h-full max-w-full object-contain"
              onError={() => setImgError(true)}
            />
          </>
        ) : isArtist ? (
          // Styled initials avatar
          <div className="absolute inset-0 flex flex-col items-center justify-center" style={artistGradientStyle(title)}>
            {/* Subtle pattern overlay */}
            <div className="absolute inset-0 opacity-10"
              style={{
                backgroundImage: 'radial-gradient(circle at 20% 80%, white 1px, transparent 1px), radial-gradient(circle at 80% 20%, white 1px, transparent 1px)',
                backgroundSize: '30px 30px',
              }}
            />
            <span className="relative text-white font-black text-7xl tracking-tighter select-none drop-shadow-lg">
              {getInitials(title)}
            </span>
          </div>
        ) : (
          // Default: emoji or other placeholder
          <div className="absolute inset-0 bg-gradient-to-br from-[var(--accent-from)] to-[var(--accent-to)] flex items-center justify-center text-8xl">
            <span>{image}</span>
          </div>
        )}

        {/* User rating badge (image corner) */}
        {isRated && showUserBadge && (
          <div className="absolute bottom-2 left-2 flex items-center space-x-1 px-2.5 py-1 bg-black/70 backdrop-blur-sm rounded-full z-10">
            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            <span className="text-white font-bold text-sm">
              {displayUserRating! % 1 === 0 ? displayUserRating : displayUserRating?.toFixed(1)}
            </span>
            <span className="text-white/50 text-xs">/ {maxRating}</span>
          </div>
        )}

        {/* Play button overlay (bottom-right of image) */}
        {playButton && (
          <div className="absolute bottom-3 right-3 z-20">
            {playButton}
          </div>
        )}

        {/* Progress bar (bottom edge of image) */}
        {playProgress !== undefined && playProgress > 0 && (
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/40 z-20">
            <div
              className="h-full bg-sky-400 transition-all duration-100"
              style={{ width: `${playProgress * 100}%` }}
            />
          </div>
        )}
      </div>

      {/* Card body */}
      <div className="p-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-white/60">{category}</span>
          {year != null && year > 0 && (
            <div className="flex items-center space-x-1">
              <Calendar className="w-4 h-4 text-white/60" />
              <span className="text-sm text-white/60">{year}</span>
            </div>
          )}
        </div>
        <h3 className="text-2xl font-semibold text-white mb-1">{title}</h3>
        {subtitle && (
          <p className="text-white/60 text-sm mb-3">
            {subtitle}
            {duration && ` • ${duration}`}
          </p>
        )}
        <div className="flex items-center justify-between">
          {!isArtist && rating > 0 && (
            <div className="flex items-center space-x-1">
              <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
              <span className="text-white font-semibold text-lg">{displayRating}</span>
              <span className="text-white/50 text-sm">/ {maxRating}</span>
            </div>
          )}
          {reviews > 0 && (
            <div className="text-white/60 text-sm">
              {reviews.toLocaleString()} {reviewsLabel ?? (isArtist ? 'albums' : 'reviews')}
            </div>
          )}
        </div>
        {bottomContent && (
          <div className="mt-3 pt-3 border-t border-white/10">
            {bottomContent}
          </div>
        )}
      </div>
    </div>
  );
}
