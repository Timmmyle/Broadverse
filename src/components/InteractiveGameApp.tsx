"use client";

import React, { useEffect, useState, useRef, Suspense } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import Dashboard from "@/components/Dashboard";
import GameRoomView from "@/components/GameRoomView";
import { useSearchParams } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { useAlert } from "@/components/providers/AlertProvider";
import { findRoomToRestore } from "@/lib/lobbyRoom";

interface InteractiveGameAppProps {
  gameType: "TIC_TAC_TOE" | "CARO" | "BATTLESHIP" | "BAU_CUA" | "O_AN_QUAN" | "WEREWOLF" | "BAI_GA";
  onExit?: () => void;
  /** Tạo ngay một phòng mời bạn thay vì vào đấu với bot. */
  createRoom?: boolean;
}

function InteractiveGameAppContent({ gameType, onExit, createRoom = false }: InteractiveGameAppProps) {
  const { profile, loading, loginGuest, refreshProfile } = useAuth();
  const { showAlert } = useAlert();
  const searchParams = useSearchParams();

  const [loggingInGuest, setLoggingInGuest] = useState(false);
  const [guestLoginError, setGuestLoginError] = useState("");
  const guestLoginAttemptedRef = useRef(false);

  const roomIdFromUrl = searchParams.get("joinRoom");

  // Trạng thái màn hình: Khởi tạo trực tiếp vào phòng chơi GAME thay vì dừng ở LOBBY
  const [screen, setScreen] = useState<"LOBBY" | "GAME">("GAME");
  const [gameConfig, setGameConfig] = useState<{
    gameType: "TIC_TAC_TOE" | "CARO" | "BATTLESHIP" | "BAU_CUA" | "O_AN_QUAN" | "WEREWOLF" | "BAI_GA";
    mode: "BOT" | "FRIEND" | "RANDOM";
    details: any;
  } | null>(createRoom ? null : {
    gameType,
    mode: roomIdFromUrl ? "FRIEND" : "BOT",
    details: roomIdFromUrl
      ? { roomId: roomIdFromUrl, isCreator: false }
      : (gameType === "WEREWOLF" ? {} : { difficulty: "EASY" }),
  });

  const [joiningRoom, setJoiningRoom] = useState(false);
  const [restoringMatch, setRestoringMatch] = useState(false);

  // 1. Tự động kích hoạt chế độ Khách (Guest) nếu user chưa đăng nhập
  useEffect(() => {
    if (!loading && !profile && !loggingInGuest && !guestLoginAttemptedRef.current) {
      guestLoginAttemptedRef.current = true;
      setLoggingInGuest(true);
      setGuestLoginError("");

      loginGuest()
        .catch((err) => {
          console.error("Lỗi tự động tạo tài khoản khách:", err);
          setGuestLoginError("Không thể kết nối tài khoản khách. Vui lòng bấm thử lại!");
        })
        .finally(() => {
          setLoggingInGuest(false);
        });
    }
  }, [loading, profile, loggingInGuest, loginGuest]);

  // 2. Tự động tạo phòng: Bầu Cua luôn cần (vì sử dụng server room state), game khác khi bấm "Tạo phòng mời bạn"
  const roomRequestedRef = useRef(false);
  useEffect(() => {
    if (loading || !profile || roomIdFromUrl || !(createRoom || gameType === "BAU_CUA")) return;
    if (roomRequestedRef.current) return;
    roomRequestedRef.current = true;

    const createFriendRoom = async () => {
      try {
        const res = await fetch("/api/match/create-friend", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ gameType, wager: 0 }),
        });
        if (res.ok) {
          const room = await res.json();
          setGameConfig({
            gameType,
            mode: "FRIEND",
            details: { roomId: room.id, isCreator: true },
          });
          return;
        }
      } catch (err) {
        console.error("Lỗi tự tạo phòng:", err);
      }
      if (createRoom) {
        showAlert("Chưa tạo được phòng, bạn thử lại nhé!");
        onExit?.();
      }
    };

    createFriendRoom();
  }, [loading, profile, roomIdFromUrl, gameType, createRoom, onExit, showAlert]);

  // 3. Kiểm tra tham số joinRoom trong URL để tự động vào phòng cờ của bạn bè
  useEffect(() => {
    if (loading || !profile) return;

    const roomId = searchParams.get("joinRoom");
    if (roomId && !joiningRoom) {
      setJoiningRoom(true);

      const joinFriendRoom = async () => {
        try {
          const res = await fetch("/api/match/join-friend", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ roomId }),
          });

          if (res.ok) {
            const room = await res.json();
            // Điều hướng thẳng vào phòng game
            setGameConfig({
              gameType: room.gameType as any,
              mode: "FRIEND",
              details: { roomId: room.id, isCreator: false },
            });
            setScreen("GAME");
            
            // Xóa query param khỏi URL
            const url = new URL(window.location.href);
            url.searchParams.delete("joinRoom");
            window.history.replaceState({}, "", url.toString());
          } else {
            const err = await res.json();
            showAlert(err.error || "Không thể tham gia phòng của bạn bè!");
            onExit?.();
          }
        } catch (err) {
          console.error("Lỗi tham gia phòng:", err);
        } finally {
          setJoiningRoom(false);
        }
      };

      joinFriendRoom();
    }
  }, [profile, loading, searchParams, joiningRoom, showAlert, onExit]);

  // 4. Tự động phục hồi trận đấu đang diễn ra khi người dùng tải lại trang (F5)
  useEffect(() => {
    if (loading || !profile || createRoom || searchParams.get("joinRoom")) return;

    const checkActiveMatch = async () => {
      setRestoringMatch(true);
      try {
        const restored = await findRoomToRestore();
        if (restored) {
          setGameConfig({
            gameType: restored.room.gameType as any,
            mode: restored.mode,
            details: { roomId: restored.room.id },
          });
          setScreen("GAME");
        }
      } catch (err) {
        console.error("Lỗi phục hồi trận:", err);
      } finally {
        setRestoringMatch(false);
      }
    };

    checkActiveMatch();
  }, [profile, loading, searchParams, createRoom]);

  // 5. Hiển thị màn hình chờ khi đang nạp phiên hoặc đang kích hoạt tài khoản Khách
  if (loading || loggingInGuest || (!profile && !guestLoginError)) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#0a0a0c] relative overflow-hidden select-none">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1c1c18_1px,transparent_1px),linear-gradient(to_bottom,#1c1c18_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-5 pointer-events-none"></div>
        <div className="absolute w-[250px] h-[250px] rounded-full bg-[#FF9F0A]/5 blur-[70px] pointer-events-none animate-pulse"></div>

        <div className="relative z-10 flex flex-col items-center space-y-6">
          <div className="relative w-20 h-20 overflow-hidden bg-[#1C1C18] rounded-2xl flex items-center justify-center shadow-lg shadow-[#FF9F0A]/10 border border-[#D4AF37]/30 animate-bounce p-3">
            <img src="/logo.png" className="w-full h-full object-contain animate-pulse" alt="Vuiga logo" />
            <div className="absolute -inset-1.5 border border-dashed border-[#D4AF37]/20 rounded-2xl animate-[spin_8s_linear_infinite]"></div>
          </div>

          <div className="text-center space-y-2">
            <h2 className="text-lg font-extrabold uppercase tracking-widest text-white">
              Vuiga<span className="text-[#FF9F0A]">.com</span>
            </h2>
            <div className="flex items-center justify-center gap-1.5 text-[12px] text-[#FF9F0A] uppercase font-mono tracking-widest animate-pulse">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>Đang kết nối tài khoản khách & vào phòng chơi...</span>
            </div>
          </div>

          <div className="w-40 h-1 bg-[#141412] border border-[#D4AF37]/15 rounded-full overflow-hidden relative">
            <div className="h-full bg-gradient-to-r from-[#D4AF37] to-[#FF9F0A] rounded-full absolute left-0 top-0 w-1/2 progress-bar-shimmer"></div>
          </div>
        </div>

        <style dangerouslySetInnerHTML={{ __html: `
          @keyframes progressMove {
            0% { left: -100%; }
            100% { left: 100%; }
          }
          .progress-bar-shimmer {
            width: 60%;
            animation: progressMove 1.5s infinite ease-in-out;
          }
        `}} />
      </div>
    );
  }

  if (createRoom && !gameConfig) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center gap-4 bg-[#0a0a0c] text-[#FF9F0A]">
        <RefreshCw className="w-10 h-10 animate-spin" />
        <p className="text-sm font-bold">Đang tạo phòng...</p>
      </div>
    );
  }

  // Nếu tạo tài khoản khách gặp lỗi và không có profile
  if (!profile) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#0a0a0c] text-white p-4">
        <div className="pixel-box p-6 max-w-sm w-full bg-[#1C1C18] border border-rose-500/40 text-center space-y-4">
          <p className="text-sm text-rose-300 font-bold">{guestLoginError || "Chưa thể kết nối tài khoản khách"}</p>
          <div className="flex flex-col gap-2">
            <button
              onClick={() => {
                guestLoginAttemptedRef.current = false;
                setLoggingInGuest(true);
                loginGuest().finally(() => setLoggingInGuest(false));
              }}
              className="pixel-btn pixel-btn-yellow w-full py-3 text-xs font-bold"
            >
              Thử lại
            </button>
            {onExit && (
              <button
                onClick={onExit}
                className="pixel-btn pixel-btn-gray w-full py-2.5 text-xs font-semibold"
              >
                Quay lại trang game
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Vào phòng game
  const handleSelectGame = (
    game: "TIC_TAC_TOE" | "CARO" | "BATTLESHIP" | "BAU_CUA" | "O_AN_QUAN" | "WEREWOLF" | "BAI_GA",
    mode: "BOT" | "FRIEND" | "RANDOM",
    details: any
  ) => {
    setGameConfig({ gameType: game, mode, details });
    setScreen("GAME");
  };

  // Chơi lại cùng nhóm: chuyển sang phòng mới
  const handleChangeRoom = (roomId: string) => {
    setGameConfig((config) => config && { ...config, mode: "FRIEND", details: { roomId } });
  };

  // Quay lại sảnh chính hoặc đóng chế độ chơi
  const handleBackToLobby = () => {
    // Rời phòng chờ thì nhận lại cược ngay; server bỏ qua nếu trận đã bắt đầu
    const { roomId, isSpectator } = gameConfig?.details ?? {};
    if (gameConfig?.mode === "FRIEND" && roomId && !isSpectator) {
      fetch("/api/match/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId }),
        keepalive: true,
      }).then(() => refreshProfile()).catch((err) => console.error("Lỗi rời phòng chờ:", err));
    }
    localStorage.setItem("game_played", "true");
    if (onExit) {
      onExit();
    } else {
      setScreen("LOBBY");
      setGameConfig(null);
    }
  };

  return (
    <>
      {screen === "LOBBY" ? (
        <Dashboard onSelectGame={handleSelectGame} initialGame={gameType} />
      ) : (
        gameConfig && (
          <GameRoomView
            gameType={gameConfig.gameType}
            mode={gameConfig.mode}
            details={gameConfig.details}
            onBack={handleBackToLobby}
            onChangeRoom={handleChangeRoom}
          />
        )
      )}
    </>
  );
}

export default function InteractiveGameApp(props: InteractiveGameAppProps) {
  return (
    <Suspense fallback={
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#0a0a0c] scanlines">
        <RefreshCw className="w-10 h-10 text-pixel-yellow animate-spin" />
        <h2 className="text-xs text-pixel-yellow uppercase mt-4 tracking-widest animate-pulse">
          BOOTING UP...
        </h2>
      </div>
    }>
      <InteractiveGameAppContent {...props} />
    </Suspense>
  );
}
