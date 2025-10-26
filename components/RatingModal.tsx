"use client";

import React, { useState, useEffect, useRef } from "react";
import { Star, X } from "lucide-react";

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
  onSubmit: (rating: number) => void;
}

export default function RatingModal({
  isOpen,
  onClose,
  item,
  onSubmit,
}: RatingModalProps) {
  const [userRating, setUserRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const modalRef = useRef<HTMLDivElement>(null);

  // Handle click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        handleClose();
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  if (!isOpen || !item) return null;

  const handleSubmit = () => {
    if (userRating > 0) {
      onSubmit(userRating);
      setUserRating(0);
      setHoverRating(0);
      onClose();
    }
  };

  const handleClose = () => {
    setUserRating(0);
    setHoverRating(0);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div
        ref={modalRef}
        className="bg-gradient-to-br from--[var(--accent-to)] to-[var(--accent-from)] border border-white/20 rounded-2xl max-w-lg w-full p-8 relative"
      >
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 text-white/60 hover:text-white transition"
        >
          <X className="w-6 h-6" />
        </button>

        <div className="text-center mb-6">
          <div className="w-24 sm:w-32 md:w-48 h-auto mx-auto object-cover">
            {typeof item.image === "string" && item.image.startsWith("http") ? (
              <img
                src={item.image}
                alt={item.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <span>{item.image}</span>
            )}
          </div>
          <h2 className="pt-6 text-3xl font-bold text-white mb-2">{item.title}</h2>
          {item.subtitle && (
            <p className="text-white/70">
              {item.subtitle}
              {item.year && ` • ${item.year}`}
            </p>
          )}
        </div>

        <div className="bg-white/5 rounded-xl p-6 mb-6">
          <div className="flex items-center justify-between mb-2">
            <span className="text-white/80">Current Rating</span>
            <div className="flex items-center space-x-2">
              <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
              <span className="text-white font-semibold">{item.rating}</span>
            </div>
          </div>
          <p className="text-white/60 text-sm">
            Based on {item.reviews.toLocaleString()} reviews
          </p>
        </div>

        <div className="text-center mb-6">
          <h3 className="text-white font-semibold mb-4 text-lg">Your Rating</h3>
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
                      ? "text-yellow-400 fill-yellow-400"
                      : "text-white/30"
                  }`}
                />
              </button>
            ))}
          </div>
          {userRating > 0 && (
            <p className="text-[var(--accent-from)] mt-4 font-semibold text-white">
              You rated this {userRating} star{userRating !== 1 ? "s" : ""}!
            </p>
          )}
        </div>

        <button
          onClick={handleSubmit}
          disabled={userRating === 0}
          className={`w-full py-3 rounded-xl font-semibold border border-white transition ${
            userRating > 0
              ? "bg-gradient-to-r from-[var(--accent-from)] to-[var(--accent-to)] text-white hover:shadow-lg hover:shadow-[var(--accent-shadow)]"
              : "bg-white/10 text-white/40 cursor-not-allowed"
          }`}
        >
          Submit Rating
        </button>
      </div>
    </div>
  );
}
