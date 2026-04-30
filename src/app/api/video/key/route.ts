import { NextRequest, NextResponse } from "next/server";
import { verify } from "jsonwebtoken";
import fs from "fs/promises";
import path from "path";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  const token = searchParams.get("token");

  if (!id) return new NextResponse("ID Required", { status: 400 });

  // ← التحقق من التوكن قبل أي حاجة
  if (!token) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  try {
    const payload = verify(token, process.env.JWT_SECRET!) as any;

    // تأكد إن التوكن ده خاص بنفس الفيديو ده
    if (payload.videoId !== id) {
      return new NextResponse("Token/Video Mismatch", { status: 403 });
    }

    // تحقق من الـ IP
    const clientIp =
      req.headers.get("x-forwarded-for")?.split(",")[0] ?? "::1";
    if (payload.ip !== clientIp) {
      console.warn(`[Key] IP Mismatch — token: ${payload.ip} | req: ${clientIp}`);
      return new NextResponse("IP Mismatch", { status: 403 });
    }

    const keyPath = path.join(
      process.cwd(),
      "public",
      "streams",
      id,
      "video.key"
    );
    const keyBuffer = await fs.readFile(keyPath);

    return new NextResponse(keyBuffer, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (error) {
    console.error("[Key] Error:", error);
    return new NextResponse("Forbidden", { status: 403 });
  }
}