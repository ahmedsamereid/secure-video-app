import { NextRequest, NextResponse } from "next/server";
import { exec } from "child_process";
import { promisify } from "util";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto"; // 1. ضفنا مكتبة التشفير الخاصة بـ Node.js
import { supabase } from "../../../../lib/supabase";

const execPromise = promisify(exec);

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;
    const videoId = crypto.randomUUID();

    if (!file) return NextResponse.json({ error: "No file" }, { status: 400 });

    // 1. تجهيز الفولدرات
    const tempDir = path.join(process.cwd(), "temp");
    const outputDir = path.join(process.cwd(), "public", "streams", videoId);
    await fs.mkdir(tempDir, { recursive: true });
    await fs.mkdir(outputDir, { recursive: true });

    const tempFilePath = path.join(tempDir, `${videoId}.mp4`);
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(tempFilePath, buffer);

    // 2. توليد مفتاح التشفير (AES-128) - الحل البديل لـ OpenSSL
    const keyPath = path.join(outputDir, "video.key");
    const keyInfoPath = path.join(outputDir, "key_info.txt");
    
    // توليد 16 بايت عشوائي وحفظهم كملف .key مباشرة
    const randomKey = crypto.randomBytes(16);
    await fs.writeFile(keyPath, randomKey);

    // الرابط اللي المشغل هيروح يطلب منه المفتاح
    const keyUrl = `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/video/key?id=${videoId}`;
    
    // إنشاء ملف الـ key_info اللي FFmpeg محتاجه
    await fs.writeFile(keyInfoPath, `${keyUrl}\n${keyPath}`);

    // 3. طحن الفيديو باستخدام FFmpeg لـ HLS مشفر
    // تأكد إنك سطبت FFmpeg كـ Admin زي ما عملنا في الخطوة اللي فاتت
    const ffmpegCmd = `ffmpeg -i ${tempFilePath} -hls_time 10 -hls_key_info_file ${keyInfoPath} -hls_playlist_type vod -hls_segment_filename "${outputDir}/seg_%03d.ts" ${outputDir}/playlist.m3u8`;
    await execPromise(ffmpegCmd);

    // 4. تسجيل في الداتابيز (Supabase)
    const { data, error } = await supabase.from("videos").insert([
      { 
        id: videoId, 
        storage_path: `/streams/${videoId}/playlist.m3u8`,
        is_viewed: false,
        title: file.name 
      }
    ]).select().single();

    if (error) throw error;

    // مسح الملف المؤقت الأصلي لتوفير المساحة
    await fs.unlink(tempFilePath);

    return NextResponse.json({ success: true, id: data.id });
  } catch (error: any) {
    console.error("Encryption Error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}