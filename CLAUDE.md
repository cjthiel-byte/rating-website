# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev              # Start development server (localhost:3000)
npm run build            # Build for production
npm run lint             # Run ESLint
npm run prisma:migrate   # Run Prisma migrations (reads prisma/.env)
npm run prisma:generate  # Regenerate Prisma client after schema changes
```

## Environment Setup

Two env files are required:

- `prisma/.env` — `DATABASE_URL` and `NEXTAUTH_URL`
- `.env` or `.env.local` (root) — `NEXTAUTH_SECRET` and `NEXT_PUBLIC_TMDB_API_KEY`

## Architecture

**Stack:** Next.js 15 App Router, React 19, TypeScript, Prisma (SQLite), NextAuth v4, Tailwind CSS

### Auth
`app/api/auth/[...nextauth]/route.ts` configures NextAuth with a credentials provider (email + bcrypt password), JWT sessions, and the Prisma adapter. The JWT and session callbacks propagate custom fields (`id`, `ratingScale`, `ratingPrecision`) onto `session.user`. The `authOptions` export is imported directly by other API routes for `getServerSession`.

### Database
Prisma with SQLite (`prisma/dev.db`). Core models: `User` (with `ratingScale`/`ratingPrecision` preferences), `Rating` (polymorphic via `itemId` + `itemType` with a unique constraint on `userId+itemId+itemType`), plus NextAuth tables (`Account`, `Session`, `VerificationToken`). The Prisma client singleton is in `lib/prisma.ts`.

### Rating System
Users configure a rating scale (`"5"` or `"10"`) and precision (`"whole"` or `"decimal"`). These preferences are stored on `User`, carried in the session, and used throughout:
- `lib/moviesApi.ts` converts TMDB's 0–10 ratings to the user's scale via `convertTMDBRating()`
- API routes validate submitted ratings against the user's configured min/max
- UI components receive `maxRating` and format display accordingly

### External Data
`lib/moviesApi.ts` wraps the TMDB API for movies. The books page (`app/books/page.tsx`) currently re-uses the movies API as a placeholder — a real books data source has not been integrated yet.

### Page Theming
`components/ThemeWrapper` applies per-section background gradients. Pass `theme="movies"` or `theme="books"` to get the section-specific color scheme.

### Component Conventions
Shared UI lives in `components/`. Key reusable pieces:
- `ItemCard` — displays a rateable item with poster, metadata, and click handler
- `RatingModal` — modal for submitting/editing a rating
- `SearchAndFilter` — search input + genre filter bar
- `Navbar` — top nav with `activePage` prop for highlighting
