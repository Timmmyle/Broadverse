"use client";

import React, { useState, useEffect, Suspense } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";
import { Gamepad2, RefreshCw } from "lucide-react";

// Lazily load the heavy interactive game app ONLY when play mode is activated
const InteractiveGameApp = dynamic(
  () => import("./InteractiveGameApp"),
  {
    ssr: false,
    loading: () => (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#0a0a0c] scanlines">
        <RefreshCw className="w-10 h-10 text-[#D4AF37] animate-spin" />
        <h2 className="text-xs text-[#D4AF37] uppercase mt-4 tracking-widest animate-pulse">
          ĐANG TẢI HỆ THỐNG ĐẤU TRƯỜNG...
        </h2>
      </div>
    ),
  }
);

interface GameLandingPageClientProps {
  gameType: "TIC_TAC_TOE" | "CARO" | "BATTLESHIP" | "BAU_CUA" | "O_AN_QUAN" | "WEREWOLF" | "BAI_GA";
  gameName: string;
  emoji: string;
}

function GameLandingPageClientContent({
  gameType,
  gameName,
  emoji,
}: GameLandingPageClientProps) {
  const [playModeActive, setPlayModeActive] = useState(false);
  const [createRoom, setCreateRoom] = useState(false);
  const [mounted, setMounted] = useState(false);
  const searchParams = useSearchParams();

  useEffect(() => {
    setMounted(true);
  }, []);

  // Tự động kích hoạt chế độ chơi nếu URL có ?play=true hoặc mã phòng bạn bè ?joinRoom=...
  useEffect(() => {
    if (searchParams.get("play") === "true" || searchParams.get("joinRoom")) {
      setPlayModeActive(true);
    }
  }, [searchParams]);

  // Khóa cuộn trang nền khi đang trong phòng chơi để giao diện toàn màn hình mượt mà
  useEffect(() => {
    if (playModeActive) {
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = "";
      };
    }
  }, [playModeActive]);

  const handleExitPlayMode = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("play");
    url.searchParams.delete("joinRoom");
    window.history.replaceState({}, "", url.toString());
    setPlayModeActive(false);
  };

  const handleStartPlay = (withNewRoom = false) => {
    setCreateRoom(withNewRoom);
    const url = new URL(window.location.href);
    url.searchParams.set("play", "true");
    window.history.pushState({}, "", url.toString());
    setPlayModeActive(true);
  };

  const isWerewolf = gameType === "WEREWOLF";

  return (
    <>
      <div className="flex flex-col items-center justify-center py-8">
        <div className="pixel-box p-8 w-full max-w-md bg-[#1C1C18]/90 border border-[#D4AF37]/25 shadow-[0_0_20px_rgba(212,175,55,0.08)] backdrop-blur-sm text-center relative z-20">
          <div className="w-20 h-20 rounded-2xl overflow-hidden bg-[#141412] border-2 border-[#D4AF37]/30 flex items-center justify-center shadow-lg mx-auto mb-6 relative group">
            <img src="/logo.png" className="w-14 h-14 object-contain animate-pulse" alt="Vuiga Mascot" />
            <div className="absolute -inset-1 border border-dashed border-[#D4AF37]/20 rounded-2xl animate-[spin_12s_linear_infinite]"></div>
          </div>

          <h3 className="text-xl font-bold uppercase tracking-wider text-white mb-2">
            Sẵn Sàng Nhập Cuộc?
          </h3>
          <p className="text-xs text-[#F3E5AB]/70 mb-6 leading-relaxed">
            {isWerewolf
              ? "Tạo phòng rồi gửi link cho bạn bè, 6 đến 12 người. Thiếu người thì bot vào thay."
              : "Tạo phòng đấu cực nhanh, mời bạn bè cùng chiến hoặc leo rank xếp hạng với các kỳ thủ toàn quốc."}
          </p>

          <button
            onClick={() => handleStartPlay(isWerewolf)}
            className="pixel-btn pixel-btn-yellow w-full py-4 text-base font-bold flex items-center justify-center gap-3 transition cursor-pointer group hover:scale-[1.02] active:scale-[0.98]"
          >
            <span className="text-xl group-hover:animate-bounce">{emoji}</span>
            <span>{isWerewolf ? "Tạo phòng mời bạn" : `Chơi ${gameName} Ngay`}</span>
            <Gamepad2 className="w-5 h-5 ml-1 transition-transform group-hover:translate-x-1" />
          </button>

          {isWerewolf && (
            <button
              onClick={() => handleStartPlay()}
              className="pixel-btn pixel-btn-gray w-full py-3 mt-3 text-sm font-semibold cursor-pointer"
            >
              Chơi thử một mình với bot
            </button>
          )}

          <div className="mt-4 flex items-center justify-center gap-4 text-[10px] text-[#F3E5AB]/50">
            <span>⚡ Miễn phí 100%</span>
            <span>•</span>
            <span>🎮 Chơi trên trình duyệt</span>
            <span>•</span>
            <span>👥 Không cần tải app</span>
          </div>
        </div>
      </div>

      {/* Khi kích hoạt chế độ chơi, render phòng chơi toàn màn hình (Full Screen Modal/Portal) */}
      {playModeActive && mounted && createPortal(
        <div className="fixed inset-0 z-[100] bg-[#0a0a0c] min-h-screen w-screen overflow-y-auto">
          <InteractiveGameApp
            gameType={gameType}
            onExit={handleExitPlayMode}
            createRoom={createRoom}
          />
        </div>,
        document.body
      )}
    </>
  );
}

export default function GameLandingPageClient(props: GameLandingPageClientProps) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col items-center justify-center py-8">
          <div className="pixel-box p-8 w-full max-w-md bg-[#1C1C18]/90 border border-[#D4AF37]/25 text-center flex items-center justify-center">
            <RefreshCw className="w-6 h-6 text-[#D4AF37] animate-spin" />
          </div>
        </div>
      }
    >
      <GameLandingPageClientContent {...props} />
    </Suspense>
  );
}
