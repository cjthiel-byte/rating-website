// components/Layout.tsx
import React from "react";
import Link from "next/link";

type LayoutProps = {
  children: React.ReactNode;
};

export default function Layout({ children }: LayoutProps) {
  return (
    <div className="min-h-screen flex flex-col">
      <nav className="bg-gray-900 text-white px-6 py-4 flex justify-between items-center">
        <h1 className="text-xl font-bold">🎬 MovieRate</h1>
        <div className="space-x-6">
          <Link href="/">Home</Link>
          <Link href="/movies">Movies</Link>
          <Link href="/about">About</Link>
        </div>
      </nav>

      <main className="flex-grow bg-gray-100 p-8">{children}</main>

      <footer className="bg-gray-900 text-gray-400 text-center py-4">
        © {new Date().getFullYear()} MovieRate. All rights reserved.
      </footer>
    </div>
  );
}