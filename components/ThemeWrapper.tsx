// components/ThemeWrapper.tsx
export default function ThemeWrapper({
  children,
  theme = "default",
}: {
  children: React.ReactNode;
  theme?: "default" | "movies" | "books";
}) {
  const themeClasses = {
    default: "bg-gradient-to-br from-slate-900 via-gray-900 to-slate-900",
    movies: "bg-gradient-to-br from-purple-900 via-pink-900 to-red-900",
    books: "bg-gradient-to-br from-orange-900 via-cream-900 to-yellow-900",
  };

  return (
    <div className={`min-h-screen ${themeClasses[theme]}`}>{children}</div>
  );
}