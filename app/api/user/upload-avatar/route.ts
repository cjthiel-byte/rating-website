import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "../../auth/[...nextauth]/route";
import { prisma } from "../../../../lib/prisma";
import { writeFile } from "fs/promises";
import path from "path";

export async function POST(request: Request) {
    try {
        const session = await getServerSession(authOptions);

        if (!session?.user?.id) {
            return new NextResponse("Unauthorized", { status: 401 });
        }

        const formData = await request.formData();
        const file = formData.get("file") as File;
        if (!file) return new NextResponse("No file provided", { status: 400 });

        // ✅ Validate
        const allowedTypes = ["image/jpeg", "image/png"];
        if (!allowedTypes.includes(file.type.toLowerCase())) {
            return new NextResponse("Invalid file type.", { status: 400 });
        }
        if (file.size > 5 * 1024 * 1024) {
            return new NextResponse("Image must be less than 5MB", { status: 400 });
        }

        // ✅ Create a unique filename
        const fileExt = file.type.split("/")[1];
        const fileName = `${session.user.id}_${Date.now()}.${fileExt}`;

        // ✅ Write the file to the local /public/uploads directory
        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        const filePath = path.join(process.cwd(), "public", "uploads", fileName);
        await writeFile(filePath, buffer);

        // ✅ Generate a URL (relative to your site)
        const imageUrl = `/uploads/${fileName}`;

        // ✅ Save URL in the database (not the base64 image)
        const updatedUser = await prisma.user.update({
            where: { id: session.user.id },
            data: { image: imageUrl },
        });

        return NextResponse.json({ image: updatedUser.image });
    } catch (error) {
        console.error("UPLOAD_AVATAR_ERROR", error);
        return new NextResponse("Internal Server Error", { status: 500 });
    }
}
