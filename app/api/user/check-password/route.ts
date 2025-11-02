import { NextResponse } from "next/server"
import { getServerSession } from "next-auth"
import { authOptions } from "../../auth/[...nextauth]/route"
import { prisma } from "../../../../lib/prisma"

export async function GET(request: Request) {
    try {
        const session = await getServerSession(authOptions)

        if (!session?.user?.id) {
            return new NextResponse("Unauthorized", { status: 401 })
        }

        const user = await prisma.user.findUnique({
            where: { id: session.user.id },
            select: {
                id: true,
                email: true,
                password: true,
            }
        })

        return NextResponse.json({
            userId: user?.id,
            email: user?.email,
            hasPassword: !!user?.password,
            passwordHashLength: user?.password?.length,
            passwordHashPreview: user?.password?.substring(0, 20) + '...',
        })
    } catch (error) {
        console.error('CHECK_PASSWORD_ERROR:', error)
        return new NextResponse("Internal Error", { status: 500 })
    }
}