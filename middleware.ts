export { default } from "next-auth/middleware"

export const config = {
  matcher: [
    // Protect these routes - require authentication
    "/profile/:path*",
    // Add more protected routes here
  ]
}