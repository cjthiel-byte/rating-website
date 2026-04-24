import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "../../../../lib/auth"
import { prisma } from "../../../../lib/prisma"

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return new NextResponse("Unauthorized", { status: 401 })
    }

    const { id: ratingId } = await params

    // Check if rating exists and belongs to user
    const rating = await prisma.rating.findUnique({
      where: {
        id: ratingId
      }
    })

    if (!rating) {
      return new NextResponse("Rating not found", { status: 404 })
    }

    if (rating.userId !== session.user.id) {
      return new NextResponse("Unauthorized", { status: 403 })
    }

    // Delete the rating
    await prisma.rating.delete({
      where: {
        id: ratingId
      }
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('DELETE_RATING_ERROR', error)
    return new NextResponse("Internal Error", { status: 500 })
  }
}