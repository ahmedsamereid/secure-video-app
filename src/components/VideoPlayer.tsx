"use client";
import React, { useEffect, useRef, useState } from "react";
import videojs from "video.js";
import "video.js/dist/video-js.css";

interface Props {
  src: string;
  userId: string;
  userEmail: string;
  userIp: string;
  sessionId: string;
}

export default function VideoPlayer({ src, userId, userEmail, userIp, sessionId }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<ReturnType<typeof videojs> | null>(null);

  const [wmPos, setWmPos] = useState({ top: "10%", left: "10%" });
  const [currentTime, setCurrentTime] = useState("");
  const [isReady, setIsReady] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setCurrentTime(new Date().toLocaleTimeString("en-GB"));
    const interval = setInterval(() => {
      setWmPos({
        top: `${Math.random() * 75 + 5}%`,
        left: `${Math.random() * 65 + 5}%`,
      });
      setCurrentTime(new Date().toLocaleTimeString("en-GB"));
    }, 20_000);
    return () => clearInterval(interval);
  }, []);

  // كل الحمايات هنا
  useEffect(() => {
    if (!isReady) return;

    const getVideo = () =>
      playerRef.current?.el()?.querySelector("video") as HTMLVideoElement | null;

    const blackout = () => {
      if (containerRef.current)
        containerRef.current.style.filter = "brightness(0)";
      getVideo()?.pause();
    };

    const restore = () => {
      if (containerRef.current)
        containerRef.current.style.filter = "";
    };

    // 1. Tab مخفي
    const handleVisibility = () => {
      document.hidden ? blackout() : restore();
    };

    // 2. Window blur — أي كليك برا المتصفح أو فتح برنامج فوقيه
    const handleBlur = () => blackout();
    const handleFocus = () => restore();

    // 3. منع PiP
    const handlePiP = () => {
      if (document.pictureInPictureElement) {
        document.exitPictureInPicture().catch(() => {});
        getVideo()?.pause();
      }
    };

    // 4. منع F12 و DevTools
    const blockDevTools = (e: KeyboardEvent) => {
      if (
        e.key === "F12" ||
        (e.ctrlKey && e.shiftKey && ["I", "J", "C", "K"].includes(e.key)) ||
        (e.ctrlKey && e.key === "U") ||
        (e.ctrlKey && e.key === "S")
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    // 5. منع right click
    const blockContext = (e: MouseEvent) => e.preventDefault();

    document.addEventListener("visibilitychange", handleVisibility);
    document.addEventListener("enterpictureinpicture", handlePiP);
    document.addEventListener("contextmenu", blockContext);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);
    window.addEventListener("keydown", blockDevTools);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      document.removeEventListener("enterpictureinpicture", handlePiP);
      document.removeEventListener("contextmenu", blockContext);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("keydown", blockDevTools);
    };
  }, [isReady]);

  useEffect(() => {
    if (!videoRef.current) return;
    if (playerRef.current) {
      playerRef.current.dispose();
      playerRef.current = null;
    }
    setIsReady(false);
    setHasError(false);

    const videoElement = document.createElement("video-js");
    videoElement.classList.add("vjs-big-play-centered");
    videoRef.current.appendChild(videoElement);

    const player = videojs(videoElement, {
      autoplay: false,
      controls: true,
      responsive: true,
      fluid: true,
      preload: "auto",
      html5: {
        vhs: {
          overrideNative: true,
          enableLowInitialPlaylist: true,
          smoothQualityChange: true,
        },
        nativeAudioTracks: false,
        nativeVideoTracks: false,
      },
    });

    playerRef.current = player;
    player.src({ src, type: "application/x-mpegURL" });
    player.on("ready", () => setIsReady(true));
    player.on("error", () => {
      const err = player.error();
      console.error(`[VideoPlayer] Error ${err?.code}: ${err?.message}`);
      setHasError(true);
    });

    return () => {
      if (playerRef.current) {
        playerRef.current.dispose();
        playerRef.current = null;
      }
    };
  }, [src]);

  return (
    <>
      <style>{`
        .vjs-custom-container .vjs-picture-in-picture-control {
          display: none !important;
        }
      `}</style>

      <div
        ref={containerRef}
        className="relative w-full rounded-2xl overflow-hidden shadow-2xl border border-white/5 bg-black select-none"
      >
        {!isReady && !hasError && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/80 backdrop-blur-sm">
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 rounded-full border-2 border-white/10 border-t-white/60 animate-spin" />
              <span className="text-white/40 text-xs font-mono tracking-widest uppercase">
                Loading
              </span>
            </div>
          </div>
        )}

        {hasError && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/90">
            <div className="flex flex-col items-center gap-2 text-center px-6">
              <span className="text-2xl">⚠️</span>
              <p className="text-white/60 text-sm font-mono">Failed to load stream</p>
              <button
                onClick={() => {
                  setHasError(false);
                  playerRef.current?.src({ src, type: "application/x-mpegURL" });
                  playerRef.current?.load();
                }}
                className="mt-2 px-4 py-1.5 text-xs font-mono text-white/70 border border-white/10 rounded-lg hover:bg-white/5 transition"
              >
                Retry
              </button>
            </div>
          </div>
        )}

        <div
          ref={videoRef}
          onContextMenu={(e) => e.preventDefault()}
          className="vjs-custom-container"
        />

        {/* Watermark واحد متحرك */}
        <div className="absolute inset-0 z-50 pointer-events-none overflow-hidden">
          <div
            className="absolute transition-all duration-[1500ms] ease-in-out"
            style={{ top: wmPos.top, left: wmPos.left }}
          >
            <div className="px-3 py-2 bg-black/60 rounded-lg border border-white/15">
              <div className="flex flex-col gap-0.5 font-mono text-[10px] font-bold text-white/70 uppercase tracking-tight leading-relaxed">
                <span>{userEmail}</span>
                <span>{userIp} · {sessionId.slice(0, 8)}</span>
                <span>{currentTime}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}