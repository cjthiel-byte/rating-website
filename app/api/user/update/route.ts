import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "../../auth/[...nextauth]/route"
import { prisma } from "../../../../lib/prisma"
import bcrypt from "bcryptjs"

export async function POST(request: Request) {
    try {
        const session = await getServerSession(authOptions)

        if (!session?.user?.id) {
            return new NextResponse("Unauthorized", { status: 401 })
        }

        const body = await request.json()
        const { name, email, currentPassword, newPassword, ratingScale, ratingPrecision } = body

        // Verify current password if changing password
        if (newPassword) {
            if (!currentPassword) {
                return new NextResponse("Current password required", { status: 400 })
            }

            const user = await prisma.user.findUnique({
                where: { id: session.user.id }
            })

            if (!user?.password) {
                return new NextResponse("User not found", { status: 404 })
            }

            const isCorrectPassword = await bcrypt.compare(
                currentPassword,
                user.password
            )

            if (!isCorrectPassword) {
                return new NextResponse("Current password is incorrect", { status: 400 })
            }
        }

        // Check if email is already taken by another user
        if (email && email !== session.user.email) {
            const existingUser = await prisma.user.findUnique({
                where: { email }
            })

            if (existingUser && existingUser.id !== session.user.id) {
                return new NextResponse("Email already in use", { status: 400 })
            }
        }

        // Prepare update data
        const updateData: { name?: string; email?: string; ratingScale?: string; ratingPrecision?: string; password?: string } = {}
        if (name) updateData.name = name
        if (email) updateData.email = email

        // ALWAYS update rating settings (this was the bug!)
        updateData.ratingScale = ratingScale || '5'
        updateData.ratingPrecision = ratingPrecision || 'whole'

        if (newPassword) {
            const hashedPassword = await bcrypt.hash(newPassword, 12)
            updateData.password = hashedPassword
        }

        const updatedUser = await prisma.user.update({
            where: { id: session.user.id },
            data: updateData
        })

        return NextResponse.json({
            name: updatedUser.name,
            email: updatedUser.email,
            image: updatedUser.image,
            ratingScale: updatedUser.ratingScale,
            ratingPrecision: updatedUser.ratingPrecision
        })
    } catch (error) {
        console.error('UPDATE_USER_ERROR:', error);
        return new NextResponse("Internal Error", { status: 500 })
    }
}