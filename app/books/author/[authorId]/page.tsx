"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { ArrowLeft, BookOpen, Search, Star, User, X } from "lucide-react";
import Navbar from "../../../../components/Navbar";
import RatingModal from "../../../../components/RatingModal";
import ThemeWrapper from "../../../../components/ThemeWrapper";
import OLStatusBanner from "../../../../components/OLStatusBanner";
import {
  fetchAuthorPageData,
  AuthorPageData,
  BookWork,
} from "../../../../lib/booksApi";

const PAGE_SIZE = 25;

async function checkApiStatus(): Promise<boolean> {
  try {
    const res = await fetch("/api/books/status");
    if (!res.ok) return false;
    const data = await res.json();
    return data.online === true;
  } catch {
    return false;
  }
}

// ── Deterministic gradient for author avatar ─────────────────────────────────
const AUTHOR_GRADIENTS: [string, string][] = [
  ["#7c3aed", "#4f46e5"],
  ["#0284c7", "#0369a1"],
  ["#059669", "#0f766e"],
  ["#e11d48", "#be185d"],
  ["#d97706", "#c2410c"],
  ["#0891b2", "#0284c7"],
  ["#9333ea", "#7c3aed"],
  ["#db2777", "#9333ea"],
];

function authorGradientStyle(name: string): React.CSSProperties {
  const idx =
    ((name.charCodeAt(0) || 0) + (name.charCodeAt(1) || 0)) %
    AUTHOR_GRADIENTS.length;
  const [from, to] = AUTHOR_GRADIENTS[idx];
  return { background: `linear-gradient(135deg, ${from}, ${to})` };
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

// ── Rating badge ──────────────────────────────────────────────────────────────
function RatingBadge({
  rating,
  scale,
  label,
}: {
  rating: number;
  scale: string;
  label?: string;
}) {
  const display = rating % 1 === 0 ? rating.toFixed(0) : rating.toFixed(1);
  return (
    <div className="flex flex-col items-center">
      {label && <span className="text-white/50 text-xs mb-1">{label}</span>}
      <div className="flex items-center gap-1 bg-yellow-400/20 border border-yellow-400/40 rounded-lg px-2 py-1">
        <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
        <span className="text-yellow-300 font-semibold text-sm">{display}</span>
        <span className="text-yellow-400/60 text-xs">/ {scale}</span>
      </div>
    </div>
  );
}

// ── Book card ─────────────────────────────────────────────────────────────────
function BookCard({
  book,
  userRating,
  userScale,
  userPrecision,
  onRate,
}: {
  book: BookWork;
  userRating?: { rating: number; scale: string };
  userScale: string;
  userPrecision: string;
  onRate: () => void;
}) {
  const convertRating = (rating: number, scale: string): number => {
    const orig = parseInt(scale || "5");
    const cur = parseInt(userScale);
    if (orig === cur) return rating;
    const c = (rating / orig) * cur;
    return userPrecision === "whole" ? Math.round(c) : Math.round(c * 10) / 10;
  };

  return (
    <button
      onClick={onRate}
      className={`group text-left bg-white/5 border rounded-xl overflow-hidden hover:bg-white/10 hover:scale-105 transition-all duration-200 ${
        userRating
          ? "border-yellow-400/50"
          : "border-white/10 hover:border-orange-500/50"
      }`}
    >
      <div className="aspect-[2/3] bg-orange-900/40 overflow-hidden relative">
        {book.coverImage ? (
          <img
            src={book.coverImage}
            alt={book.title}
            className="w-full h-full object-cover group-hover:opacity-90 transition"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-4xl">
            📚
          </div>
        )}
        {userRating && (
          <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 px-2 py-0.5 bg-black/70 backdrop-blur-sm rounded-full">
            <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
            <span className="text-white font-bold text-xs">
              {(() => {
                const v = convertRating(userRating.rating, userRating.scale);
                return v % 1 === 0 ? v.toFixed(0) : v.toFixed(1);
              })()}
            </span>
          </div>
        )}
      </div>
      <div className="p-3">
        <p className="text-white font-semibold text-sm leading-tight line-clamp-2 mb-1">
          {book.title}
        </p>
        {book.year > 0 && (
          <p className="text-white/50 text-xs">{book.year}</p>
        )}
      </div>
    </button>
  );
}

// ── Series accordion ──────────────────────────────────────────────────────────
// ── Main page ─────────────────────────────────────────────────────────────────
export default function AuthorPage() {
  const { authorId } = useParams<{ authorId: string }>();
  const router = useRouter();
  const { data: session } = useSession();

  const [pageData, setPageData] = useState<AuthorPageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [bioExpanded, setBioExpanded] = useState(false);
  const [showNoCover, setShowNoCover] = useState(false);
  const [bookSearch, setBookSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [prevSearch, setPrevSearch] = useState('');
  const [prevNoCover, setPrevNoCover] = useState(false);
  const [olOnline, setOlOnline] = useState<boolean | null>(null);
  const [retrying, setRetrying] = useState(false);

  const [userRatings, setUserRatings] = useState<
    Map<string, { rating: number; scale: string }>
  >(new Map());

  const [modalOpen, setModalOpen] = useState(false);
  const [ratingTarget, setRatingTarget] = useState<{
    id: string;
    title: string;
    subtitle?: string;
    seriesLabel?: string;
    year?: number;
    image: string;
    itemType: string;
  } | null>(null);

  const userScale = session?.user?.ratingScale || "5";
  const userPrecision = session?.user?.ratingPrecision || "whole";

  // ── Load data ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!authorId) return;
    (async () => {
      setLoading(true);
      const online = await checkApiStatus();
      setOlOnline(online);
      if (!online) { setLoading(false); return; }
      // authorId is the URL-decoded author name (e.g. "Dan Brown")
      const data = await fetchAuthorPageData(decodeURIComponent(authorId));
      setPageData(data);
      setLoading(false);
    })();
  }, [authorId]);

  const handleRetry = async () => {
    setRetrying(true);
    const online = await checkApiStatus();
    setOlOnline(online);
    setRetrying(false);
    if (online && authorId) {
      setLoading(true);
      const data = await fetchAuthorPageData(decodeURIComponent(authorId));
      setPageData(data);
      setLoading(false);
    }
  };

  // ── User ratings ─────────────────────────────────────────────────────────
  const fetchUserRatings = useCallback(async () => {
    if (!session?.user) return;
    try {
      const [bookRes, authorRes] = await Promise.all([
        fetch("/api/ratings/user?itemType=book"),
        fetch("/api/ratings/user?itemType=book-author"),
      ]);
      const map = new Map<string, { rating: number; scale: string }>();
      const absorb = async (res: Response) => {
        if (!res.ok) return;
        const data = await res.json();
        for (const r of data)
          map.set(r.itemId, { rating: r.rating, scale: r.ratingScale || "5" });
      };
      await Promise.all([absorb(bookRes), absorb(authorRes)]);
      setUserRatings(map);
    } catch { /* silent */ }
  }, [session]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { fetchUserRatings(); }, [fetchUserRatings]);

  // ── Helpers ──────────────────────────────────────────────────────────────
  const convertRating = useCallback(
    (rating: number, scale: string): number => {
      const orig = parseInt(scale || "5");
      const cur = parseInt(userScale);
      if (orig === cur) return rating;
      const c = (rating / orig) * cur;
      return userPrecision === "whole" ? Math.round(c) : Math.round(c * 10) / 10;
    },
    [userScale, userPrecision]
  );

  const openAuthorRating = () => {
    if (!pageData) return;
    setRatingTarget({
      id: decodeURIComponent(authorId),
      title: pageData.author.name,
      image: pageData.author.photo,
      itemType: "book-author",
    });
    setModalOpen(true);
  };

  const openBookRating = (book: BookWork) => {
    if (!pageData) return;
    setRatingTarget({
      id: book.id,
      title: book.title,
      subtitle: pageData.author.name,
      seriesLabel: undefined,
      year: book.year || undefined,
      image: book.coverImage,
      itemType: "book",
    });
    setModalOpen(true);
  };

  // ── Filtering & pagination ────────────────────────────────────────────────
  const allBooks = pageData?.standaloneBooks ?? [];

  const filteredBooks = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    return allBooks.filter(
      (b) =>
        (showNoCover || b.coverImage) &&
        (!q || b.title.toLowerCase().includes(q))
    );
  }, [allBooks, bookSearch, showNoCover]);

  // Reset pagination when search/filter changes (render-phase derived state)
  if (prevSearch !== bookSearch || prevNoCover !== showNoCover) {
    setPrevSearch(bookSearch);
    setPrevNoCover(showNoCover);
    setVisibleCount(PAGE_SIZE);
  }

  const visibleBooks = filteredBooks.slice(0, visibleCount);
  const hasMore = visibleCount < filteredBooks.length;

  const totalBooks = allBooks.length;
  const authorRating = userRatings.get(decodeURIComponent(authorId));

  // ── Loading / not found states ───────────────────────────────────────────
  if (loading) {
    return (
      <ThemeWrapper theme="books">
        <Navbar activePage="books" />
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-orange-400" />
        </div>
      </ThemeWrapper>
    );
  }

  if (olOnline === false) {
    return (
      <ThemeWrapper theme="books">
        <Navbar activePage="books" />
        <div className="max-w-7xl mx-auto px-6 pt-12 pb-8">
          <button
            onClick={() => router.push("/books")}
            className="flex items-center gap-2 text-white/60 hover:text-white transition mb-6 text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Books
          </button>
          <OLStatusBanner onRetry={handleRetry} retrying={retrying} />
        </div>
      </ThemeWrapper>
    );
  }

  if (!pageData) {
    return (
      <ThemeWrapper theme="books">
        <Navbar activePage="books" />
        <div className="text-center py-24 text-white/60">Author not found.</div>
      </ThemeWrapper>
    );
  }

  const { author } = pageData;
  const BIO_LIMIT = 300;
  const bioTruncated =
    author.bio.length > BIO_LIMIT && !bioExpanded
      ? author.bio.slice(0, BIO_LIMIT).trimEnd() + "…"
      : author.bio;

  const allCovers = allBooks
    .map((b) => b.coverImage)
    .filter(Boolean)
    .slice(0, 6);

  return (
    <ThemeWrapper theme="books">
      <Navbar activePage="books" />

      {/* ── Hero ──────────────────────────────────────────────────────────── */}
      <div className="relative">
        {allCovers.length > 0 && (
          <div className="absolute inset-0 flex overflow-hidden">
            {allCovers.map((src, i) => (
              <div key={i} className="flex-1 relative">
                <img src={src} alt="" className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        )}
        <div className="absolute inset-0 backdrop-blur-xl bg-black/60" />

        <div className="relative max-w-7xl mx-auto px-6 pt-8 pb-12">
          <button
            onClick={() => router.push("/books")}
            className="flex items-center gap-2 text-white/60 hover:text-white transition mb-6 text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Books
          </button>

          <div className="flex flex-col md:flex-row gap-8">
            <div className="flex-shrink-0">
              <div className="w-44 h-44 rounded-2xl overflow-hidden shadow-2xl border border-white/15">
                {author.photo ? (
                  <img src={author.photo} alt={author.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center" style={authorGradientStyle(author.name)}>
                    <span className="text-white font-black text-7xl tracking-tighter select-none drop-shadow-lg">
                      {getInitials(author.name)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <p className="text-orange-300 text-xs font-semibold uppercase tracking-widest mb-2">Author</p>
              <h1 className="text-4xl md:text-5xl font-bold text-white mb-3">{author.name}</h1>

              <div className="flex flex-wrap items-center gap-3 mb-4 text-white/60 text-sm">
                <span className="flex items-center gap-1">
                  <BookOpen className="w-4 h-4" />
                  {totalBooks} {totalBooks === 1 ? "book" : "books"}
                </span>
              </div>

              {author.bio && (
                <div className="mb-5 max-w-2xl">
                  <p className="text-white/70 leading-relaxed text-sm">{bioTruncated}</p>
                  {author.bio.length > BIO_LIMIT && (
                    <button
                      onClick={() => setBioExpanded((v) => !v)}
                      className="text-orange-400 text-xs hover:text-orange-300 transition mt-1"
                    >
                      {bioExpanded ? "Show less" : "Read more"}
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-4">
                <button
                  onClick={openAuthorRating}
                  className={`flex items-center gap-2 px-5 py-2 font-semibold rounded-xl transition shadow-lg ${
                    authorRating
                      ? "bg-yellow-400/20 border border-yellow-400/40 text-yellow-300 hover:bg-yellow-400/30"
                      : "bg-orange-600 hover:bg-orange-500 text-white shadow-orange-900/50"
                  }`}
                >
                  <Star className={`w-4 h-4 ${authorRating ? "fill-yellow-300" : "fill-white"}`} />
                  {authorRating ? "Update Author Rating" : "Rate Author"}
                </button>

                {authorRating && (
                  <RatingBadge
                    rating={convertRating(authorRating.rating, authorRating.scale)}
                    scale={userScale}
                    label="My Rating"
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Books ─────────────────────────────────────────────────────────── */}
      <div className="max-w-7xl mx-auto px-6 pt-8 pb-16">
        {/* Search + cover toggle */}
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center mb-6">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40 pointer-events-none" />
            <input
              type="text"
              value={bookSearch}
              onChange={(e) => setBookSearch(e.target.value)}
              placeholder="Search books…"
              className="w-full bg-white/5 border border-white/10 rounded-xl pl-9 pr-9 py-2 text-white placeholder-white/30 text-sm focus:outline-none focus:border-orange-500/50 transition"
            />
            {bookSearch && (
              <button
                onClick={() => setBookSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white/70 transition"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            onClick={() => setShowNoCover((v) => !v)}
            className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm transition border flex-shrink-0 ${
              showNoCover
                ? "bg-orange-500/20 border-orange-500/40 text-orange-300"
                : "bg-white/5 border-white/10 text-white/50 hover:bg-white/10 hover:text-white/70"
            }`}
          >
            <BookOpen className="w-4 h-4" />
            {showNoCover ? "Showing all books" : "Show books without covers"}
          </button>
        </div>

        {/* Book grid */}
        {visibleBooks.length > 0 ? (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
              {visibleBooks.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  userRating={userRatings.get(book.id)}
                  userScale={userScale}
                  userPrecision={userPrecision}
                  onRate={() => openBookRating(book)}
                />
              ))}
            </div>

            {/* Show more */}
            {hasMore && (
              <div className="flex justify-center mt-8">
                <button
                  onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  className="px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-orange-500/40 text-white/70 hover:text-white text-sm font-medium rounded-xl transition"
                >
                  Show more ({filteredBooks.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-16">
            <User className="w-12 h-12 text-white/20 mx-auto mb-3" />
            <p className="text-white/50">
              {bookSearch ? `No books found matching "${bookSearch}".` : "No books found."}
            </p>
          </div>
        )}
      </div>

      {/* ── Rating modal ──────────────────────────────────────────────────── */}
      <RatingModal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setRatingTarget(null); }}
        itemType={ratingTarget?.itemType ?? "book"}
        item={
          ratingTarget
            ? {
                id: ratingTarget.id,
                title: ratingTarget.title,
                subtitle: ratingTarget.subtitle,
                seriesLabel: ratingTarget.seriesLabel,
                year: ratingTarget.year,
                rating: 0,
                reviews: 0,
                image: ratingTarget.image || "📚",
              }
            : null
        }
        onSubmit={() => {
          setModalOpen(false);
          setRatingTarget(null);
          fetchUserRatings();
        }}
      />
    </ThemeWrapper>
  );
}
