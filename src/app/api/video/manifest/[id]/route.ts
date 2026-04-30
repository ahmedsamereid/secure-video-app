import { NextRequest, NextResponse } from "next/server";
import { verify } from "jsonwebtoken";
import fs from "fs/promises";
import path from "path";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const token = req.nextUrl.searchParams.get("token");

  try {
    if (!token) throw new Error("No Token");
    verify(token, process.env.JWT_SECRET!);

    const manifestPath = path.join(
      process.cwd(),
      "public",
      "streams",
      id,
      "playlist.m3u8"
    );
    const content = await fs.readFile(manifestPath, "utf-8");

    const updatedContent = content
      .split("\n")
      .map((line) => {
        const trimmed = line.trim();
        if (!trimmed) return line;

        // ← أهم سطر: معالجة EXT-X-KEY قبل أي حاجة تانية
        if (trimmed.startsWith("#EXT-X-KEY")) {
          return line.replace(
            /URI="([^"]+)"/,
            (_, uri) => {
              const sep = uri.includes("?") ? "&" : "?";
              return `URI="${uri}${sep}token=${token}"`;
            }
          );
        }

        // باقي التعليقات — تجاهل
        if (trimmed.startsWith("#")) return line;

        // سطور الـ segments (.ts)
        if (trimmed.endsWith(".ts")) {
          const segName = trimmed.split("/").pop();
          return `/streams/${id}/${segName}?token=${token}`;
        }

        return line;
      })
      .join("\n");

    // مؤقتاً للـ debug — احذفه بعد ما يشتغل
    console.log("[Manifest] Sending:\n", updatedContent);

    return new NextResponse(updatedContent, {
      headers: {
        "Content-Type": "application/vnd.apple.mpegurl",
        "Cache-Control": "no-store",
        "Access-Control-Allow-Origin": "*",
      },
    });
  } catch (err) {
    console.error("[Manifest] Error:", err);
    return new NextResponse("Forbidden", { status: 403 });
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, Content-Type",
    },
  });
}