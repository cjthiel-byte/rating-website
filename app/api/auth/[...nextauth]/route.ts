import NextAuth, { NextAuthOptions } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import { PrismaAdapter } from "@auth/prisma-adapter"
import { prisma } from "../../../../lib/prisma"
import bcrypt from "bcryptjs"

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        console.log('Login attempt for:', credentials?.email); // Debug

        if (!credentials?.email || !credentials?.password) {
          console.log('Missing credentials'); // Debug
          throw new Error("Invalid credentials")
        }

        const user = await prisma.user.findUnique({
          where: {
            email: credentials.email
          }
        })

        console.log('User found:', !!user, 'Has password:', !!user?.password); // Debug

        if (!user || !user?.password) {
          console.log('User not found or no password'); // Debug
          throw new Error("Invalid credentials")
        }

        console.log('Comparing passwords...'); // Debug
        console.log('Stored password hash length:', user.password.length); // Debug
        console.log('Provided password length:', credentials.password.length); // Debug

        const isCorrectPassword = await bcrypt.compare(
          credentials.password,
          user.password
        )

        console.log('Password match:', isCorrectPassword); // Debug

        if (!isCorrectPassword) {
          console.log('Password incorrect'); // Debug
          throw new Error("Invalid credentials")
        }

        console.log('Login successful for user:', user.id); // Debug

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          image: user.image,
        }
      }
    })
  ],
  session: {
    strategy: "jwt"
  },
  pages: {
    signIn: "/auth",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id
        token.email = user.email
        token.name = user.name
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
        session.user.email = token.email as string
        session.user.name = token.name as string
      }
      return session
    }
  },
  secret: process.env.NEXTAUTH_SECRET,
  debug: true, // Add this temporarily to see more error details
}

const handler = NextAuth(authOptions)

export { handler as GET, handler as POST }