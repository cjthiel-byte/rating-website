import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "../../auth/[...nextauth]/route"
import { prisma } from "../../../../lib/prisma"

// GET - Get all ratings by the current user
export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return new NextResponse("Unauthorized", { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const itemType = searchParams.get('itemType')

    const where: { userId: string; itemType?: string } = {
      userId: session.user.id
    }

    if (itemType) {
      where.itemType = itemType
    }

    const ratings = await prisma.rating.findMany({
      where,
      orderBy: {
        createdAt: 'desc'
      }
    })

    return NextResponse.json(ratings)
  } catch (error) {
    console.error('GET_USER_RATINGS_ERROR', error)
    return new NextResponse("Internal Error", { status: 500 })
  }
}