import { supabaseAdmin } from "../../../lib/supabase";
import VideoPlayer from "../../../components/VideoPlayer";
import { notFound } from "next/navigation";
import { AlertCircle, Lock } from "lucide-react";
import { headers } from "next/headers";
import { sign } from "jsonwebtoken";

// 1. منع الكاش نهائياً لضمان التحقق من التذكرة في كل طلب
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function WatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params; // id هنا هو معرف التذكرة (UUID)
  const headerList = await headers();

  const ip = headerList.get("x-forwarded-for")?.split(",")[0] ?? "127.0.0.1";
  const userAgent = headerList.get("user-agent") ?? "unknown";

  // حماية من البوتات ومعاينات الروابط (عشان اللينك ميتحرقش أول ما يتبعت واتساب)
  const isBot = /bot|facebook|whatsapp|telegram|twitter|preview/i.test(userAgent);

  // 2. جلب التذكرة من جدول video_links
  const { data: ticket, error: ticketError } = await supabaseAdmin
    .from("video_links")
    .select("*")
    .eq("id", id)
    .single();

  if (ticketError || !ticket) {
    console.error("❌ التذكرة غير موجودة:", id);
    return notFound();
  }

  // 3. التحقق إذا كانت التذكرة محروقة فعلياً
  if (ticket.is_viewed === true) {
    console.log("🚫 محاولة دخول لرابط محروق:", id);
    return notFound();
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not defined");

  // 4. توليد التوكن للتشغيل (صالح لـ 5 دقائق فقط للبدء)
  const playbackToken = sign(
    {
      videoId: ticket.video_path, // نمرر المسار الحقيقي للفيديو في التوكن
      ticketId: id,
      ip,
    },
    secret,
    { expiresIn: "5m" }
  );

  // 5. حرق التذكرة فوراً (فقط إذا كان الزائر إنسان)
  if (!isBot) {
    const { error: updateError } = await supabaseAdmin
      .from("video_links")
      .update({
        is_viewed: true,
        user_ip: ip,
        last_accessed_at: new Date().toISOString(), // 👈 التعديل هنا: ضفنا كلمة last_
      })
      .eq("id", id);

    if (updateError) {
      console.error("❌ فشل حرق التذكرة:", updateError.message);
    } else {
      console.log(`🔥 تم حرق التذكرة بنجاح: ${id} للفيديو: ${ticket.video_path}`);
    }
  }

  // ملاحظة: القيم التالية يفترض وجودها في السيشن أو بيانات الطالب، 
  // هنا نستخدم بيانات افتراضية أو نربطها ببيانات التذكرة إذا كنت تخزنها
  const userEmail = "Authorized Student"; 
  const userId = id.split("-")[0];

  return (
    <main className="min-h-screen bg-[#05070a] flex flex-col items-center justify-center p-6 md:p-24">
      <div className="max-w-5xl w-full space-y-8 select-none">
        
        <header className="flex flex-col md:flex-row justify-between items-center gap-6 pb-6 border-b border-white/5">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-amber-500/10 border border-amber-500/20 flex items-center justify-center rounded-xl">
              <Lock size={20} className="text-amber-500" />
            </div>
            <div>
              <h1 className="text-white text-xl font-black uppercase tracking-tight">
                Secure Session
              </h1>
              <p className="text-slate-500 text-[10px] font-mono uppercase tracking-widest">
                Ticket ID: {id.slice(0,8)}... | IP: {ip}
              </p>
            </div>
          </div>
          <div className="bg-emerald-500/10 border border-emerald-500/20 px-4 py-2 rounded-full flex items-center gap-2">
            <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
            <span className="text-emerald-500 text-[10px] font-black uppercase tracking-widest">
              Verified Access
            </span>
          </div>
        </header>

        <div className="rounded-3xl overflow-hidden border border-white/5 shadow-2xl bg-black">
          {/* نرسل الـ ticket.video_path (اسم المجلد) كمعرف للفيديو في الـ manifest */}
          <VideoPlayer
            src={`/api/video/manifest/${ticket.video_path}?token=${playbackToken}`}
            userId={userId}
            userEmail={userEmail}
            userIp={ip}
            sessionId={id.slice(0,8)}
          />
        </div>

        <footer className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center bg-white/[0.02] p-8 rounded-3xl border border-white/5">
          <div className="flex gap-4">
            <AlertCircle className="text-amber-500 shrink-0" size={20} />
            <p className="text-slate-400 text-xs leading-relaxed">
              <span className="text-white font-bold block mb-1">
                Security Protocol:
              </span>
              This link is single-use. Refreshing or closing this page will invalidate the access ticket. 
              Forensic data is attached to this session.
            </p>
          </div>
          <div className="text-[9px] font-mono text-slate-600 space-y-1 md:text-right uppercase">
            <p>Protocol: HLS-AES-128</p>
            <p>Ticket Status: Burned on Access</p>
            <p>Hardware ID: {userAgent.slice(0, 30)}...</p>
          </div>
        </footer>
      </div>
    </main>
  );
}