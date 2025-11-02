"use client"

import React from 'react';
import { Star, Calendar } from 'lucide-react';

interface ItemCardProps {
  id: number;
  title: string;
  year: number;
  category: string;
  rating: number;
  reviews: number;
  subtitle?: string;
  duration?: string;
  image: string;
  onClick?: (id: number) => void;
  maxRating?: number; // Add this to show "X / 5" or "X / 10"
  precision?: string; // 'whole' or 'decimal'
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
}: ItemCardProps) {
  // Always show rating to 1 decimal place for TMDB average
  const displayRating = rating.toFixed(1);

  return (
    <div
      onClick={() => onClick?.(id)}
      className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl overflow-hidden hover:scale-105 transition cursor-pointer"
    >
      <div className="h-64 bg-gradient-to-br from-[var(--accent-from)] to-[var(--accent-to)] flex items-center justify-center text-8xl overflow-hidden">
        {typeof image === 'string' && image.startsWith('http') ? (
          <img src={image} alt={title} className="pt-4 max-h-full max-w-full object-contain" />
        ) : (
          <span>{image}</span>
        )}
      </div>
      <div className="p-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-white/60">{category}</span>
          <div className="flex items-center space-x-1">
            <Calendar className="w-4 h-4 text-white/60" />
            <span className="text-sm text-white/60">{year}</span>
          </div>
        </div>
        <h3 className="text-2xl font-semibold text-white mb-1">{title}</h3>
        {subtitle && (
          <p className="text-white/60 text-sm mb-3">
            {subtitle}
            {duration && ` • ${duration}`}
          </p>
        )}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-1">
            <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
            <span className="text-white font-semibold text-lg">{displayRating}</span>
            <span className="text-white/50 text-sm">/ {maxRating}</span>
          </div>
          <div className="text-white/60 text-sm">{reviews.toLocaleString()} reviews</div>
        </div>
      </div>
    </div>
  );
}