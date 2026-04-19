// components/ThemeWrapper.tsx
export default function ThemeWrapper({
  children,
  theme = "default",
}: {
  children: React.ReactNode;
  theme?: "default" | "movies" | "books" | "music" | "tv" | "video-games" | "podcasts";
}) {
  const themeClasses = {
    default: "bg-gradient-to-br from-slate-900 via-gray-900 to-slate-900",
    movies: "bg-gradient-to-br from-purple-900 via-pink-900 to-red-900",
    books: "bg-gradient-to-br from-orange-900 via-cream-900 to-yellow-900",
    music: "bg-gradient-to-br from-blue-900 via-cyan-900 to-sky-900",
    tv: "bg-gradient-to-br from-violet-900 via-purple-900 to-indigo-900",
    "video-games": "bg-gradient-to-br from-slate-900 via-violet-950 to-cyan-950",
    podcasts: "bg-gradient-to-br from-rose-950 via-rose-900 to-orange-950",
  };

  return (
    <div className={`min-h-screen ${themeClasses[theme]}`}>{children}</div>
  );
}