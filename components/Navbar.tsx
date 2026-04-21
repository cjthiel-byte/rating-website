"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Star, Menu, X, LogOut, User } from "lucide-react";
import { useSession, signOut } from "next-auth/react";

interface NavbarProps {
  activePage?: string;
}

const amberAccent = {
  logoBg: "bg-amber-500",
  underline: "border-amber-400",
  avatarBorder: "border-amber-400",
  avatarBg: "bg-amber-500",
  loginBorder: "border-amber-400/50 hover:border-amber-300",
  signUpBg: "bg-amber-500 hover:bg-amber-400",
  signUpShadow: "hover:shadow-amber-500/40",
};

const pageAccent: Record<string, { logoBg: string; underline: string; avatarBorder: string; avatarBg: string; loginBorder: string; signUpBg: string; signUpShadow: string }> = {
  movies: amberAccent,
  music: amberAccent,
  "tv-shows": amberAccent,
  books: amberAccent,
  "video-games": amberAccent,
  podcasts: amberAccent,
  default: amberAccent,
};

export default function Navbar({ activePage = "home" }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const { data: session, status } = useSession();

  const accent = pageAccent[activePage] ?? pageAccent.default;

  const navItems = [
    { name: "Home", href: "/" },
    { name: "Movies", href: "/movies" },
    { name: "TV Shows", href: "/tv" },
    { name: "Music", href: "/music" },
    { name: "Podcasts", href: "/podcasts" },
    { name: "Books", href: "/books" },
    { name: "Video Games", href: "/video-games" },
    ...(session ? [{ name: "My Ratings", href: "/my-ratings" }] : []),
  ];

  return (
    <nav className="border-b border-white/[0.08] backdrop-blur-xl bg-[#080810]/80 relative z-50">
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center space-x-2">
          <div className={`w-10 h-10 ${accent.logoBg} rounded-lg flex items-center justify-center`}>
            <Star className="w-6 h-6 text-white fill-white" />
          </div>
          <span className="text-2xl font-bold text-white">RateIt</span>
        </Link>

        {/* Desktop nav */}
        <div className="hidden lg:flex items-center space-x-6">
          {navItems.map((item) => (
            <Link
              key={item.name}
              href={item.href}
              className={`transition font-medium ${activePage === item.name.toLowerCase().replace(" ", "-")
                ? `text-white border-b-2 ${accent.underline}`
                : "text-white/80 hover:text-white"
                }`}
            >
              {item.name}
            </Link>
          ))}

          {status === 'loading' ? (
            <div className={`w-10 h-10 rounded-full ${accent.avatarBg} opacity-30 animate-pulse`} />
          ) : session ? (
            <div className="relative">
              <button
                onClick={() => setProfileMenuOpen(!profileMenuOpen)}
                className="flex items-center space-x-2 hover:opacity-80 transition"
              >
                {session.user?.image ? (
                  <img
                    src={session.user.image}
                    alt="Profile"
                    className={`w-10 h-10 rounded-full object-cover border-2 ${accent.avatarBorder}`}
                  />
                ) : (
                  <div className={`w-10 h-10 ${accent.avatarBg} rounded-full flex items-center justify-center`}>
                    <User className="w-6 h-6 text-white" />
                  </div>
                )}
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-slate-800 border border-white/20 rounded-xl shadow-lg py-2 z-50">
                  <div className="px-4 py-2 border-b border-white/10">
                    <p className="text-white font-semibold truncate">
                      {session.user?.name}
                    </p>
                    <p className="text-white/60 text-sm truncate">
                      {session.user?.email}
                    </p>
                  </div>

                  <Link href="/account"
                    className="block px-4 py-2 text-white/80 hover:bg-white/10 transition"
                  >
                    Account Settings
                  </Link>
                  <button
                    onClick={() => signOut({ callbackUrl: '/' })}
                    className="w-full text-left px-4 py-2 text-white/80 hover:bg-white/10 transition flex items-center space-x-2"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Log Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link
                href="/auth?mode=login"
                className={`px-5 py-2 text-white border ${accent.loginBorder} rounded-lg hover:bg-white/10 transition`}
              >
                Log In
              </Link>
              <Link
                href="/auth"
                className={`px-5 py-2 ${accent.signUpBg} text-white rounded-lg hover:shadow-lg ${accent.signUpShadow} transition`}
              >
                Sign Up
              </Link>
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
            <Link
              key={item.name}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className={`block font-medium ${activePage === item.name.toLowerCase().replace(" ", "-")
                ? `text-white border-b-2 ${accent.underline} pb-1`
                : "text-white/80 hover:text-white"
                }`}
            >
              {item.name}
            </Link>
          ))}

          {status === 'loading' ? (
            <div className={`w-10 h-10 rounded-full ${accent.avatarBg} opacity-30 animate-pulse`} />
          ) : session ? (
            <>
              <div className="pt-4 border-t border-white/10">
                <div className="flex items-center space-x-3 mb-4">
                  {session.user?.image ? (
                    <img
                      src={session.user.image}
                      alt="Profile"
                      className={`w-10 h-10 rounded-full object-cover border-2 ${accent.avatarBorder}`}
                    />
                  ) : (
                    <div className={`w-10 h-10 ${accent.avatarBg} rounded-full flex items-center justify-center`}>
                      <User className="w-6 h-6 text-white" />
                    </div>
                  )}
                  <div>
                    <p className="text-white font-semibold">{session.user?.name}</p>
                    <p className="text-white/60 text-sm">{session.user?.email}</p>
                  </div>
                </div>
              </div>

              <Link href="/account"
                className="px-5 py-2 text-center text-white border border-white/30 rounded-lg hover:bg-white/10 transition"
              >
                Account Settings
              </Link>
              <button
                onClick={() => signOut({ callbackUrl: '/' })}
                className="px-5 py-2 text-center text-white border border-white/30 rounded-lg hover:bg-white/10 transition flex items-center justify-center space-x-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Log Out</span>
              </button>
            </>
          ) : (
            <>
              <Link
                href="/auth?mode=login"
                className={`px-5 py-2 text-center text-white border ${accent.loginBorder} rounded-lg hover:bg-white/10 transition`}
              >
                Log In
              </Link>
              <Link
                href="/auth"
                className={`px-5 py-2 text-center ${accent.signUpBg} text-white rounded-lg hover:shadow-lg ${accent.signUpShadow} transition`}
              >
                Sign Up
              </Link>
            </>
          )}
        </div>
      )}
    </nav>
  );
}