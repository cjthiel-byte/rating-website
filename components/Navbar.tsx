"use client";

import React, { useState } from "react";
import { Star, Menu, X, LogOut } from "lucide-react";
import { useSession, signOut } from "next-auth/react";

interface NavbarProps {
  activePage?: string;
}

export default function Navbar({ activePage = "home" }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { data: session } = useSession();

  const navItems = [
  { name: "Home", href: "/" },
  { name: "Movies", href: "/movies" },
  { name: "Books", href: "/books" },
  { name: "Video Games", href: "/" },
  { name: "Music", href: "/" },
  { name: "TV Shows", href: "/" },
  { name: "Podcasts", href: "/" },
  ...(session ? [{ name: "My Ratings", href: "/my-ratings" }] : []),
];

  return (
    <nav className="border-b border-white/10 backdrop-blur-lg bg-black/20">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        <a href="/" className="flex items-center space-x-2">
          <div className="w-10 h-10 bg-gradient-to-br from-[var(--accent-from)] to-[var(--accent-to)] rounded-lg flex items-center justify-center">
            <Star className="w-6 h-6 text-white fill-white" />
          </div>
          <span className="text-2xl font-bold text-white">RateIt</span>
        </a>

        {/* Desktop nav */}
        <div className="hidden lg:flex items-center space-x-6">
          {navItems.map((item) => (
            <a
              key={item.name}
              href={item.href}
              className={`transition font-medium ${
                activePage === item.name.toLowerCase().replace(" ", "-")
                  ? "text-white border-b-2 border-[var(--accent-from)]"
                  : "text-white/80 hover:text-white"
              }`}
            >
              {item.name}
            </a>
          ))}
          {session ? (
            <>
              <span className="text-white/80 text-sm">
                Welcome, {session.user?.name}
              </span>
              <button
                onClick={() => signOut()}
                className="px-5 py-2 text-white border border-white/30 rounded-lg hover:bg-white/10 transition flex items-center space-x-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Log Out</span>
              </button>
            </>
          ) : (
            <>
              <a 
                href="/auth?mode=login" 
                className="px-5 py-2 text-white border border-white/30 rounded-lg hover:bg-white/10 transition"
              >
                Log In
              </a>
              <a 
                href="/auth?mode=signup" 
                className="px-5 py-2 text-center border border-white/30 bg-gradient-to-r from-[var(--accent-from)] to-[var(--accent-to)] text-white rounded-lg hover:shadow-lg hover:shadow-[var(--accent-shadow)]-500/50 transition"
              >
                Sign Up
              </a>
            </>
          )}
        </div>

        {/* Hamburger menu button for mobile */}
        <button
          className="lg:hidden text-white p-2 rounded-md hover:bg-white/10 transition"
          onClick={() => setMenuOpen((open) => !open)}
          aria-label="Toggle menu"
        >
          {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile menu panel */}
      {menuOpen && (
        <div className="lg:hidden bg-black/90 backdrop-blur-sm border-t border-white/10 px-6 py-4 flex flex-col space-y-4">
          {navItems.map((item) => (
            <a
              key={item.name}
              href={item.href}
              onClick={() => setMenuOpen(false)} // close menu on click
              className={`block font-medium ${
                activePage === item.name.toLowerCase().replace(" ", "-")
                  ? "text-white border-b-2 border-[var(--accent-from)] pb-1"
                  : "text-white/80 hover:text-white"
              }`}
            >
              {item.name}
            </a>
          ))}
          {session ? (
            <>
              <span className="text-white/80 text-sm">
                Welcome, {session.user?.name}
              </span>
              <button
                onClick={() => signOut()}
                className="px-5 py-2 text-center text-white border border-white/30 rounded-lg hover:bg-white/10 transition flex items-center justify-center space-x-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Log Out</span>
              </button>
            </>
          ) : (
            <>
              <a 
                href="/auth" 
                className="px-5 py-2 text-center text-white border border-white/30 rounded-lg hover:bg-white/10 transition"
              >
                Log In
              </a>
              <a 
                href="/auth" 
                className="px-5 py-2 text-center border border-white/30 bg-gradient-to-r from-[var(--accent-from)] to-[var(--accent-to)] text-white rounded-lg hover:shadow-lg hover:shadow-[var(--accent-shadow)]-500/50 transition"
              >
                Sign Up
              </a>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
