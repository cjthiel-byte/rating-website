import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "../../auth/[...nextauth]/route"
import { prisma } from "../../../../lib/prisma"
import bcrypt from "bcryptjs"

export async function POST(request: Request) {
    try {
        const session = await getServerSession(authOptions)
        console.log('Update API - Session:', session?.user?.id); // Debug

        if (!session?.user?.id) {
            return new NextResponse("Unauthorized", { status: 401 })
        }

        const body = await request.json()
        const { name, email, currentPassword, newPassword } = body

        console.log('Update request:', { name, email, hasCurrentPassword: !!currentPassword, hasNewPassword: !!newPassword }); // Debug

        // Verify current password if changing password
        if (newPassword) {
            if (!currentPassword) {
                console.log('Error: Current password required'); // Debug
                return new NextResponse("Current password required", { status: 400 })
            }

            const user = await prisma.user.findUnique({
                where: { id: session.user.id }
            })

            console.log('User found:', !!user, 'Has password:', !!user?.password); // Debug

            if (!user?.password) {
                console.log('Error: User not found or no password'); // Debug
                return new NextResponse("User not found", { status: 404 })
            }

            const isCorrectPassword = await bcrypt.compare(
                currentPassword,
                user.password
            )

            console.log('Current password correct:', isCorrectPassword); // Debug

            if (!isCorrectPassword) {
                console.log('Error: Current password is incorrect'); // Debug
                return new NextResponse("Current password is incorrect", { status: 400 })
            }
        }

        // Check if email is already taken by another user
        if (email && email !== session.user.email) {
            const existingUser = await prisma.user.findUnique({
                where: { email }
            })

            if (existingUser && existingUser.id !== session.user.id) {
                console.log('Error: Email already in use'); // Debug
                return new NextResponse("Email already in use", { status: 400 })
            }
        }

        // Prepare update data
        const updateData: any = {}
        if (name) updateData.name = name
        if (email) updateData.email = email
        if (newPassword) {
            const hashedPassword = await bcrypt.hash(newPassword, 12)
            updateData.password = hashedPassword
            console.log('New password hashed, length:', hashedPassword.length); // Debug
        }

        console.log('Updating user with data:', Object.keys(updateData)); // Debug

        // Update user
        const updatedUser = await prisma.user.update({
            where: { id: session.user.id },
            data: updateData
        })

        console.log('User updated successfully'); // Debug

        return NextResponse.json({
            name: updatedUser.name,
            email: updatedUser.email,
            image: updatedUser.image
        })
    } catch (error) {
        console.error('UPDATE_USER_ERROR:', error); // Debug
        return new NextResponse("Internal Error", { status: 500 })
    }
}