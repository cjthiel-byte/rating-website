"use client"

import Navbar from '../components/Navbar';
import React, { useState } from 'react';
import { Star, TrendingUp, Users, Search, ArrowRight, Award, BarChart3, Menu, X } from 'lucide-react';

export default function HomePage() {
   const [searchQuery, setSearchQuery] = useState('');
  const [hoveredCard, setHoveredCard] = useState<number | null>(null);

  const categories = [
    { name: 'Movies', icon: '🎬', href: '/movies'},
    { name: 'Books', icon: '📚', href: '/books'},
    { name: 'Video Games', icon: '🎮' , href: '/'},
    { name: 'Music', icon: '🎵' , href: '/'},
    { name: 'TV Shows', icon: '📺', href: '/'},
    { name: 'Podcasts', icon: '🎙️', href: '/'}
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-green-900 to-slate-900">
      {/* Navigation */}
      <Navbar activePage="home" />

      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-6 pt-20 pb-16">
        <div className="text-center space-y-8">
          <div className="space-y-4">
            <h1 className="text-6xl md:text-7xl font-bold text-white leading-tight">
              Discover & Rate
              <br />
              <span className="bg-gradient-to-r from-green-400 to-emerald-400 bg-clip-text text-transparent">
                Everything
              </span>
            </h1>
          </div>

          {/* Search Bar */}
          <div className="max-w-3xl mx-auto">
            <div className="relative group">
              <Search className="absolute left-6 top-1/2 transform -translate-y-1/2 text-white/50 w-6 h-6" />
              <input
                type="text"
                placeholder="Search for movies, books, games, music..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-16 pr-6 py-5 bg-white/10 backdrop-blur-lg border border-white/20 rounded-2xl text-white placeholder-white/50 text-lg focus:outline-none focus:border-green-500 focus:ring-2 focus:ring-green-500/50 transition"
              />
              <button className="absolute right-3 top-1/2 transform -translate-y-1/2 px-6 py-3 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-xl hover:shadow-lg hover:shadow-green-500/50 transition flex items-center space-x-2">
                <span>Search</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Categories */}
      <div className="max-w-7xl mx-auto px-6 py-16">
        <h2 className="text-3xl font-bold text-white mb-8">Popular Categories</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
          {categories.map((cat, idx) => (
            <a
              key={idx}
              href={cat.href}
              className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-2xl p-6 hover:bg-white/10 hover:scale-105 transition cursor-pointer text-center"
            >
              <div className="text-5xl mb-3">{cat.icon}</div>
              <div className="text-xl font-semibold text-white mb-1">{cat.name}</div>
            </a>
          ))}
        </div>
      </div>

      {/* CTA Section */}
      <div className="max-w-7xl mx-auto px-6 py-16">
        <div className="bg-gradient-to-r from-green-600 to-emerald-600 rounded-3xl p-12 text-center">
          <Award className="w-16 h-16 text-white mx-auto mb-6" />
          <h2 className="text-4xl font-bold text-white mb-4">Start Rating Today</h2>
          <p className="text-white/90 text-lg mb-8 max-w-2xl mx-auto">
            Share your experiences and help others make better decisions. Your opinion matters!
          </p>
          <a href="/auth" className="px-8 py-4 bg-white text-green-600 font-semibold rounded-xl hover:shadow-2xl hover:scale-105 transition">
            Create Free Account
          </a>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-white/10 mt-16">
        <div className="max-w-7xl mx-auto px-6 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
            <div>
              <h4 className="text-white font-semibold mb-4">Company</h4>
              <div className="space-y-2 text-white/60">
                <a href="#" className="block hover:text-white transition">About Us</a>
              </div>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Legal</h4>
              <div className="space-y-2 text-white/60">
                <a href="#" className="block hover:text-white transition">Terms</a>
                <a href="#" className="block hover:text-white transition">Privacy</a>
                <a href="#" className="block hover:text-white transition">Cookies</a>
              </div>
            </div>
            <div>
              <h4 className="text-white font-semibold mb-4">Connect</h4>
              <div className="space-y-2 text-white/60">
                <a href="#" className="block hover:text-white transition">Twitter</a>
                <a href="#" className="block hover:text-white transition">Facebook</a>
                <a href="#" className="block hover:text-white transition">Instagram</a>
              </div>
            </div>
          </div>
          <div className="border-t border-white/10 pt-8 text-center text-white/60">
            <p>© 2025 RateIt. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}