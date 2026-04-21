"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Search, X, ArrowRight } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import Navbar from "../../components/Navbar";
import { searchMovies, Movie } from "../../lib/moviesApi";
import { searchShows, TVShow } from "../../lib/tvApi";
import { searchMusic, MusicItem } from "../../lib/musicApi";
import { searchBooks, BookItem } from "../../lib/booksApi";
import { searchGames, VideoGame } from "../../lib/videogamesApi";
import { searchPodcasts, PodcastItem } from "../../lib/podcastsApi";

// ── Types ─────────────────────────────────────────────────────────────────────

type CategoryKey = "movie" | "tv" | "music" | "book" | "game" | "podcast";

interface CategoryConfig {
  key: CategoryKey;
  label: string;
  icon: string;
  href: (query: string) => string;
}

const CATEGORIES: CategoryConfig[] = [
  { key: "movie",   label: "Movies",      icon: "🎬", href: q => `/movies?search=${encodeURIComponent(q)}` },
  { key: "tv",      label: "TV Shows",    icon: "📺", href: q => `/tv?search=${encodeURIComponent(q)}` },
  { key: "music",   label: "Music",       icon: "🎵", href: q => `/music?search=${encodeURIComponent(q)}` },
  { key: "book",    label: "Books",       icon: "📚", href: q => `/books?search=${encodeURIComponent(q)}` },
  { key: "game",    label: "Video Games", icon: "🎮", href: q => `/video-games?search=${encodeURIComponent(q)}` },
  { key: "podcast", label: "Podcasts",    icon: "🎙️", href: q => `/podcasts?search=${encodeURIComponent(q)}` },
];

// Normalize each category's results to a common display shape
interface DisplayResult {
  key: string;
  title: string;
  subtitle?: string;
  year?: number;
  image: string;
  isArtistStyle?: boolean;
  href: string; // where clicking navigates
}

function movieToDisplay(m: Movie, query: string): DisplayResult {
  return {
    key: String(m.id),
    title: m.title,
    subtitle: m.genres[0],
    year: m.year,
    image: m.image,
    href: `/movies?search=${encodeURIComponent(query)}`,
  };
}

function tvToDisplay(s: TVShow): DisplayResult {
  return {
    key: String(s.id),
    title: s.title,
    subtitle: s.network || s.genres[0],
    year: s.year,
    image: s.image,
    href: `/tv/${s.id}`,
  };
}

function musicToDisplay(m: MusicItem, query: string): DisplayResult {
  return {
    key: String(m.id),
    title: m.title,
    subtitle: m.kind === "artist" ? (m.genres[0] ?? "Artist") : m.subtitle,
    year: m.year || undefined,
    image: m.image,
    isArtistStyle: m.kind === "artist" && !m.image.startsWith("http"),
    href: m.kind === "artist"
      ? `/music/${m.id}`
      : m.artistId
        ? `/music/${m.artistId}`
        : `/music?search=${encodeURIComponent(query)}`,
  };
}

function bookToDisplay(b: BookItem, query: string): DisplayResult {
  return {
    key: b.id,
    title: b.title,
    subtitle: b.kind === "author" ? "Author" : b.subtitle,
    year: b.year || undefined,
    image: b.image || (b.kind === "author" ? "" : "📚"),
    isArtistStyle: b.kind === "author",
    href: b.kind === "author"
      ? `/books/author/${encodeURIComponent(b.id)}`
      : `/books?search=${encodeURIComponent(query)}`,
  };
}

function gameToDisplay(g: VideoGame, query: string): DisplayResult {
  return {
    key: String(g.id),
    title: g.title,
    subtitle: g.genres[0],
    year: g.year || undefined,
    image: g.image,
    href: `/video-games?search=${encodeURIComponent(query)}`,
  };
}

function podcastToDisplay(p: PodcastItem, query: string): DisplayResult {
  return {
    key: String(p.id),
    title: p.title,
    subtitle: p.subtitle || (p.kind === "episode" ? "Episode" : "Podcast"),
    year: p.year || undefined,
    image: p.image,
    href: `/podcasts?search=${encodeURIComponent(query)}`,
  };
}

// ── Result card ───────────────────────────────────────────────────────────────

function ResultCard({ result }: { result: DisplayResult }) {
  const isHttpImage = result.image.startsWith("http");

  const ARTIST_GRADIENTS: [string, string][] = [
    ["#7c3aed", "#4f46e5"],
    ["#0284c7", "#0369a1"],
    ["#059669", "#0f766e"],
    ["#e11d48", "#be185d"],
    ["#d97706", "#c2410c"],
  ];

  function gradientStyle(name: string): React.CSSProperties {
    const idx =
      ((name.charCodeAt(0) || 0) + (name.charCodeAt(1) || 0)) %
      ARTIST_GRADIENTS.length;
    const [from, to] = ARTIST_GRADIENTS[idx];
    return { background: `linear-gradient(135deg, ${from}, ${to})` };
  }

  function initials(name: string): string {
    return name
      .split(/\s+/)
      .map((w) => w[0] ?? "")
      .join("")
      .toUpperCase()
      .slice(0, 2);
  }

  return (
    <Link
      href={result.href}
      className="flex items-center gap-3 px-3 py-2.5 bg-white/[0.04] border border-white/[0.08] rounded-xl hover:bg-white/[0.08] hover:border-white/[0.14] transition-colors group"
    >
      {/* Thumbnail */}
      <div className="w-10 h-14 rounded-lg flex-shrink-0 overflow-hidden bg-[#0d0d1a] flex items-center justify-center relative">
        {isHttpImage ? (
          <Image
            src={result.image}
            alt={result.title}
            fill
            className="object-cover"
          />
        ) : result.isArtistStyle ? (
          <div
            className="w-full h-full flex items-center justify-center"
            style={gradientStyle(result.title)}
          >
            <span className="text-white font-bold text-sm">
              {initials(result.title)}
            </span>
          </div>
        ) : (
          <span className="text-xl">{result.image}</span>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="text-white font-medium text-sm truncate leading-tight group-hover:text-amber-300 transition-colors">
          {result.title}
        </p>
        {(result.subtitle || result.year) && (
          <p className="text-white/45 text-xs truncate mt-0.5">
            {[result.subtitle, result.year].filter(Boolean).join(" · ")}
          </p>
        )}
      </div>

      <ArrowRight className="w-3.5 h-3.5 text-white/20 group-hover:text-white/50 flex-shrink-0 transition-colors" />
    </Link>
  );
}

// ── Section ───────────────────────────────────────────────────────────────────

function CategorySection({
  config,
  results,
  loading,
  query,
  expanded,
  onToggleExpand,
}: {
  config: CategoryConfig;
  results: DisplayResult[];
  loading: boolean;
  query: string;
  expanded: boolean;
  onToggleExpand: () => void;
}) {
  const shown = expanded ? results : results.slice(0, 4);

  return (
    <div>
      {/* Section header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-lg">{config.icon}</span>
          <h2 className="text-white font-semibold">{config.label}</h2>
          {!loading && (
            <span className="text-white/35 text-sm">({results.length})</span>
          )}
        </div>
        <Link
          href={config.href(query)}
          className="text-amber-400/70 hover:text-amber-400 text-xs font-medium transition-colors flex items-center gap-1"
        >
          See all in {config.label}
          <ArrowRight className="w-3 h-3" />
        </Link>
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {[...Array(4)].map((_, i) => (
            <div
              key={i}
              className="h-[60px] bg-white/[0.04] border border-white/[0.06] rounded-xl animate-pulse"
            />
          ))}
        </div>
      ) : results.length === 0 ? (
        <p className="text-white/35 text-sm py-2">No results found.</p>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {shown.map((r) => (
              <ResultCard key={r.key} result={r} />
            ))}
          </div>
          {results.length > 4 && (
            <button
              onClick={onToggleExpand}
              className="mt-2 text-white/40 hover:text-white/70 text-xs transition-colors"
            >
              {expanded
                ? "Show less"
                : `Show ${results.length - 4} more`}
            </button>
          )}
        </>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

function SearchPageInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialQuery = searchParams.get("q") ?? "";

  const [inputValue, setInputValue] = useState(initialQuery);
  const [activeFilter, setActiveFilter] = useState<CategoryKey | "all">("all");
  const [expanded, setExpanded] = useState<Partial<Record<CategoryKey, boolean>>>({});

  const [movies, setMovies] = useState<DisplayResult[]>([]);
  const [tv, setTv] = useState<DisplayResult[]>([]);
  const [music, setMusic] = useState<DisplayResult[]>([]);
  const [books, setBooks] = useState<DisplayResult[]>([]);
  const [games, setGames] = useState<DisplayResult[]>([]);
  const [podcasts, setPodcasts] = useState<DisplayResult[]>([]);
  const [loadingMap, setLoadingMap] = useState<Record<CategoryKey, boolean>>({
    movie: false, tv: false, music: false, book: false, game: false, podcast: false,
  });

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function runAllSearches(q: string) {
    setLoadingMap({ movie: true, tv: true, music: true, book: true, game: true, podcast: true });

    const [movieRes, tvRes, musicRes, bookRes, gameRes, podcastRes] = await Promise.allSettled([
      searchMovies(q),
      searchShows(q),
      searchMusic(q),
      searchBooks(q),
      searchGames(q),
      searchPodcasts(q),
    ]);

    if (movieRes.status === "fulfilled")
      setMovies(movieRes.value.slice(0, 12).map(m => movieToDisplay(m, q)));
    setLoadingMap(p => ({ ...p, movie: false }));

    if (tvRes.status === "fulfilled")
      setTv(tvRes.value.slice(0, 12).map(tvToDisplay));
    setLoadingMap(p => ({ ...p, tv: false }));

    if (musicRes.status === "fulfilled")
      setMusic(musicRes.value.slice(0, 12).map(m => musicToDisplay(m, q)));
    setLoadingMap(p => ({ ...p, music: false }));

    if (bookRes.status === "fulfilled")
      setBooks(bookRes.value.slice(0, 12).map(b => bookToDisplay(b, q)));
    setLoadingMap(p => ({ ...p, book: false }));

    if (gameRes.status === "fulfilled")
      setGames(gameRes.value.slice(0, 12).map(g => gameToDisplay(g, q)));
    setLoadingMap(p => ({ ...p, game: false }));

    if (podcastRes.status === "fulfilled")
      setPodcasts(podcastRes.value.slice(0, 12).map(p => podcastToDisplay(p, q)));
    setLoadingMap(p => ({ ...p, podcast: false }));
  }

  // Run searches when query in URL changes
  useEffect(() => {
    const q = searchParams.get("q") ?? "";
    setInputValue(q);
    if (!q.trim()) {
      setMovies([]); setTv([]); setMusic([]); setBooks([]); setGames([]); setPodcasts([]);
      return;
    }
    runAllSearches(q);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputValue(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      router.replace(val.trim() ? `/search?q=${encodeURIComponent(val.trim())}` : "/search");
    }, 400);
  };

  const handleClear = () => {
    setInputValue("");
    setMovies([]); setTv([]); setMusic([]); setBooks([]); setGames([]); setPodcasts([]);
    router.replace("/search");
  };

  const resultMap: Record<CategoryKey, DisplayResult[]> = {
    movie: movies, tv, music, book: books, game: games, podcast: podcasts,
  };

  const totalResults = Object.values(resultMap).reduce((s, a) => s + a.length, 0);
  const isLoading = Object.values(loadingMap).some(Boolean);

  const filteredCategories = activeFilter === "all"
    ? CATEGORIES
    : CATEGORIES.filter(c => c.key === activeFilter);

  return (
    <div className="min-h-screen bg-[#080810]">
      <Navbar activePage="home" />

      <div className="max-w-5xl mx-auto px-6 pt-12 pb-16">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-white mb-6">Search</h1>

          {/* Search input */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-white/30 w-5 h-5 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={inputValue}
              onChange={handleInputChange}
              placeholder="Search movies, TV shows, music, books, games, podcasts..."
              className="w-full pl-12 pr-12 py-4 bg-white/[0.06] border border-white/[0.12] rounded-xl text-white placeholder-white/30 text-base focus:outline-none focus:border-amber-400/50 focus:ring-1 focus:ring-amber-400/30 transition"
            />
            {inputValue && (
              <button
                onClick={handleClear}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/70 transition"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Category filter pills */}
        {inputValue.trim() && (
          <div className="flex flex-wrap gap-2 mb-8">
            <button
              onClick={() => setActiveFilter("all")}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition border ${
                activeFilter === "all"
                  ? "bg-amber-500 border-transparent text-white"
                  : "bg-white/5 border-white/10 text-white/50 hover:bg-white/10 hover:text-white/70"
              }`}
            >
              All
              {!isLoading && totalResults > 0 && (
                <span className="ml-1.5 text-xs opacity-70">({totalResults})</span>
              )}
            </button>
            {CATEGORIES.map(cat => {
              const count = resultMap[cat.key].length;
              return (
                <button
                  key={cat.key}
                  onClick={() => setActiveFilter(cat.key)}
                  className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition border ${
                    activeFilter === cat.key
                      ? "bg-amber-500 border-transparent text-white"
                      : "bg-white/5 border-white/10 text-white/50 hover:bg-white/10 hover:text-white/70"
                  }`}
                >
                  <span>{cat.icon}</span>
                  {cat.label}
                  {!loadingMap[cat.key] && count > 0 && (
                    <span className="text-xs opacity-70">({count})</span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Empty state */}
        {!inputValue.trim() && (
          <div className="text-center py-20 text-white/30">
            <Search className="w-12 h-12 mx-auto mb-4 opacity-40" />
            <p className="text-lg">Start typing to search across all categories</p>
          </div>
        )}

        {/* Results */}
        {inputValue.trim() && (
          <div className="space-y-10">
            {filteredCategories.map(cat => (
              <CategorySection
                key={cat.key}
                config={cat}
                results={resultMap[cat.key]}
                loading={loadingMap[cat.key]}
                query={inputValue}
                expanded={!!expanded[cat.key]}
                onToggleExpand={() =>
                  setExpanded(p => ({ ...p, [cat.key]: !p[cat.key] }))
                }
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense>
      <SearchPageInner />
    </Suspense>
  );
}
