// components/ThemeWrapper.tsx
export default function ThemeWrapper({
  children,
  theme = "default",
}: {
  children: React.ReactNode;
  theme?: "default" | "movies" | "books" | "music" | "tv" | "video-games" | "podcasts";
}) {
  const themeClasses = {
    default:       "bg-[#080810]",
    movies:        "bg-gradient-to-b from-[#28081e] via-[#120810] to-[#080810]",
    books:         "bg-gradient-to-b from-[#281808] via-[#140e08] to-[#080810]",
    music:         "bg-gradient-to-b from-[#061628] via-[#080e18] to-[#080810]",
    tv:            "bg-gradient-to-b from-[#14082e] via-[#0c0818] to-[#080810]",
    "video-games": "bg-gradient-to-b from-[#041628] via-[#06101a] to-[#080810]",
    podcasts:      "bg-gradient-to-b from-[#280810] via-[#140810] to-[#080810]",
  };

  return (
    <div className={`min-h-screen ${themeClasses[theme]}`} data-theme={theme}>{children}</div>
  );
}
