"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, TrendingUp, Sparkles, User, BookMarked } from "lucide-react";
import { useSession } from "next-auth/react";
import Navbar from "../../components/Navbar";
import ItemCard from "../../components/ItemCard";
import RatingModal from "../../components/RatingModal";
import SearchFilter from "../../components/SearchAndFilter";
import ThemeWrapper from "../../components/ThemeWrapper";
import OLStatusBanner from "../../components/OLStatusBanner";
import {
  fetchPopularBooks,
  fetchNewReleases,
  searchBooks,
  fetchBookById,
  getUniqueBookGenres,
  parseSeriesLabel,
  BookItem,
} from "../../lib/booksApi";

type ViewMode = "popular" | "new-releases";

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

export default function BooksPage() {
  const { data: session } = useSession();
  const router = useRouter();

  const [viewMode, setViewMode] = useState<ViewMode>("popular");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFilter, setSearchFilter] = useState<"all" | "books" | "authors">("all");
  const [selectedGenre, setSelectedGenre] = useState("All");
  const [filterOpen, setFilterOpen] = useState(false);
  const [items, setItems] = useState<BookItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState<BookItem | null>(null);
  const [selectedSeriesLabel, setSelectedSeriesLabel] = useState<string | null>(null);
  const [userRatings, setUserRatings] = useState<
    Map<string, { rating: number; scale: string }>
  >(new Map());
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const [retrying, setRetrying] = useState(false);

  const userScale = session?.user?.ratingScale || "5";
  const genres = getUniqueBookGenres(items);

  // ── Load default content ──────────────────────────────────────────────────

  const loadDefault = useCallback(async (mode: ViewMode) => {
    setLoading(true);
    const online = await checkApiStatus();
    setApiOnline(online);
    if (!online) { setLoading(false); return; }
    try {
      const data = mode === "popular"
        ? await fetchPopularBooks()
        : await fetchNewReleases();
      setItems(data);
    } catch (err) {
      console.error("Error loading books:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleRetry = async () => {
    setRetrying(true);
    const online = await checkApiStatus();
    setApiOnline(online);
    setRetrying(false);
    if (online) loadDefault(viewMode);
  };

  // ── User ratings ──────────────────────────────────────────────────────────

  const fetchUserRatings = async () => {
    if (!session?.user) return;
    try {
      const [bookRes, authorRes] = await Promise.all([
        fetch("/api/ratings/user?itemType=book"),
        fetch("/api/ratings/user?itemType=book-author"),
      ]);
      const map = new Map<string, { rating: number; scale: string }>();
      if (bookRes.ok) {
        const data = await bookRes.json();
        for (const r of data)
          map.set(r.itemId, { rating: r.rating, scale: r.ratingScale || "5" });
      }
      if (authorRes.ok) {
        const data = await authorRes.json();
        for (const r of data)
          map.set(r.itemId, { rating: r.rating, scale: r.ratingScale || "5" });
      }
      setUserRatings(map);
    } catch { /* silent */ }
  };

  useEffect(() => { loadDefault(viewMode); }, []);
  useEffect(() => { fetchUserRatings(); }, [session]);

  // Switch tabs (only when not searching)
  const handleViewMode = (mode: ViewMode) => {
    if (mode === viewMode) return;
    setViewMode(mode);
    setSelectedGenre("All");
    if (!searchQuery.trim()) loadDefault(mode);
  };

  // Reset search filter when search is cleared
  useEffect(() => {
    if (!searchQuery.trim()) setSearchFilter("all");
  }, [searchQuery]);

  // Debounced search
  useEffect(() => {
    if (apiOnline === false) return;
    if (!searchQuery.trim()) {
      loadDefault(viewMode);
      return;
    }
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const results = await searchBooks(searchQuery);
        setItems(results);
      } catch (err) {
        console.error("Error searching books:", err);
      } finally {
        setLoading(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [searchQuery, apiOnline]);

  // ── Interactions ──────────────────────────────────────────────────────────

  const handleItemClick = (item: BookItem) => {
    if (item.kind === "author") {
      router.push(`/books/author/${encodeURIComponent(item.id)}`);
      return;
    }
    setSelectedSeriesLabel(null);
    setSelectedItem(item);

    const labelFromItem = parseSeriesLabel(item.series);
    if (labelFromItem) {
      setSelectedSeriesLabel(labelFromItem);
    } else {
      fetchBookById(item.id)
        .then((work) => {
          if (work?.series?.length) {
            setSelectedSeriesLabel(parseSeriesLabel(work.series));
          }
        })
        .catch(() => {});
    }
  };

  // ── Filtering ─────────────────────────────────────────────────────────────

  const filteredItems = items
    .filter((item, index, self) => self.findIndex((i) => i.id === item.id) === index)
    .filter((item) => {
      if (searchQuery.trim()) {
        if (searchFilter === "books") return item.kind === "book";
        if (searchFilter === "authors") return item.kind === "author";
      }
      return true;
    })
    .filter(
      (item) =>
        selectedGenre === "All" ||
        item.genres.some((g) => g.toLowerCase() === selectedGenre.toLowerCase())
    );

  const bookCount = filteredItems.filter((i) => i.kind === "book").length;
  const authorCount = filteredItems.filter((i) => i.kind === "author").length;
  const statsLabel =
    authorCount > 0
      ? `${authorCount} author${authorCount !== 1 ? "s" : ""} · ${bookCount} book${bookCount !== 1 ? "s" : ""}`
      : `${bookCount} book${bookCount !== 1 ? "s" : ""}`;

  return (
    <ThemeWrapper theme="books">
      <Navbar activePage="books" />

      <div className="max-w-7xl mx-auto px-6 pt-12 pb-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-5xl font-bold text-white mb-2">Books</h1>
            <p className="text-white/70 text-lg">Discover and rate books and authors</p>
          </div>
          <div className="bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl px-4 py-2">
            <div className="flex items-center space-x-2">
              <BookOpen className="w-5 h-5 text-orange-400" />
              <span className="text-white font-semibold">{statsLabel}</span>
            </div>
          </div>
        </div>

        {/* Offline banner */}
        {apiOnline === false && (
          <div className="mb-6">
            <OLStatusBanner onRetry={handleRetry} retrying={retrying} />
          </div>
        )}

        {/* Tab toggle — hidden while searching */}
        {!searchQuery.trim() && (
          <div className="flex items-center gap-2 mb-6">
            <button
              onClick={() => handleViewMode("popular")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition border ${
                viewMode === "popular"
                  ? "bg-orange-600/20 border-orange-500/50 text-orange-300"
                  : "bg-white/5 border-white/10 text-white/50 hover:bg-white/10 hover:text-white/70"
              }`}
            >
              <TrendingUp className="w-4 h-4" />
              Popular
            </button>
            <button
              onClick={() => handleViewMode("new-releases")}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition border ${
                viewMode === "new-releases"
                  ? "bg-orange-600/20 border-orange-500/50 text-orange-300"
                  : "bg-white/5 border-white/10 text-white/50 hover:bg-white/10 hover:text-white/70"
              }`}
            >
              <Sparkles className="w-4 h-4" />
              New Releases
            </button>
          </div>
        )}

        {/* Search type filter — only visible while searching */}
        {searchQuery.trim() && (
          <div className="flex items-center gap-2 mb-4">
            {([
              { key: "all", label: "All", icon: BookOpen },
              { key: "books", label: "Books", icon: BookMarked },
              { key: "authors", label: "Authors", icon: User },
            ] as const).map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setSearchFilter(key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium transition border ${
                  searchFilter === key
                    ? "bg-orange-600/20 border-orange-500/50 text-orange-300"
                    : "bg-white/5 border-white/10 text-white/50 hover:bg-white/10 hover:text-white/70"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        )}

        {/* Search & Filter */}
        <SearchFilter
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          searchPlaceholder="Search books or authors..."
          filterOpen={filterOpen}
          onFilterToggle={() => setFilterOpen(!filterOpen)}
          filters={genres}
          selectedFilter={selectedGenre}
          onFilterSelect={setSelectedGenre}
          filterLabel="Filter by Genre"
        />

        {/* Loading */}
        {loading && apiOnline !== false && (
          <div className="text-center py-16">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-orange-500" />
            <p className="text-white/60 text-lg mt-4">Loading books...</p>
          </div>
        )}

        {/* Grid */}
        {!loading && apiOnline !== false && filteredItems.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map((item) => {
              const ur = userRatings.get(item.id);
              return (
                <ItemCard
                  key={item.id}
                  id={0}
                  title={item.title}
                  year={item.year}
                  category={item.kind === "author" ? "Author" : item.genres[0] ?? "Book"}
                  rating={item.rating}
                  reviews={item.reviews}
                  subtitle={item.subtitle || undefined}
                  image={item.image || (item.kind === "author" ? "" : "📚")}
                  isArtist={item.kind === "author"}
                  reviewsLabel={item.kind === "author" ? "books" : "reviews"}
                  maxRating={parseInt(userScale)}
                  userRating={ur?.rating}
                  userRatingScale={ur?.scale}
                  onClick={() => handleItemClick(item)}
                />
              );
            })}
          </div>
        )}

        {/* Empty state */}
        {!loading && apiOnline === true && filteredItems.length === 0 && (
          <div className="text-center py-16">
            <p className="text-white/60 text-lg">
              {searchQuery
                ? "No results found. Try a different search."
                : "No books found."}
            </p>
          </div>
        )}
      </div>

      {/* Rating Modal */}
      <RatingModal
        isOpen={selectedItem !== null}
        onClose={() => { setSelectedItem(null); setSelectedSeriesLabel(null); }}
        itemType="book"
        item={
          selectedItem
            ? {
                id: selectedItem.id,
                title: selectedItem.title,
                subtitle: selectedItem.subtitle || undefined,
                seriesLabel: selectedSeriesLabel ?? undefined,
                year: selectedItem.year || undefined,
                rating: 0,
                reviews: selectedItem.reviews,
                image: selectedItem.image || "📚",
                artistHref: selectedItem.authorId
                  ? `/books/author/${encodeURIComponent(selectedItem.authorId)}`
                  : undefined,
              }
            : null
        }
        onSubmit={() => { fetchUserRatings(); }}
      />
    </ThemeWrapper>
  );
}
