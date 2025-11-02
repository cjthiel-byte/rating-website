import NextAuth, { DefaultSession } from "next-auth"

declare module "next-auth" {
  interface Session {
    user: {
      id: string
      ratingScale?: string
      ratingPrecision?: string
    } & DefaultSession["user"]
  }

  interface User {
    id: string
    ratingScale?: string | null
    ratingPrecision?: string | null
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string
    ratingScale?: string | null
    ratingPrecision?: string | null
  }
}