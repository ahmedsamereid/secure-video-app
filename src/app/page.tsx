"use client";
import React, { useState, useRef, useEffect } from 'react';
import { v4 as uuidv4 } from "uuid";
import { supabase } from "../lib/supabase";
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Upload, Video, Settings, Key, Copy, Zap, Eye, 
  ShieldCheck, Lock, Trash2, Activity, Users, RefreshCw
} from 'lucide-react';

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState('Upload');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [loading, setLoading] = useState(true);
  const [generatedLink, setGeneratedLink] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [videos, setVideos] = useState<any[]>([]);
  const [accessLogs, setAccessLogs] = useState<any[]>([]);

  // 1. جلب الفيديوهات (الزتونة: بنجمعهم عشان نعرض كل فيديو كـ Master مرة واحدة بس)
  const fetchVideosData = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('video_links') // بنقرأ من جدول اللينكات
      .select('*')
      .order('created_at', { ascending: false });

    if (data) {
      // فلترة عشان نعرض الفيديو الأساسي مرة واحدة بس بناءً على video_path
      const uniqueVideos = Array.from(new Set(data.map(item => item.video_path)))
        .map(path => data.find(item => item.video_path === path));
      setVideos(uniqueVideos);
    }
    setLoading(false);
  };

  // 2. جلب سجلات الوصول (دي غرفة المراقبة اللي بتعرض كل التذاكر اللي اتولدت)
  const fetchLogs = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('video_links')
      .select('*')
      .order('created_at', { ascending: false });
    if (data) setAccessLogs(data);
    setLoading(false);
  };

  useEffect(() => {
    if (activeTab === 'Videos') fetchVideosData();
    if (activeTab === 'Access Control') fetchLogs();
  }, [activeTab]);

  // 3. دالة تفريخ الروابط (بتعمل تذكرة جديدة تماماً للطالب)
  const generateStudentLink = async (videoPath: string) => {
    const newLinkId = uuidv4(); // ID جديد للينك
    const { error } = await supabase.from('video_links').insert([
      { 
        id: newLinkId, 
        video_path: videoPath, // بيشاور على نفس الفيديو
        is_viewed: false 
      }
    ]);

    if (!error) {
      const newUrl = `${window.location.origin}/watch/${newLinkId}`;
      navigator.clipboard.writeText(newUrl);
      alert(`تم إنشاء تذكرة جديدة بنجاح ونسخها للحافظة!\nالرابط: ${newUrl}`);
      fetchLogs(); // تحديث جدول المراقبة
    } else {
      alert("حدث خطأ أثناء إنشاء التذكرة الجديدة.");
    }
  };

  // 4. معالجة الرفع والتحويل لـ HLS
  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    setUploadProgress(10);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/video/upload", {
        method: "POST",
        body: formData,
      });

      const result = await response.json();

      if (result.success) {
        setUploadProgress(100);
        
        const newLinkId = uuidv4(); 
        
        const { error: insertError } = await supabase.from('video_links').insert([
          { 
            id: newLinkId, 
            video_path: result.id, 
            is_viewed: false 
          }
        ]);

        if (!insertError) {
          setGeneratedLink(`${window.location.origin}/watch/${newLinkId}`);
          setFile(null);
          alert("تم رفع الفيديو وتشفيره وإنشاء أول تذكرة مشاهدة بنجاح!");
        } else {
          console.error("❌ فشل إنشاء تذكرة:", insertError);
          alert("الفيديو اترفع لكن فشل إنشاء الرابط في قاعدة البيانات.");
        }

      } else {
        throw new Error(result.error);
      }
    } catch (err) {
      console.error(err);
      alert("حدث خطأ أثناء المعالجة. تأكد من إعدادات السيرفر و FFmpeg.");
    } finally {
      setUploading(false);
    }
  };

  // 5. حذف الفيديو وكل تذاكره (للتنظيف)
  const deleteAsset = async (videoPath: string) => {
    if (!confirm("هل أنت متأكد من حذف هذا الفيديو وكل تذاكره نهائياً؟")) return;
    const { error } = await supabase.from("video_links").delete().eq("video_path", videoPath);
    if (!error) {
      fetchVideosData();
      fetchLogs();
    }
  };

  return (
    <div className="flex min-h-screen bg-[#05070a] text-zinc-400 font-sans">
      
      {/* Sidebar */}
      <aside className="w-64 border-r border-zinc-800/50 flex flex-col p-6 z-50 bg-[#05070a] fixed h-full">
        <div className="flex items-center gap-3 mb-10 px-2 cursor-pointer" onClick={() => setActiveTab('Upload')}>
          <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(79,70,229,0.4)]">
            <Lock size={16} className="text-white" />
          </div>
          <div className="leading-tight">
            <h1 className="text-white font-black text-sm tracking-tighter uppercase">Ephemeral</h1>
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Protocol</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          <NavItem icon={<Upload size={18}/>} label="Upload" active={activeTab === 'Upload'} onClick={() => setActiveTab('Upload')} />
          <NavItem icon={<Video size={18}/>} label="Videos" active={activeTab === 'Videos'} onClick={() => setActiveTab('Videos')} />
          <NavItem icon={<Activity size={18}/>} label="Access Control" active={activeTab === 'Access Control'} onClick={() => setActiveTab('Access Control')} />
          <NavItem icon={<Settings size={18}/>} label="Settings" active={activeTab === 'Settings'} onClick={() => setActiveTab('Settings')} />
        </nav>

        <div className="mt-auto p-4 rounded-xl bg-zinc-900/50 border border-zinc-800 mb-6 text-center">
            <p className="text-[10px] font-bold uppercase text-zinc-500 mb-2">Admin Panel</p>
            <div className="flex items-center gap-3 px-2">
                <div className="w-8 h-8 rounded-full bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 text-xs font-bold">A</div>
                <div className="text-left">
                    <p className="text-white text-xs font-bold">Master User</p>
                    <p className="text-[10px] text-emerald-500 flex items-center gap-1">
                    <span className="w-1 h-1 bg-emerald-500 rounded-full"></span> Online
                    </p>
                </div>
            </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 ml-64 p-12 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          
          <header className="text-center mb-16">
            <p className="text-indigo-500 text-[10px] font-bold tracking-[0.3em] uppercase mb-3">Ephemeral Storage Protocol</p>
            <h2 className="text-white text-4xl font-black tracking-tight mb-4">Secure Dashboard</h2>
            <p className="text-zinc-500 text-sm">Manage one-time encrypted video streams with HLS protection.</p>
          </header>

          <AnimatePresence mode="wait">
            {/* TAB: UPLOAD */}
            {activeTab === 'Upload' && (
              <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
                {/* ... Upload Section (No Changes) ... */}
                <section className="bg-[#0d1117] border border-zinc-800/50 rounded-2xl p-8">
                  <div className="flex items-center gap-3 mb-8 text-white font-bold text-sm uppercase tracking-widest">
                    <Upload size={18} className="text-indigo-400" /><h3>Upload Video</h3>
                  </div>
                  <div onClick={() => fileInputRef.current?.click()} className="border-2 border-dashed border-zinc-800 rounded-xl p-16 flex flex-col items-center justify-center gap-4 group hover:border-indigo-500/50 transition-all cursor-pointer bg-zinc-900/20">
                    <input type="file" ref={fileInputRef} className="hidden" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] || null)} />
                    <Upload size={32} className="text-indigo-500 group-hover:scale-110 transition-transform" />
                    <p className="text-zinc-300 text-xs font-bold">{file ? file.name : "Drop video here"}</p>
                  </div>
                </section>

                <section className="bg-[#0d1117] border border-zinc-800/50 rounded-2xl p-8">
                  <div className="flex items-center gap-3 mb-2 text-white font-bold text-sm uppercase tracking-widest">
                    <Key size={18} className="text-indigo-400" /><h3>Access Key</h3>
                  </div>
                  <p className="text-[10px] text-zinc-500 mb-8">Process video and generate a unique student ticket.</p>
                  <button onClick={handleUpload} disabled={uploading || !file} className="w-full py-4 bg-indigo-600 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-3 hover:bg-indigo-500 transition-all relative overflow-hidden disabled:opacity-50">
                    <span className="relative z-10">{uploading ? `Encrypting ${uploadProgress}%` : "Generate Access Key"}</span>
                    {uploading && <motion.div initial={{ width: 0 }} animate={{ width: `${uploadProgress}%` }} className="absolute inset-0 bg-indigo-400/30 z-0" />}
                  </button>
                  <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 mt-6 flex items-center gap-4">
                    <code className="text-zinc-400 text-[10px] truncate flex-1">{generatedLink || "Waiting for upload..."}</code>
                    {generatedLink && (
                      <Copy size={14} className="text-indigo-400 cursor-pointer shrink-0" onClick={() => { navigator.clipboard.writeText(generatedLink); alert("Copied!"); }} />
                    )}
                  </div>
                </section>
              </motion.div>
            )}

            {/* TAB: VIDEOS (MANAGEMENT) */}
            {activeTab === 'Videos' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 mb-8">
                {loading
                  ? [1, 2, 3].map(i => <SkeletonCard key={i} />)
                  : videos.map((vid) => (
                    <div key={vid.video_path} className="bg-[#0d1117] border border-zinc-800/50 rounded-2xl p-5 group hover:border-indigo-500/30 transition-all shadow-xl relative">
                      
                      <div className="aspect-video bg-zinc-900 rounded-xl mb-4 relative overflow-hidden flex items-center justify-center border border-zinc-800">
                        <Video size={32} className="text-zinc-700" />
                        <button
                          onClick={() => deleteAsset(vid.video_path)}
                          className="absolute top-2 right-2 p-2 bg-red-500/10 hover:bg-red-500 text-red-500 hover:text-white rounded-lg transition-all opacity-0 group-hover:opacity-100 z-10"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      <div className="flex justify-between items-start mb-2">
                        <p className="text-white text-[11px] font-bold truncate max-w-[130px] font-mono" title={vid.video_path}>
                          {vid.video_path.slice(0, 15)}...
                        </p>
                        <span className="bg-indigo-500/10 text-indigo-400 text-[8px] px-2 py-0.5 rounded-full font-black tracking-widest">
                          MASTER
                        </span>
                      </div>

                      <div className="text-[10px] text-zinc-500 font-mono mb-4">
                        Added: {new Date(vid.created_at).toLocaleDateString('en-GB')}
                      </div>

                      {/* --- الزتونة الجديدة: زرار تفريخ اللينكات --- */}
                      <button
                        onClick={() => generateStudentLink(vid.video_path)}
                        className="w-full py-2.5 bg-indigo-600/20 hover:bg-indigo-600 text-indigo-400 hover:text-white rounded-xl text-[10px] font-black border border-indigo-500/30 transition-all flex items-center justify-center gap-2"
                      >
                        <Users size={14} />
                        Generate Student Ticket
                      </button>
                    </div>
                  ))
                }
              </motion.div>
            )}

            {/* TAB: ACCESS CONTROL (TABLE) */}
            {activeTab === 'Access Control' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="bg-[#0d1117] border border-zinc-800/50 rounded-2xl overflow-hidden mb-8">
                <table className="w-full text-left">
                  <thead className="bg-black/40 text-[9px] font-black uppercase text-zinc-500 border-b border-zinc-800">
                    <tr>
                      <th className="p-5">Ticket ID</th>
                      <th className="p-5">Target Video</th>
                      <th className="p-5">Last Access</th>
                      <th className="p-5">Student IP</th>
                      <th className="p-5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="text-[11px] font-mono">
                    {accessLogs.length > 0 ? accessLogs.map((log) => (
                      <tr key={log.id} className="border-b border-zinc-800/40 hover:bg-indigo-600/5">
                        <td className="p-5 text-white truncate max-w-[150px]">...{log.id.slice(0, 8)}</td>
                        <td className="p-5 text-zinc-400">{log.video_path.slice(0, 15)}...</td>
                        <td className="p-5 text-zinc-500">
                          {log.last_accessed_at ? new Date(log.last_accessed_at).toLocaleString('en-GB') : '---'}
                        </td>
                        <td className="p-5 text-indigo-400 font-bold">{log.user_ip || 'Waiting...'}</td>
                        <td className="p-5">
                          <span className={`px-2 py-0.5 rounded text-[8px] font-black ${log.is_viewed ? 'text-red-500' : 'text-emerald-500'}`}>
                            {log.is_viewed ? 'BURNED' : 'READY'}
                          </span>
                        </td>
                      </tr>
                    )) : (
                      <tr><td colSpan={5} className="p-10 text-center text-zinc-600">No records found.</td></tr>
                    )}
                  </tbody>
                </table>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom Features Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <FeatureCard icon={<ShieldCheck size={20}/>} title="HLS Encryption" desc="Videos are segmented into .m3u8 for high-level piracy protection." />
            <FeatureCard icon={<Lock size={20}/>} title="One-Time Ticket" desc="Once a student opens the link, it burns from the database." />
            <FeatureCard icon={<Zap size={20}/>} title="Instant Burn" desc="Real-time status updates ensure no link is reused." />
            <FeatureCard icon={<Eye size={20}/>} title="IP Tracking" desc="We log the first IP that accesses the asset for security." />
          </div>

        </div>
      </main>
    </div>
  );
}

// Sub-components
function NavItem({ icon, label, active, onClick }: { icon: any, label: string, active: boolean, onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-4 px-4 py-3 rounded-xl transition-all duration-300 text-sm font-bold ${active ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-900/20' : 'hover:bg-zinc-900 text-zinc-500 hover:text-zinc-300'}`}
    >
      {icon} {label}
    </button>
  );
}

function FeatureCard({ icon, title, desc }: { icon: any, title: string, desc: string }) {
  return (
    <div className="bg-[#0d1117] border border-zinc-800/50 p-6 rounded-2xl hover:bg-zinc-900/50 transition-colors">
      <div className="w-10 h-10 bg-indigo-500/10 rounded-xl flex items-center justify-center text-indigo-500 mb-6 border border-indigo-500/20">{icon}</div>
      <h4 className="text-white text-[10px] font-bold mb-3 uppercase tracking-tighter">{title}</h4>
      <p className="text-zinc-500 text-[10px] leading-relaxed font-medium">{desc}</p>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="bg-[#0d1117] border border-zinc-800/50 rounded-2xl p-5 animate-pulse">
      <div className="aspect-video bg-zinc-900 rounded-xl mb-4" />
      <div className="h-3 bg-zinc-900 rounded w-3/4 mb-4" />
      <div className="h-8 bg-zinc-900 rounded-xl w-full" />
    </div>
  );
}