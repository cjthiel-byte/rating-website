"use client"

import React, { useState } from 'react';
import { Star, Search, ArrowRight, Award } from 'lucide-react';
import Link from 'next/link';
import Navbar from '../components/Navbar';
import { useRouter } from 'next/navigation';

export default function RatingHomePage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/movies?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const categories = [
    { name: 'Movies', icon: '🎬', href: '/movies' },
    { name: 'TV Shows', icon: '📺', href: '/tv' },
    { name: 'Music', icon: '🎵', href: '/music' },
    { name: 'Podcasts', icon: '🎙️', href: '/podcasts' },
    { name: 'Books', icon: '📚', href: '/books' },
    { name: 'Video Games', icon: '🎮', href: '/video-games' },
  ];

  return (
    <div className="min-h-screen bg-[#080810]">
      <Navbar activePage="home" />

      {/* Hero */}
      <div className="max-w-7xl mx-auto px-6 pt-24 pb-20">
        <div className="text-center space-y-8">
          <div className="space-y-5">
            {/* Overline */}
            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-amber-400/10 border border-amber-400/20 rounded-full">
              <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              <span className="text-amber-400 text-sm font-medium tracking-wide">Your personal rating tracker</span>
            </div>

            <h1 className="text-6xl md:text-7xl font-bold text-white leading-[1.1] tracking-tight">
              Discover & Rate
              <br />
              <span className="bg-gradient-to-r from-amber-400 to-amber-200 bg-clip-text text-transparent">
                Everything
              </span>
            </h1>
            <p className="text-lg text-white/50 max-w-xl mx-auto leading-relaxed">
              Track movies, TV shows, music, books, games, and podcasts — all in one place.
            </p>
          </div>

          {/* Search */}
          <div className="max-w-2xl mx-auto">
            <form onSubmit={handleSearch} className="relative">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-white/30 w-5 h-5" />
              <input
                type="text"
                placeholder="Search movies, books, games, music..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-14 pr-36 py-4 bg-white/[0.05] border border-white/[0.1] rounded-xl text-white placeholder-white/30 text-base focus:outline-none focus:border-amber-400/50 focus:ring-1 focus:ring-amber-400/30 transition"
              />
              <button
                type="submit"
                className="absolute right-2 top-1/2 -translate-y-1/2 px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-white font-medium rounded-lg transition flex items-center gap-2 shadow-lg shadow-amber-500/20"
              >
                <span>Search</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Categories */}
      <div className="max-w-7xl mx-auto px-6 py-16 border-t border-white/[0.06]">
        <h2 className="text-xl font-semibold text-white/70 mb-8 tracking-wide uppercase text-sm">Browse by category</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {categories.map((cat) => (
            <Link
              key={cat.name}
              href={cat.href}
              className="bg-white/[0.04] border border-white/[0.08] rounded-xl p-5 hover:bg-white/[0.08] hover:border-white/[0.14] transition-colors cursor-pointer text-center group"
            >
              <div className="text-4xl mb-3">{cat.icon}</div>
              <div className="text-sm font-semibold text-white/80 group-hover:text-white transition-colors">{cat.name}</div>
            </Link>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div className="max-w-7xl mx-auto px-6 py-16">
        <div className="relative bg-white/[0.03] border border-white/[0.08] rounded-2xl p-12 text-center overflow-hidden">
          {/* Subtle amber glow */}
          <div className="absolute inset-0 bg-gradient-to-br from-amber-500/[0.04] to-transparent pointer-events-none rounded-2xl" />
          <div className="relative">
            <Award className="w-12 h-12 text-amber-400 mx-auto mb-5 opacity-90" />
            <h2 className="text-3xl font-bold text-white mb-3">Start Rating Today</h2>
            <p className="text-white/50 text-base mb-8 max-w-md mx-auto">
              Build your personal collection of ratings and reviews. Your opinion, your library.
            </p>
            <Link
              href="/auth"
              className="inline-flex items-center gap-2 px-7 py-3.5 bg-amber-500 hover:bg-amber-400 text-white font-semibold rounded-xl transition shadow-lg shadow-amber-500/20"
            >
              Create Free Account
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-white/[0.06] mt-8">
        <div className="max-w-7xl mx-auto px-6 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
            <div>
              <h4 className="text-white/70 font-semibold mb-4 text-sm uppercase tracking-wide">Company</h4>
              <div className="space-y-2">
                <a href="#" className="block text-white/40 text-sm hover:text-white/70 transition">About Us</a>
                <a href="#" className="block text-white/40 text-sm hover:text-white/70 transition">Careers</a>
                <a href="#" className="block text-white/40 text-sm hover:text-white/70 transition">Press</a>
              </div>
            </div>
            <div>
              <h4 className="text-white/70 font-semibold mb-4 text-sm uppercase tracking-wide">Resources</h4>
              <div className="space-y-2">
                <a href="#" className="block text-white/40 text-sm hover:text-white/70 transition">Blog</a>
                <a href="#" className="block text-white/40 text-sm hover:text-white/70 transition">Help Center</a>
                <a href="#" className="block text-white/40 text-sm hover:text-white/70 transition">Guidelines</a>
              </div>
            </div>
            <div>
              <h4 className="text-white/70 font-semibold mb-4 text-sm uppercase tracking-wide">Legal</h4>
              <div className="space-y-2">
                <a href="#" className="block text-white/40 text-sm hover:text-white/70 transition">Terms</a>
                <a href="#" className="block text-white/40 text-sm hover:text-white/70 transition">Privacy</a>
                <a href="#" className="block text-white/40 text-sm hover:text-white/70 transition">Cookies</a>
              </div>
            </div>
            <div>
              <h4 className="text-white/70 font-semibold mb-4 text-sm uppercase tracking-wide">Connect</h4>
              <div className="space-y-2">
                <a href="#" className="block text-white/40 text-sm hover:text-white/70 transition">Twitter</a>
                <a href="#" className="block text-white/40 text-sm hover:text-white/70 transition">Instagram</a>
              </div>
            </div>
          </div>
          <div className="border-t border-white/[0.06] pt-8 text-center">
            <p className="text-white/30 text-sm">© 2025 RateIt. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
