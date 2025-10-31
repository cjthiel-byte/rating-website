import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "../../auth/[...nextauth]/route"
import { prisma } from "../../../../lib/prisma"

export async function POST(request: Request) {
    try {
        const session = await getServerSession(authOptions)

        if (!session?.user?.id) {
            return new NextResponse("Unauthorized", { status: 401 })
        }

        const formData = await request.formData()
        const file = formData.get('file') as File

        if (!file) {
            return new NextResponse("No file provided", { status: 400 })
        }

        // Validate file type - only JPEG and PNG
        const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
        if (!allowedTypes.includes(file.type.toLowerCase())) {
            return new NextResponse("Invalid file type. Only JPEG and PNG images are allowed.", { status: 400 })
        }

        // Validate file size (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            return new NextResponse("Image must be less than 5MB", { status: 400 })
        }

        // Convert file to base64 for storage (in production, use cloud storage like S3)
        const bytes = await file.arrayBuffer()
        const buffer = Buffer.from(bytes)
        const base64 = buffer.toString('base64')
        const dataUrl = `data:${file.type};base64,${base64}`

        // Update user with new image
        const updatedUser = await prisma.user.update({
            where: { id: session.user.id },
            data: { image: dataUrl }
        })

        return NextResponse.json({ image: updatedUser.image })
    } catch (error) {
        console.log(error, 'UPLOAD_AVATAR_ERROR')
        return new NextResponse("Internal Error", { status: 500 })
    }
}