"use client"

import React from 'react';
import { Star } from 'lucide-react';

interface NavbarProps {
  activePage?: string;
}

export default function Navbar({ activePage = 'home' }: NavbarProps) {
  const navItems = [
    { name: 'Home', href: '/' },
    { name: 'Movies', href: '/movies' },
    { name: 'Books', href: '/' },
    { name: 'Video Games', href: '/' },
    { name: 'Music', href: '/' },
    { name: 'TV Shows', href: '/' },
    { name: 'Podcasts', href: '/' },
  ];

  return (
    <nav className="border-b border-white/10 backdrop-blur-lg bg-black/20">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        <a href="/" className="flex items-center space-x-2">
          <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-500 rounded-lg flex items-center justify-center">
            <Star className="w-6 h-6 text-white fill-white" />
          </div>
          <span className="text-2xl font-bold text-white">RateIt</span>
        </a>
        
        <div className="hidden lg:flex items-center space-x-6">
          {navItems.map((item) => (
            <a
              key={item.name}
              href={item.href}
              className={`transition font-medium ${
                activePage === item.name.toLowerCase().replace(' ', '-')
                  ? 'text-white border-b-2 border-green-500'
                  : 'text-white/80 hover:text-white'
              }`}
            >
              {item.name}
            </a>
          ))}
          <button className="px-5 py-2 text-white border border-white/30 rounded-lg hover:bg-white/10 transition">
            Log In
          </button>
          <button className="px-5 py-2 bg-gradient-to-r from-green-500 to-emerald-500 text-white rounded-lg hover:shadow-lg hover:shadow-green-500/50 transition">
            Sign Up
          </button>
        </div>
      </div>
    </nav>
  );
}