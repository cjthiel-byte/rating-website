import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "../auth/[...nextauth]/route"
import { prisma } from "../../../lib/prisma"

// POST - Create or update a rating
export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return new NextResponse("Unauthorized", { status: 401 })
    }

    const body = await request.json()
    const { itemId, itemType, rating, ratingScale, review } = body;

    if (!itemId || !itemType || rating === undefined || rating === null) {
      return new NextResponse("Missing required fields", { status: 400 })
    }

    // Get user's rating scale preference
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { ratingScale: true, ratingPrecision: true }
    })

    const maxRating = parseInt(user?.ratingScale || '5')
    const minRating = user?.ratingPrecision === 'decimal' ? 0.5 : 1

    // Validate rating based on user's preferences
    if (rating < minRating || rating > maxRating) {
      return new NextResponse(`Rating must be between ${minRating} and ${maxRating}`, { status: 400 })
    }

    // Check if rating already exists
    const existingRating = await prisma.rating.findUnique({
      where: {
        userId_itemId_itemType: {
          userId: session.user.id,
          itemId: itemId.toString(),
          itemType: itemType,
        }
      }
    })

    let savedRating

    if (existingRating) {
      // Update existing rating
      savedRating = await prisma.rating.update({
        where: {
          id: existingRating.id
        },
        data: {
          rating,
          ratingScale: ratingScale || user?.ratingScale || '5', // Add this
          review: review || null,
        }
      })
    } else {
      // Create new rating
      savedRating = await prisma.rating.create({
        data: {
          userId: session.user.id,
          itemId: itemId.toString(),
          itemType,
          rating,
          ratingScale: ratingScale || user?.ratingScale || '5', // Add this
          review: review || null,
        }
      })
    }

    return NextResponse.json(savedRating)
  } catch (error) {
    console.log(error, 'RATING_ERROR')
    return new NextResponse("Internal Error", { status: 500 })
  }
}

// GET - Get user's rating for a specific item
export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return new NextResponse("Unauthorized", { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const itemId = searchParams.get('itemId')
    const itemType = searchParams.get('itemType')

    if (!itemId || !itemType) {
      return new NextResponse("Missing itemId or itemType", { status: 400 })
    }

    const rating = await prisma.rating.findUnique({
      where: {
        userId_itemId_itemType: {
          userId: session.user.id,
          itemId: itemId,
          itemType: itemType,
        }
      }
    })

    return NextResponse.json(rating)
  } catch (error) {
    console.log(error, 'GET_RATING_ERROR')
    return new NextResponse("Internal Error", { status: 500 })
  }
}