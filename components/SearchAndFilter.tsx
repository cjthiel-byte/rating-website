"use client"

import React from 'react';
import { Search, Filter } from 'lucide-react';

interface SearchFilterProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  searchPlaceholder?: string;
  filterOpen: boolean;
  onFilterToggle: () => void;
  filters?: string[];
  selectedFilter?: string;
  onFilterSelect?: (filter: string) => void;
  filterLabel?: string;
}

export default function SearchFilter({
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Search...',
  filterOpen,
  onFilterToggle,
  filters = [],
  selectedFilter = 'All',
  onFilterSelect,
  filterLabel = 'Filter by Category',
}: SearchFilterProps) {
  return (
    <div>
      {/* Search and Filter Bar */}
      <div className="flex flex-col md:flex-row gap-4 mb-8">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-white/50 w-5 h-5" />
          <input
            type="text"
            placeholder={searchPlaceholder}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-white/10 backdrop-blur-lg border border-white/20 rounded-xl text-white placeholder-white/50 focus:outline-none focus:border-[var(--accent-from)] focus:ring-2 focus:ring-[var(--accent-to)]/50 transition"
          />
        </div>
        {filters.length > 0 && (
          <button
            onClick={onFilterToggle}
            className="px-6 py-3 bg-white/10 backdrop-blur-lg border border-white/20 rounded-xl text-white hover:bg-white/20 transition flex items-center space-x-2"
          >
            <Filter className="w-5 h-5" />
            <span>Filter</span>
          </button>
        )}
      </div>

      {/* Filter Options */}
      {filterOpen && filters.length > 0 && (
        <div className="mb-8 bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl p-6">
          <h3 className="text-white font-semibold mb-4">{filterLabel}</h3>
          <div className="flex flex-wrap gap-3">
            {filters.map((filter) => (
              <button
                key={filter}
                onClick={() => onFilterSelect?.(filter)}
                className={`px-4 py-2 rounded-lg transition ${
                  selectedFilter === filter
                    ? 'bg-gradient-to-r from-[var(--accent-from)] to-[var(--accent-to)] text-white border border-white'
                    : 'bg-white/10 text-white/70 hover:bg-white/20'
                }`}
              >
                {filter}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}