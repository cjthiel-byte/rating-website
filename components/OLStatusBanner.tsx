"use client";

import React, { useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface OLStatusBannerProps {
  onRetry: () => void;
  retrying?: boolean;
}

export default function OLStatusBanner({ onRetry, retrying = false }: OLStatusBannerProps) {
  return (
    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
      <div className="flex items-start gap-3 flex-1">
        <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-amber-300 font-semibold text-sm">
            Book data is currently unavailable
          </p>
          <p className="text-amber-400/70 text-sm mt-0.5">
            We couldn&apos;t connect to the Google Books API. This is usually
            temporary — book ratings and browsing will resume once the
            connection is restored.
          </p>
        </div>
      </div>
      <button
        onClick={onRetry}
        disabled={retrying}
        className="flex items-center gap-2 px-4 py-2 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-sm font-medium rounded-xl transition disabled:opacity-50 flex-shrink-0"
      >
        <RefreshCw className={`w-4 h-4 ${retrying ? "animate-spin" : ""}`} />
        {retrying ? "Checking…" : "Retry"}
      </button>
    </div>
  );
}
