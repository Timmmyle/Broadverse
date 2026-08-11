"use client";

import React, { useState, useEffect, useRef } from "react";
import { ArrowLeft, Swords, Award, AlertTriangle, Clock, RefreshCw, Copy, Check, Send, Volume2, VolumeX, MessageSquare, Shield, Eye, Flame, User, UserX, Skull } from "lucide-react";
import confetti from "canvas-confetti";
import { sound } from "@/lib/sound";
import { WerewolfState, WerewolfPlayer, PlayerRole, ChatMessage } from "@/lib/werewolf/types";
import { PHASE_DURATIONS } from "@/lib/werewolf/constants";
import { initializeGame, moveToNextPhase, tickBots, addChatMessage } from "@/lib/werewolf/engine";
import { serializeStateForPlayer } from "@/lib/werewolf/serializer";
import { calculateRewards } from "@/lib/werewolf/reward";
import { createClient } from "@/lib/supabase/client";

interface WerewolfViewProps {
  mode: "BOT" | "FRIEND" | "RANDOM" | "LOCAL";
  details: {
    roomId?: string;
    isCreator?: boolean;
  };
  profile: any;
  onBack: () => void;
  refreshProfile: () => void;
}

export default function WerewolfView({ mode, details, profile, onBack, refreshProfile }: WerewolfViewProps) {
  const supabase = createClient();
  const roomId = details.roomId;

  // State chính của game
  const [gameState, setGameState] = useState<WerewolfState | null>(null);
  const [myRole, setMyRole] = useState<PlayerRole | null>(null);
  const [loading, setLoading] = useState(mode !== "BOT");
  const [errorMsg, setErrorMsg] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [activeMobileTab, setActiveMobileTab] = useState<"chat" | "logs">("chat");


  // Phase countdown timer
  const [timeLeft, setTimeLeft] = useState<number>(0);

  // Speak indicator state for user
  const [speakingPlayerId, setSpeakingPlayerId] = useState<string | null>(null);

  // Trạng thái hướng dẫn và thông báo chuyển lượt
  const [rolePopupDismissed, setRolePopupDismissed] = useState(false);

  // Quick Chat states
  const [qcCategory, setQcCategory] = useState<string | null>(null);
  const [qcAction, setQcAction] = useState<string | null>(null);
  const [qcTarget1, setQcTarget1] = useState<string>("");
  const [qcTarget2, setQcTarget2] = useState<string>("");
  const [qcRole, setQcRole] = useState<string>("");

  const [showTurnOverlay, setShowTurnOverlay] = useState(false);
  const [overlayText, setOverlayText] = useState("");
  const lastPhaseRef = useRef<string>("");

  // Refs for tracking states in loops
  const stateRef = useRef<WerewolfState | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Refs for auto scroll and scrolling behaviors
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const logScrollRef = useRef<HTMLDivElement>(null);
  const isSelfScrolledRef = useRef(false);
  const [showNewMessageIndicator, setShowNewMessageIndicator] = useState(false);

  const handleChatScroll = () => {
    const container = chatScrollRef.current;
    if (!container) return;
    const isAtBottom = container.scrollHeight - container.clientHeight - container.scrollTop < 45;
    if (isAtBottom) {
      isSelfScrolledRef.current = false;
      setShowNewMessageIndicator(false);
    } else {
      isSelfScrolledRef.current = true;
    }
  };

  // Auto scroll chat log
  useEffect(() => {
    const container = chatScrollRef.current;
    if (!container || !gameState || gameState.chat.length === 0) return;

    const lastMsg = gameState.chat[gameState.chat.length - 1];
    const sentByMe = lastMsg.senderId === profile.id;

    if (sentByMe || !isSelfScrolledRef.current) {
      container.scrollTop = container.scrollHeight;
      setShowNewMessageIndicator(false);
    } else {
      setShowNewMessageIndicator(true);
    }
  }, [gameState?.chat]);

  // Auto scroll log events
  useEffect(() => {
    const container = logScrollRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, [gameState?.logs]);

  useEffect(() => {
    stateRef.current = gameState;
  }, [gameState]);

  // Lắng nghe sự kiện chuyển phase để kích hoạt Overlay thông báo
  useEffect(() => {
    if (!gameState) return;
    const currentPhase = gameState.phase;
    
    if (currentPhase !== lastPhaseRef.current) {
      lastPhaseRef.current = currentPhase;
      
      const textMap: Record<string, string> = {
        LOBBY: "PHÒNG CHỜ ĐẤU 🎮",
        ROLE_REVEAL: "XEM VAI TRÒ BÍ MẬT 🔮",
        NIGHT_WOLF: "MA SÓI THỨC DẬY 🐺",
        NIGHT_SEER: "TIÊN TRI THỨC DẬY 🔮",
        NIGHT_GUARD: "BẢO VỆ THỨC DẬY 🛡",
        NIGHT_RESULT: "BÌNH MINH LÊN ☀",
        DAY_DISCUSSION: "BẮT ĐẦU THẢO LUẬN 💬",
        DAY_VOTE: "BỎ PHIẾU TREO CỔ 🗳",
        DAY_RESULT: "KẾT QUẢ BIỂU QUYẾT 📢",
        FINISHED: "TRẬN ĐẤU KẾT THÚC 🏆"
      };

      const message = textMap[currentPhase] || "ĐANG CHUYỂN PHÂN CẢNH...";
      setOverlayText(message);
      setShowTurnOverlay(true);

      // Kích hoạt âm thanh đặc trưng
      if (currentPhase === "NIGHT_WOLF") {
        playCustomSound("howl");
      } else if (currentPhase === "NIGHT_RESULT" || currentPhase === "DAY_DISCUSSION") {
        playCustomSound("sunrise");
      } else {
        playCustomSound("ready");
      }

      // Tự động tắt sau 1.5 giây
      const t = setTimeout(() => {
        setShowTurnOverlay(false);
      }, 1500);

      return () => clearTimeout(t);
    }
  }, [gameState?.phase]);

  // Khởi tạo audio context
  const initAudio = () => {
    if (!audioCtxRef.current && typeof window !== "undefined") {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  };

  // Phát âm thanh tổng hợp bằng Web Audio API
  const playCustomSound = (type: "howl" | "sunrise" | "tick" | "slash" | "ready") => {
    if (!soundEnabled) return;
    try {
      initAudio();
      const ctx = audioCtxRef.current;
      if (!ctx) return;
      if (ctx.state === "suspended") ctx.resume();

      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.connect(ctx.destination);

      if (type === "howl") {
        // Giả lập tiếng sói hú bí ẩn
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.connect(gain);
        
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.linearRampToValueAtTime(320, now + 0.6);
        osc.frequency.linearRampToValueAtTime(260, now + 1.2);
        osc.frequency.exponentialRampToValueAtTime(80, now + 2.2);

        gain.gain.setValueAtTime(0.01, now);
        gain.gain.linearRampToValueAtTime(0.08, now + 0.4);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);

        osc.start(now);
        osc.stop(now + 2.2);
      } else if (type === "sunrise") {
        // Tiếng chuông ban mai
        const notes = [261.63, 329.63, 392.00, 523.25]; // Đô, Mi, Sol, Đô (C4, E4, G4, C5)
        notes.forEach((freq, index) => {
          const osc = ctx.createOscillator();
          osc.type = "triangle";
          osc.connect(gain);
          osc.frequency.setValueAtTime(freq, now + index * 0.15);
          
          gain.gain.setValueAtTime(0.06, now + index * 0.15);
          gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.15 + 0.5);

          osc.start(now + index * 0.15);
          osc.stop(now + index * 0.15 + 0.5);
        });
      } else if (type === "tick") {
        // Tiếng gõ đồng hồ tích tắc
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.connect(gain);
        osc.frequency.setValueAtTime(1000, now);
        
        gain.gain.setValueAtTime(0.03, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

        osc.start(now);
        osc.stop(now + 0.05);
      } else if (type === "slash") {
        // Tiếng chém hành quyết
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.connect(gain);
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.exponentialRampToValueAtTime(40, now + 0.3);

        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

        osc.start(now);
        osc.stop(now + 0.35);
      } else if (type === "ready") {
        // Tiếng click sẵn sàng
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.connect(gain);
        osc.frequency.setValueAtTime(500, now);
        osc.frequency.exponentialRampToValueAtTime(900, now + 0.1);

        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

        osc.start(now);
        osc.stop(now + 0.1);
      }
    } catch (e) {
      console.error("Lỗi phát âm thanh:", e);
    }
  };

  // --- ENGINE CHƠI ĐƠN VỚI BOT (BOT MODE) ---
  const startBotGame = () => {
    // Khởi tạo phòng chơi với 1 người chơi thật và 3 Bots
    const initialPlayers = [
      { id: profile.id, username: profile.username, avatar: profile.avatarUrl || "avatar_chicken.png", isBot: false },
      { id: "bot_1", username: "Gà Sát Thủ 🤖", avatar: "avatar_chicken.png", isBot: true },
      { id: "bot_2", username: "Gà Thám Tử 🤖", avatar: "avatar_chicken.png", isBot: true },
      { id: "bot_3", username: "Gà Bảo Vệ 🤖", avatar: "avatar_chicken.png", isBot: true }
    ];

    const initialSettings = {
      bet: 0,
      mode: "BOT" as const
    };

    const initialBoard = initializeGame(initialPlayers, initialSettings);
    // Tự động gán ready cho bot
    initialBoard.players.forEach(p => {
      if (p.isBot) p.ready = true;
    });

    setGameState(initialBoard);
    setMyRole(initialBoard.secret.roles[profile.id]);
    setLoading(false);
  };

  const executeBotTick = async () => {
    const currentState = stateRef.current;
    if (!currentState || currentState.status !== "PLAYING") return;

    // 1. Force bots to make decisions before phase transition
    let state = currentState;
    if (state.phase === "NIGHT_WOLF") {
      state = tickBots(state);
      const secret = state.secret;
      const role = secret.roles[profile.id];
      if (role === "WEREWOLF" && !(secret as any).wolfAction) {
        const aliveOthers = state.players.filter(p => p.alive && p.id !== profile.id);
        if (aliveOthers.length > 0) {
          if (!secret.markedTarget) {
            (secret as any).wolfAction = "MARK";
            (secret as any).wolfTarget = aliveOthers[0].id;
          } else {
            (secret as any).wolfAction = "EXECUTE";
            (secret as any).wolfTarget = secret.markedTarget;
          }
        }
      }
    } 
    else if (state.phase === "NIGHT_SEER") {
      state = tickBots(state);
      const secret = state.secret;
      const role = secret.roles[profile.id];
      if (role === "SEER" && !(secret as any).seerTarget) {
        const aliveOthers = state.players.filter(p => p.alive && p.id !== profile.id);
        const uninspected = aliveOthers.filter(p => !secret.seerInspections?.[p.id]);
        if (uninspected.length > 0) {
          (secret as any).seerTarget = uninspected[0].id;
        }
      }
    }
    else if (state.phase === "NIGHT_GUARD") {
      state = tickBots(state);
      const secret = state.secret;
      const role = secret.roles[profile.id];
      if (role === "BODYGUARD" && !secret.guardTarget) {
        const lastGuarded = secret.lastGuardTarget;
        const protectable = state.players.filter(p => p.alive && p.id !== lastGuarded);
        const pool = protectable.length > 0 ? protectable : state.players.filter(p => p.alive);
        if (pool.length > 0) {
          secret.guardTarget = pool[0].id;
        }
      }
    } 
    else if (state.phase === "DAY_VOTE") {
      state = tickBots(state);
      // Default missing human votes
      if (!state.votes[profile.id] && state.players.find(p => p.id === profile.id)?.alive) {
        state.votes[profile.id] = "ABSTAIN";
      }
    }

    // 2. Chuyển phase tiếp theo
    let nextState = moveToNextPhase(state);

    // 3. Phát âm thanh theo phase mới
    if (nextState.phase === "NIGHT_WOLF") {
      playCustomSound("howl");
    } else if (nextState.phase === "NIGHT_RESULT" || nextState.phase === "DAY_DISCUSSION") {
      playCustomSound("sunrise");
    } else if (nextState.phase === "DAY_RESULT") {
      playCustomSound("slash");
    }

    // 4. Nếu game kết thúc, ghi nhận và gọi API bot-end để tăng tiến trình nhiệm vụ
    if (nextState.status === "FINISHED" && nextState.winner) {
      const won = (myRole === "WEREWOLF" && nextState.winner === "WEREWOLF") || (myRole !== "WEREWOLF" && nextState.winner === "VILLAGE");
      if (won) {
        confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
        sound.playWin();
      } else {
        sound.playLose();
      }

      try {
        await fetch("/api/match/bot-end", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ outcome: won ? "WIN" : "LOSE", gameType: "WEREWOLF" })
        });
        refreshProfile();
      } catch (e) {
        console.error(e);
      }
    }

    setGameState(nextState);
  };

  // Bot chat simulator interval (chạy độc lập trong discussion phase)
  useEffect(() => {
    if (mode !== "BOT" || !gameState || gameState.status !== "PLAYING" || gameState.phase !== "DAY_DISCUSSION") return;

    const chatInterval = setInterval(() => {
      setGameState(curr => {
        if (!curr || curr.phase !== "DAY_DISCUSSION") return curr;
        
        // Random chance for bot to chat
        const initialLen = curr.chat.length;
        const stateWithChat = tickBots(curr);
        
        if (stateWithChat.chat.length > initialLen) {
          // Trigger speaking animation for the last bot that chatted
          const newMsg = stateWithChat.chat[stateWithChat.chat.length - 1];
          setSpeakingPlayerId(newMsg.senderId);
          setTimeout(() => setSpeakingPlayerId(null), 2500);
          return stateWithChat;
        }
        return curr;
      });
    }, 4500);

    return () => clearInterval(chatInterval);
  }, [gameState?.phase, mode]);

  // --- ENGINE CHƠI ONLINE (FRIEND MODE) ---
  const fetchRoomState = async (showLoading = false) => {
    if (!roomId) return;
    if (showLoading) setLoading(true);
    try {
      const res = await fetch("/api/match/werewolf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "GET_ROOM", roomId })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.room) {
          const parsedState = JSON.parse(data.room.board) as WerewolfState;
          
          // Phát âm thanh khi đổi phase ở chế độ Online
          if (gameState && parsedState.phase !== gameState.phase) {
            if (parsedState.phase === "NIGHT_WOLF") playCustomSound("howl");
            else if (parsedState.phase === "NIGHT_RESULT" || parsedState.phase === "DAY_DISCUSSION") playCustomSound("sunrise");
            else if (parsedState.phase === "DAY_RESULT") playCustomSound("slash");
          }

          setGameState(parsedState);
          setMyRole((parsedState as any).myRole || null);
          setErrorMsg("");
        }
      } else {
        const err = await res.json();
        setErrorMsg(err.error || "Không thể đồng bộ dữ liệu phòng!");
      }
    } catch (e) {
      console.error(e);
      setErrorMsg("Mất kết nối máy chủ");
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  const handleAction = async (actionName: string, dataObj?: any) => {
    if (!roomId) return;
    try {
      const res = await fetch("/api/match/werewolf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: actionName, roomId, data: dataObj })
      });
      if (res.ok) {
        const result = await res.json();
        if (result.room) {
          const parsedState = JSON.parse(result.room.board) as WerewolfState;
          setGameState(parsedState);
          setMyRole((parsedState as any).myRole || null);
        }
      } else {
        const err = await res.json();
        alert(err.error || "Hành động thất bại!");
      }
    } catch (e) {
      console.error(e);
    }
  };

  // --- ĐĂNG KÝ REALTIME VÀ POLLING ---
  useEffect(() => {
    if (mode === "BOT") {
      startBotGame();
      return;
    }

    fetchRoomState(true);

    // Supabase Realtime channel
    const channel = supabase
      .channel(`room_${roomId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "GameRoom", filter: `id=eq.${roomId}` },
        async (payload: any) => {
          const updatedRoom = payload.new;
          const parsedState = JSON.parse(updatedRoom.board) as WerewolfState;
          setGameState(parsedState);
          refreshProfile();
        }
      )
      .subscribe();

    // Polling fallback
    const interval = setInterval(() => {
      fetchRoomState(false);
    }, 3500);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, [roomId, mode]);

  // --- LUỒNG BỘ ĐẾM GIỜ (TIMER COUNTDOWN) ---
  useEffect(() => {
    const handleTimer = () => {
      const curr = stateRef.current;
      if (!curr || curr.status !== "PLAYING") {
        setTimeLeft(0);
        return;
      }

      const diff = Math.max(0, Math.ceil((curr.phaseEndsAt - Date.now()) / 1000));
      setTimeLeft(diff);

      // Phát âm thanh tick-tock khi thời gian dưới 5s
      if (diff > 0 && diff <= 5) {
        playCustomSound("tick");
      }

      // Xử lý khi hết giờ
      if (diff === 0) {
        if (mode === "BOT") {
          executeBotTick();
        } else {
          // Trong chế độ online, chỉ chủ phòng (Creator) chịu trách nhiệm gửi request tick
          // để tránh việc các client đua nhau gửi gây lãng phí tài nguyên
          const isCreator = details.isCreator;
          if (isCreator) {
            fetchRoomState(false);
          }
        }
      }
    };

    timerRef.current = setInterval(handleTimer, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [mode, myRole]);

  const handleSendChat = async () => {
    if (!chatInput.trim() || !gameState) return;
    const text = chatInput.trim();
    setChatInput("");

    if (mode === "BOT") {
      setGameState(curr => {
        if (!curr) return null;
        return addChatMessage(curr, profile.id, profile.username, text);
      });
    } else {
      await handleAction("CHAT", { text });
    }
  };

  const handleSendQuickChat = async (text: string, metadata: any) => {
    if (!gameState) return;
    
    if (mode === "BOT") {
      setGameState(curr => {
        if (!curr) return null;
        return addChatMessage(curr, profile.id, profile.username, text, metadata);
      });
    } else {
      await handleAction("CHAT", { text, metadata });
    }

    // Reset QC selections
    setQcCategory(null);
    setQcAction(null);
    setQcTarget1("");
    setQcTarget2("");
    setQcRole("");
  };
  // Thực hiện hành động ban đêm
  const handleNightActionClick = async (type: "MARK" | "EXECUTE" | "CHANGE_TARGET" | "INSPECT" | "PROTECT", targetId: string) => {
    if (mode === "BOT") {
      setGameState(curr => {
        if (!curr) return null;
        const secret = curr.secret;
        
        if (myRole === "WEREWOLF") {
          (secret as any).wolfAction = type;
          (secret as any).wolfTarget = targetId;
        } else if (myRole === "SEER") {
          (secret as any).seerTarget = targetId;
          // Local Seer inspect reveal role immediately for client experience
          if (!secret.seerInspections) secret.seerInspections = {};
          secret.seerInspections[targetId] = true;
        } else if (myRole === "BODYGUARD") {
          secret.guardTarget = targetId;
        }

        // Fast transition if everyone acted in Bot mode
        curr.phaseEndsAt = Date.now() - 1000;
        return { ...curr };
      });
    } else {
      await handleAction("NIGHT_ACTION", { type, targetId });
    }
  };

  // Bỏ phiếu lynch treo cổ
  const handleVoteClick = async (targetId: string) => {
    if (mode === "BOT") {
      setGameState(curr => {
        if (!curr) return null;
        curr.votes[profile.id] = targetId;
        
        // Fast transition in bot mode
        curr.phaseEndsAt = Date.now() - 1000;
        return { ...curr };
      });
    } else {
      await handleAction("VOTE", { targetId });
    }
  };

  // Sao chép mã phòng
  const handleCopyLink = () => {
    if (typeof window === "undefined" || !roomId) return;
    const joinUrl = `${window.location.origin}?joinRoom=${roomId}`;
    navigator.clipboard.writeText(joinUrl);
    setCopiedLink(true);
    sound.playCoin();
    setTimeout(() => setCopiedLink(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#0d0a12] text-purple-400 font-mono">
        <RefreshCw className="w-10 h-10 animate-spin text-purple-500 mb-4" />
        <p className="animate-pulse">ĐANG VÀO PHÒNG MA SÓI...</p>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#0d0a12] text-red-400 font-mono p-4">
        <AlertTriangle className="w-12 h-12 text-red-500 mb-4" />
        <p className="text-center font-bold mb-4">{errorMsg}</p>
        <button onClick={onBack} className="py-2 px-6 rounded-lg bg-red-950 border border-red-500 text-white hover:bg-red-900 transition">
          Quay lại sảnh
        </button>
      </div>
    );
  }

  if (!gameState) return null;

  const isLobby = gameState.phase === "LOBBY";
  const currentMarkedId = gameState.secret?.markedTarget;
  const isAlive = gameState.players.find(p => p.id === profile.id)?.alive !== false;

  // Kiểu màu và banner theo phase
  const isNightTime = 
    gameState.phase === "NIGHT_WOLF" || 
    gameState.phase === "NIGHT_SEER" || 
    gameState.phase === "NIGHT_GUARD" || 
    gameState.phase === "ROLE_REVEAL";

  const themeBg = isNightTime 
    ? "bg-gradient-to-br from-[#0d0915] via-[#120e24] to-[#07050b]" 
    : "bg-gradient-to-br from-[#1c1808] via-[#12110c] to-[#080705]";

  // Quick Chat Helpers
  const otherPlayers = gameState ? gameState.players.filter(p => p.id !== profile.id) : [];

  let qcPreviewText = "";
  let qcMetadata: any = null;

  if (qcAction && gameState) {
    const t1Name = gameState.players.find(p => p.id === qcTarget1)?.username || "";
    const roleText = qcRole === "SEER" ? "Tiên Tri" : qcRole === "BODYGUARD" ? "Bảo Vệ" : qcRole === "VILLAGER" ? "Dân Làng" : "";
    
    if (qcAction === "SUSPECT") {
      qcPreviewText = `Tôi nghi ngờ ${t1Name}!`;
      qcMetadata = { category: "SUSPECT", action: "SUSPECT", targetId: qcTarget1 };
    } else if (qcAction === "ACCUSE") {
      qcPreviewText = `Tôi tố cáo ${t1Name} là Ma Sói 🐺!`;
      qcMetadata = { category: "SUSPECT", action: "ACCUSE", targetId: qcTarget1 };
    } else if (qcAction === "TRUST") {
      qcPreviewText = `Tôi tin tưởng ${t1Name}.`;
      qcMetadata = { category: "TRUST", action: "TRUST", targetId: qcTarget1 };
    } else if (qcAction === "VOUCH") {
      qcPreviewText = `Tôi đảm bảo ${t1Name} là người tốt phe Dân!`;
      qcMetadata = { category: "TRUST", action: "VOUCH", targetId: qcTarget1 };
    } else if (qcAction === "ROLE_REJECT") {
      qcPreviewText = `Tôi bác bỏ việc ${t1Name} là ${roleText}!`;
      qcMetadata = { category: "ANALYZE", action: "ROLE_REJECT", targetId: qcTarget1, predictedRole: qcRole };
    } else if (qcAction === "LOCK_PREDICTION") {
      qcPreviewText = `Tôi dự đoán ${t1Name} bị khóa là ${roleText}!`;
      qcMetadata = { category: "ANALYZE", action: "LOCK_PREDICTION", targetId: qcTarget1, predictedRole: qcRole };
    } else if (qcAction === "ROLE_CLAIM") {
      qcPreviewText = `Tôi tự nhận mình là ${roleText}!`;
      qcMetadata = { category: "ROLE", action: "ROLE_CLAIM", predictedRole: qcRole };
    } else if (qcAction === "SEER_REVEAL") {
      qcPreviewText = `Tôi là Tiên Tri! Tôi đã soi ${t1Name} là Ma Sói 🐺!`;
      qcMetadata = { category: "ROLE", action: "SEER_REVEAL", targetId: qcTarget1 };
    } else if (qcAction === "VOTE_CALL") {
      qcPreviewText = `Mọi người biểu quyết treo cổ ${t1Name} đi!`;
      qcMetadata = { category: "VOTE", action: "VOTE_CALL", targetId: qcTarget1 };
    }
  }

  const renderQuickChatPanel = () => {
    if (gameState?.phase !== "DAY_DISCUSSION" || !isAlive) return null;

    return (
      <div className="border-t border-white/10 pt-3 mt-2.5 font-sans relative">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-extrabold uppercase text-purple-400 tracking-wider">Quick Chat Nhanh</span>
          {(qcCategory || qcAction) && (
            <button
              onClick={() => {
                setQcCategory(null);
                setQcAction(null);
                setQcTarget1("");
                setQcTarget2("");
                setQcRole("");
              }}
              className="text-[10px] text-slate-400 hover:text-white px-2 py-0.5 rounded bg-white/5 border border-white/10"
            >
              Hủy
            </button>
          )}
        </div>

        <div className="max-h-[140px] overflow-y-auto pr-1">
          {/* 1. Chọn Category */}
          {!qcCategory && (
            <div className="grid grid-cols-2 gap-2 w-full">
              <button 
                onClick={() => setQcCategory("SUSPECT")} 
                className="py-2.5 px-3 rounded-xl bg-purple-950/40 text-[11px] font-bold text-slate-200 border border-purple-500/25 hover:bg-purple-900/40 transition min-h-[38px] flex items-center justify-center gap-1.5"
              >
                🔍 Nghi ngờ
              </button>
              <button 
                onClick={() => setQcCategory("TRUST")} 
                className="py-2.5 px-3 rounded-xl bg-purple-950/40 text-[11px] font-bold text-slate-200 border border-purple-500/25 hover:bg-purple-900/40 transition min-h-[38px] flex items-center justify-center gap-1.5"
              >
                ❤️ Tin tưởng
              </button>
              <button 
                onClick={() => setQcCategory("ANALYZE")} 
                className="py-2.5 px-3 rounded-xl bg-purple-950/40 text-[11px] font-bold text-slate-200 border border-purple-500/25 hover:bg-purple-900/40 transition min-h-[38px] flex items-center justify-center gap-1.5"
              >
                📊 Phân tích
              </button>
              <button 
                onClick={() => setQcCategory("ROLE")} 
                className="py-2.5 px-3 rounded-xl bg-purple-950/40 text-[11px] font-bold text-slate-200 border border-purple-500/25 hover:bg-purple-900/40 transition min-h-[38px] flex items-center justify-center gap-1.5"
              >
                👑 Nhận vai
              </button>
              <button 
                onClick={() => setQcCategory("VOTE")} 
                className="py-2.5 px-3 rounded-xl bg-purple-950/40 text-[11px] font-bold text-slate-200 border border-purple-500/25 hover:bg-purple-900/40 transition min-h-[38px] flex items-center justify-center gap-1.5"
              >
                🗳 Bỏ phiếu
              </button>
              <button 
                onClick={() => setQcCategory("DEFEND")} 
                className="py-2.5 px-3 rounded-xl bg-purple-950/40 text-[11px] font-bold text-slate-200 border border-purple-500/25 hover:bg-purple-900/40 transition min-h-[38px] flex items-center justify-center gap-1.5"
              >
                🛡 Tự vệ
              </button>
            </div>
          )}

          {/* 2. Chọn Action */}
          {qcCategory && !qcAction && (
            <div className="grid grid-cols-6 gap-2 items-center w-full">
              <button 
                onClick={() => setQcCategory(null)} 
                className="col-span-1 py-2.5 rounded-xl bg-slate-800 text-[12px] font-black text-white hover:bg-slate-700 transition min-h-[38px] flex items-center justify-center"
              >
                ←
              </button>
              <div className="col-span-5 grid grid-cols-2 gap-2">
                {qcCategory === "SUSPECT" && (
                  <>
                    <button onClick={() => setQcAction("SUSPECT")} className="py-2.5 px-2 rounded-xl bg-purple-900/30 text-[11px] font-bold text-slate-200 border border-purple-500/15 hover:bg-purple-900/55 transition min-h-[38px] flex items-center justify-center">Nghi ngờ</button>
                    <button onClick={() => setQcAction("ACCUSE")} className="py-2.5 px-2 rounded-xl bg-purple-900/30 text-[11px] font-bold text-slate-200 border border-purple-500/15 hover:bg-purple-900/55 transition min-h-[38px] flex items-center justify-center">Tố cáo Sói 🐺</button>
                  </>
                )}
                {qcCategory === "TRUST" && (
                  <>
                    <button onClick={() => setQcAction("TRUST")} className="py-2.5 px-2 rounded-xl bg-purple-900/30 text-[11px] font-bold text-slate-200 border border-purple-500/15 hover:bg-purple-900/55 transition min-h-[38px] flex items-center justify-center">Tin tưởng</button>
                    <button onClick={() => setQcAction("VOUCH")} className="py-2.5 px-2 rounded-xl bg-purple-900/30 text-[11px] font-bold text-slate-200 border border-purple-500/15 hover:bg-purple-900/55 transition min-h-[38px] flex items-center justify-center">Đảm bảo tốt</button>
                  </>
                )}
                {qcCategory === "ANALYZE" && (
                  <>
                    <button onClick={() => setQcAction("ROLE_REJECT")} className="py-2.5 px-2 rounded-xl bg-purple-900/30 text-[11px] font-bold text-slate-200 border border-purple-500/15 hover:bg-purple-900/55 transition min-h-[38px] flex items-center justify-center">Bác bỏ vai</button>
                    <button onClick={() => setQcAction("LOCK_PREDICTION")} className="py-2.5 px-2 rounded-xl bg-purple-900/30 text-[11px] font-bold text-slate-200 border border-purple-500/15 hover:bg-purple-900/55 transition min-h-[38px] flex items-center justify-center">Dự đoán Lock</button>
                  </>
                )}
                {qcCategory === "ROLE" && (
                  <>
                    <button onClick={() => setQcAction("ROLE_CLAIM")} className="py-2.5 px-2 rounded-xl bg-purple-900/30 text-[11px] font-bold text-slate-200 border border-purple-500/15 hover:bg-purple-900/55 transition min-h-[38px] flex items-center justify-center">Tự nhận vai</button>
                    {myRole === "SEER" && (
                      <button onClick={() => setQcAction("SEER_REVEAL")} className="py-2.5 px-2 rounded-xl bg-purple-900/30 text-[11px] font-bold text-slate-200 border border-purple-500/15 hover:bg-purple-900/55 transition min-h-[38px] flex items-center justify-center">Soi ra Sói</button>
                    )}
                  </>
                )}
                {qcCategory === "VOTE" && (
                  <>
                    <button onClick={() => setQcAction("VOTE_CALL")} className="py-2.5 px-2 rounded-xl bg-purple-900/30 text-[11px] font-bold text-slate-200 border border-purple-500/15 hover:bg-purple-900/55 transition min-h-[38px] flex items-center justify-center">Kêu gọi vote</button>
                    <button onClick={() => handleSendQuickChat("Hôm nay chúng ta bỏ qua không treo ai nhé!", { category: "VOTE", action: "VOTE_SKIP" })} className="py-2.5 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-[11px] font-extrabold text-white transition min-h-[38px] flex items-center justify-center">Bỏ qua vote</button>
                  </>
                )}
                {qcCategory === "DEFEND" && (
                  <>
                    <button onClick={() => handleSendQuickChat("Tôi hoàn toàn trong sạch, không phải Sói!", { category: "DEFEND", action: "DEFEND" })} className="py-2.5 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-[11px] font-extrabold text-white transition min-h-[38px] flex items-center justify-center">Trong sạch 🛡</button>
                    <button onClick={() => handleSendQuickChat("Đừng vote treo tôi, tôi là người tốt!", { category: "DEFEND", action: "DEFEND_VOTE" })} className="py-2.5 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-[11px] font-extrabold text-white transition min-h-[38px] flex items-center justify-center">Đừng treo tôi</button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* 3. Chọn Target / Role */}
          {qcAction && (
            <div className="grid grid-cols-6 gap-2 items-center w-full">
              <button
                onClick={() => {
                  setQcAction(null);
                  setQcTarget1("");
                  setQcRole("");
                }}
                className="col-span-1 py-2.5 rounded-xl bg-slate-800 text-[12px] font-black text-white hover:bg-slate-700 transition min-h-[38px] flex items-center justify-center"
              >
                ←
              </button>

              <div className="col-span-5">
                {/* Cần Target 1 */}
                {["SUSPECT", "ACCUSE", "TRUST", "VOUCH", "ROLE_REJECT", "LOCK_PREDICTION", "SEER_REVEAL", "VOTE_CALL"].includes(qcAction) && !qcTarget1 && (
                  <div className="flex flex-col gap-1.5 w-full">
                    {otherPlayers.map(p => (
                      <button 
                        key={p.id} 
                        onClick={() => setQcTarget1(p.id)} 
                        className="py-2 px-4 rounded-xl bg-purple-950 text-[11px] font-bold text-slate-300 border border-purple-500/20 hover:bg-purple-900 transition font-mono min-h-[36px] flex items-center justify-center w-full"
                      >
                        {p.username}
                      </button>
                    ))}
                  </div>
                )}

                {/* Cần Role */}
                {((["ROLE_REJECT", "LOCK_PREDICTION"].includes(qcAction) && qcTarget1) || qcAction === "ROLE_CLAIM") && !qcRole && (
                  <div className="grid grid-cols-3 gap-1.5 w-full">
                    <button onClick={() => setQcRole("SEER")} className="py-2 px-1 rounded-xl bg-purple-950 text-[11px] font-bold text-slate-300 border border-purple-500/20 hover:bg-purple-900 transition min-h-[36px] flex items-center justify-center">🔮 Tiên Tri</button>
                    <button onClick={() => setQcRole("BODYGUARD")} className="py-2 px-1 rounded-xl bg-purple-950 text-[11px] font-bold text-slate-300 border border-purple-500/20 hover:bg-purple-900 transition min-h-[36px] flex items-center justify-center">🛡 Bảo Vệ</button>
                    <button onClick={() => setQcRole("VILLAGER")} className="py-2 px-1 rounded-xl bg-purple-950 text-[11px] font-bold text-slate-300 border border-purple-500/20 hover:bg-purple-900 transition min-h-[36px] flex items-center justify-center">👤 Dân Làng</button>
                  </div>
                )}

                {/* Xem trước và Gửi */}
                {qcPreviewText && (
                  <div className="w-full flex items-center justify-between bg-purple-950/20 p-2 rounded-xl border border-purple-500/25">
                    <span className="text-[11px] text-slate-300 italic truncate max-w-[70%] font-medium">{qcPreviewText}</span>
                    <button
                      onClick={() => handleSendQuickChat(qcPreviewText, qcMetadata)}
                      className="py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] text-white font-extrabold transition shadow min-h-[36px] flex items-center justify-center"
                    >
                      Gửi
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  const phaseTitle = {
    LOBBY: "PHÒNG CHỜ",
    ROLE_REVEAL: "XEM VAI TRÒ",
    NIGHT_WOLF: "LƯỢT MA SÓI HÀNH ĐỘNG",
    NIGHT_SEER: "LƯỢT TIÊN TRI SOI VAI TRÒ",
    NIGHT_GUARD: "LƯỢT BẢO VỆ CHE CHẮN",
    NIGHT_RESULT: "BÌNH MINH LÊN",
    DAY_DISCUSSION: "THẢO LUẬN BAN NGÀY",
    DAY_VOTE: "BỎ PHIẾU TREO CỔ",
    DAY_RESULT: "KẾT QUẢ BIỂU QUYẾT"
  }[gameState.phase] || "TRẬN ĐẤU ĐANG DIỄN RA";

  return (
    <div className={`min-h-screen w-full ${themeBg} text-white font-mono flex flex-col select-none relative overflow-hidden transition-all duration-700`}>
      {/* Fog background elements for night mist */}
      {isNightTime && (
        <div className="absolute inset-0 pointer-events-none opacity-20">
          <div className="absolute w-[600px] h-[300px] bg-purple-500/10 rounded-full blur-[120px] top-10 -left-20 animate-pulse"></div>
          <div className="absolute w-[500px] h-[400px] bg-indigo-500/10 rounded-full blur-[130px] bottom-10 right-0"></div>
        </div>
      )}

      {/* HEADER BAR */}
      <header className="relative z-10 px-4 py-3 border-b border-white/10 bg-black/40 backdrop-blur-md flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => {
              sound.playClick();
              onBack();
            }} 
            className="p-2 rounded-lg bg-white/5 border border-white/10 hover:bg-white/15 transition text-slate-300"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-[13px] font-bold text-purple-400 uppercase tracking-widest">Ma Sói 🐺 Vuiga</h1>
            <span className="text-[10px] text-slate-400 font-mono">
              Chế độ: {mode === "BOT" ? "Đấu với Bot 🤖" : (mode === "RANDOM" ? "Đấu Xếp Hạng 🏆" : "Mời bạn bè 👥")}
            </span>
          </div>
        </div>

        {/* Cột hiển thị thời gian / Code phòng */}
        <div className="flex items-center gap-4">
          {mode === "FRIEND" && isLobby && (
            <button 
              onClick={handleCopyLink} 
              className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold uppercase rounded-lg border border-purple-500/40 bg-purple-950/20 text-purple-300 hover:bg-purple-950/40 transition"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedLink ? "Đã sao chép link" : `Mã: ${roomId}`}</span>
            </button>
          )}

          {gameState.status === "PLAYING" && timeLeft > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-red-500/30 bg-red-950/20 text-red-400 text-sm font-mono shadow-[0_0_8px_rgba(239,68,68,0.2)]">
              <Clock className="w-4 h-4 animate-pulse" />
              <span>{timeLeft}s</span>
            </div>
          )}

          <button 
            onClick={() => setSoundEnabled(!soundEnabled)} 
            className="p-2 rounded-lg bg-white/5 border border-white/10 text-slate-300"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* PHASE PROGRESS BAR */}
      {!isLobby && (
        <div className="relative z-10 px-4 py-2.5 border-b border-white/5 bg-black/30 flex items-center justify-between text-[9px] font-bold text-slate-400">
          <div className="flex items-center gap-1 w-full justify-around max-w-xl mx-auto overflow-x-auto py-1">
            {[
              { label: "Bắt đầu", phases: ["LOBBY", "ROLE_REVEAL"] },
              { label: "Ban Đêm", phases: ["NIGHT_WOLF", "NIGHT_SEER", "NIGHT_GUARD"] },
              { label: "Báo Tử", phases: ["NIGHT_RESULT"] },
              { label: "Thảo Luận", phases: ["DAY_DISCUSSION"] },
              { label: "Bỏ Phiếu", phases: ["DAY_VOTE"] },
              { label: "Kết Quả", phases: ["DAY_RESULT", "FINISHED"] }
            ].map((step, idx, arr) => {
              const stepPhases = step.phases;
              const activeStepIdx = [
                { label: "Bắt đầu", phases: ["LOBBY", "ROLE_REVEAL"] },
                { label: "Ban Đêm", phases: ["NIGHT_WOLF", "NIGHT_SEER", "NIGHT_GUARD"] },
                { label: "Báo Tử", phases: ["NIGHT_RESULT"] },
                { label: "Thảo Luận", phases: ["DAY_DISCUSSION"] },
                { label: "Bỏ Phiếu", phases: ["DAY_VOTE"] },
                { label: "Kết Quả", phases: ["DAY_RESULT", "FINISHED"] }
              ].findIndex(s => s.phases.includes(gameState.phase));
              
              const isActive = idx === activeStepIdx;
              const isPast = idx < activeStepIdx;
              
              return (
                <React.Fragment key={idx}>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[8px] transition-all duration-300 ${
                      isActive 
                        ? "bg-purple-500 text-black shadow-[0_0_8px_#a855f7] font-black" 
                        : isPast 
                          ? "bg-purple-950 text-purple-400 border border-purple-500/30" 
                          : "bg-slate-900 text-slate-500 border border-white/5"
                    }`}>
                      {idx + 1}
                    </span>
                    <span className={isActive ? "text-purple-400 font-extrabold tracking-wider" : isPast ? "text-slate-500 font-medium" : "text-slate-600 font-medium"}>
                      {step.label}
                    </span>
                  </div>
                  {idx < arr.length - 1 && (
                    <div className={`h-[1px] w-6 transition-all duration-300 ${
                      isPast ? "bg-purple-500/50" : "bg-white/5"
                    }`} />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}

      {/* GAME CONTENT CONTAINER */}
      <main className="flex-1 w-full max-w-7xl mx-auto p-4 flex flex-col md:grid md:grid-cols-12 gap-4 relative z-10 overflow-y-auto">
        
        {/* THẺ BÀN CHƠI (4 PLAYERS) - 8 COLS */}
        <section className="md:col-span-8 flex flex-col justify-between gap-4">
          
          {/* PHASE BANNER */}
          <div className={`p-4 rounded-2xl border text-center shadow-lg transition-all duration-500 ${
            isNightTime 
              ? "bg-purple-950/20 border-purple-500/30 text-purple-300 shadow-[0_0_15px_rgba(168,85,247,0.1)]" 
              : "bg-amber-950/20 border-amber-500/30 text-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.1)]"
          }`}>
            <span className="text-[10px] tracking-[0.25em] font-extrabold uppercase opacity-60">Phase hiện tại</span>
            <h2 className="text-lg md:text-xl font-black uppercase tracking-wider mt-1">{phaseTitle}</h2>
            {(gameState.phase === "NIGHT_WOLF" || gameState.phase === "NIGHT_SEER" || gameState.phase === "NIGHT_GUARD") && (
              <p className="text-[11px] font-bold text-slate-400 mt-1.5 animate-pulse">
                {gameState.phase === "NIGHT_WOLF" && "🐺 Lượt Ma Sói hành động. Sói có thể Đánh Dấu (Mark) hoặc Hành Quyết (Execute) mục tiêu."}
                {gameState.phase === "NIGHT_SEER" && "🔮 Lượt Tiên Tri hành động. Tiên Tri chọn 1 người chơi để Soi Vai Trò."}
                {gameState.phase === "NIGHT_GUARD" && "🛡 Lượt Bảo Vệ hành động. Bảo Vệ chọn 1 người chơi để Bảo Vệ đêm nay."}
              </p>
            )}
          </div>

          {/* 4 PLAYERS GRID */}
          <div className="grid grid-cols-2 gap-4 my-auto py-4">
            {gameState.players.map((p) => {
              // Resolve role dynamically based on visibility rules for both Bot and Friend mode
              let role = p.role;
              if (!role && gameState && gameState.secret && gameState.secret.roles) {
                if (gameState.status === "FINISHED") {
                  role = gameState.secret.roles[p.id];
                } else if (p.id === profile.id) {
                  role = myRole;
                } else if (myRole === "SEER" && gameState.secret.seerInspections?.[p.id]) {
                  role = gameState.secret.roles[p.id];
                } else if (myRole === "WEREWOLF" && gameState.secret.roles[p.id] === "WEREWOLF") {
                  role = "WEREWOLF";
                }
              }
              const isMe = p.id === profile.id;
              const voteCount = Object.values(gameState.votes).filter(v => v === p.id).length;
              const isSpeaking = speakingPlayerId === p.id;
              
              // Quyết định viền và bóng của card
              let cardStyle = "border-white/10 bg-black/40";
              if (!p.alive) {
                cardStyle = "border-red-950/40 bg-red-950/5 opacity-55 saturate-50 line-through";
              } else if (isMe) {
                cardStyle = "border-purple-500/40 bg-purple-950/10 shadow-[0_0_15px_rgba(168,85,247,0.15)]";
              } else if (p.marked) {
                cardStyle = "border-red-500/40 bg-red-950/10 shadow-[0_0_15px_rgba(239,68,68,0.15)]";
              }

              return (
                <div key={p.id} className={`relative p-4 rounded-3xl border transition-all duration-300 flex flex-col items-center justify-between text-center min-h-[190px] backdrop-blur-sm ${cardStyle}`}>
                  {/* Speaker indicator khi chat */}
                  {isSpeaking && (
                    <div className="absolute top-3 left-3 flex items-center justify-center w-5 h-5 rounded-full bg-emerald-500 text-slate-950 animate-bounce">
                      <MessageSquare className="w-3 h-3" />
                    </div>
                  )}

                  {/* Mark Indicator (Claw mark icon) */}
                  {p.marked && (
                    <div className="absolute top-3 right-3 flex items-center gap-1 px-2 py-0.5 rounded bg-red-600/90 text-white font-black text-[9px] uppercase tracking-wider animate-pulse shadow-md">
                      <Flame className="w-3 h-3" /> Marked
                    </div>
                  )}

                  {/* Vote Count indicator */}
                  {gameState.phase === "DAY_VOTE" && voteCount > 0 && (
                    <div className="absolute top-3 left-3 flex items-center justify-center w-6 h-6 rounded-full bg-red-600 text-white font-extrabold text-[12px] shadow-md border border-red-400">
                      {voteCount}
                    </div>
                  )}

                  {/* AVATAR WRAPPER */}
                  <div className="relative mt-2">
                    <div className={`w-16 h-16 rounded-2xl bg-white/5 border flex items-center justify-center overflow-hidden p-2.5 ${
                      !p.alive ? "border-red-500/30" : isMe ? "border-purple-500/40" : "border-white/10"
                    }`}>
                      <img src="/logo.png" className={`w-full h-full object-contain ${!p.alive ? "opacity-30 grayscale" : ""}`} alt="Avatar" />
                    </div>
                    {!p.alive && (
                      <div className="absolute -inset-1 bg-black/60 rounded-2xl flex items-center justify-center">
                        <Skull className="w-8 h-8 text-red-500 animate-pulse" />
                      </div>
                    )}
                  </div>

                  {/* USER INFO */}
                  <div className="mt-2.5 space-y-1">
                    <span className="block text-xs font-black text-[#F3E5AB] truncate max-w-[130px]">
                      {p.username} {isMe && "(Bạn)"}
                    </span>
                    
                    {/* Role Card display */}
                    <span className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      {role === "WEREWOLF" && "🐺 Ma Sói"}
                      {role === "SEER" && "🔮 Tiên Tri"}
                      {role === "BODYGUARD" && "🛡 Bảo Vệ"}
                      {role === "VILLAGER" && "👤 Dân Làng"}
                      {!role && isMe && "Đang bốc bài..."}
                      {!role && !isMe && (p.alive ? "Vai ẩn" : "Đã chết 💀")}
                    </span>
                  </div>

                  {/* ACTION CONTROLS / OVERLAYS PER CARD */}
                  <div className="w-full mt-3 relative z-20">
                    {/* 1. LOBBY READY BUTTON */}
                    {isLobby && isMe && (
                      <button 
                        onClick={() => {
                          playCustomSound("ready");
                          if (mode === "BOT") {
                            setGameState(curr => {
                              if (!curr) return null;
                              curr.players[0].ready = !curr.players[0].ready;
                              return { ...curr };
                            });
                          } else {
                            handleAction("READY");
                          }
                        }}
                        className={`w-full py-1.5 rounded-xl border text-[11px] font-bold uppercase transition ${
                          p.ready 
                            ? "bg-emerald-600/20 border-emerald-500/40 text-emerald-400" 
                            : "bg-white/5 border-white/15 text-slate-300 hover:bg-white/10"
                        }`}
                      >
                        {p.ready ? "Đã sẵn sàng" : "Sẵn sàng"}
                      </button>
                    )}

                    {isLobby && !isMe && (
                      <div className={`py-1.5 text-[11px] font-bold uppercase rounded-xl border text-center ${
                        p.ready 
                          ? "bg-emerald-600/10 border-emerald-500/20 text-emerald-500" 
                          : "bg-white/5 border-white/10 text-slate-500"
                      }`}>
                        {p.ready ? "Đã sẵn sàng" : "Đang đợi..."}
                      </div>
                    )}

                    {/* 2. NIGHT ACTION CONTROLS */}
                    {(gameState.phase === "NIGHT_WOLF" || gameState.phase === "NIGHT_SEER" || gameState.phase === "NIGHT_GUARD") && isAlive && p.alive && (
                      <>
                        {/* WOLF ACTIONS */}
                        {gameState.phase === "NIGHT_WOLF" && myRole === "WEREWOLF" && !isMe && (
                          <div className="flex flex-col gap-1.5">
                            {!currentMarkedId ? (
                              <button 
                                onClick={() => handleNightActionClick("MARK", p.id)}
                                className="w-full py-1.5 rounded-xl bg-red-950 border border-red-500 text-red-300 text-[10px] font-black uppercase hover:bg-red-900 transition flex items-center justify-center gap-1"
                              >
                                <Flame className="w-3.5 h-3.5" /> Đánh Dấu (Mark)
                              </button>
                            ) : (
                              <>
                                {currentMarkedId === p.id && (
                                  <button 
                                    onClick={() => handleNightActionClick("EXECUTE", p.id)}
                                    className="w-full py-1.5 rounded-xl bg-red-600 border border-red-400 text-white text-[10px] font-black uppercase hover:bg-red-500 shadow-lg shadow-red-500/20 transition flex items-center justify-center gap-1"
                                  >
                                    <Skull className="w-3.5 h-3.5 animate-bounce" /> Hành Quyết (Kill)
                                  </button>
                                )}
                                {currentMarkedId !== p.id && (
                                  <button 
                                    onClick={() => handleNightActionClick("CHANGE_TARGET", p.id)}
                                    className="w-full py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 text-[10px] font-bold hover:bg-slate-800 transition"
                                  >
                                    Thay đổi mục tiêu
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        )}

                        {/* SEER ACTIONS */}
                        {gameState.phase === "NIGHT_SEER" && myRole === "SEER" && !isMe && !gameState.secret?.seerInspections?.[p.id] && (
                          <button 
                            onClick={() => handleNightActionClick("INSPECT", p.id)}
                            className="w-full py-1.5 rounded-xl bg-indigo-950 border border-indigo-500 text-indigo-300 text-[10px] font-black uppercase hover:bg-indigo-900 transition flex items-center justify-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" /> Soi Vai Trò
                          </button>
                        )}

                        {/* BODYGUARD ACTIONS */}
                        {gameState.phase === "NIGHT_GUARD" && myRole === "BODYGUARD" && gameState.secret?.lastGuardTarget !== p.id && (
                          <button 
                            onClick={() => handleNightActionClick("PROTECT", p.id)}
                            className="w-full py-1.5 rounded-xl bg-emerald-950 border border-emerald-500 text-emerald-300 text-[10px] font-black uppercase hover:bg-emerald-900 transition flex items-center justify-center gap-1"
                          >
                            <Shield className="w-3.5 h-3.5" /> Bảo Vệ
                          </button>
                        )}
                      </>
                    )}

                    {/* 3. DAY VOTE CONTROLS */}
                    {gameState.phase === "DAY_VOTE" && isAlive && p.alive && !isMe && (
                      <button 
                        onClick={() => handleVoteClick(p.id)}
                        className={`w-full py-1.5 rounded-xl border text-[10px] font-black uppercase transition ${
                          gameState.votes[profile.id] === p.id 
                            ? "bg-red-600 border-red-400 text-white shadow-lg" 
                            : "bg-red-950/20 border-red-500/40 text-red-400 hover:bg-red-900/40"
                        }`}
                      >
                        Bỏ Phiếu Treo Cổ
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* LOBBY HOST START BUTTON */}
          {isLobby && details.isCreator && (
            <div className="p-4 bg-black/30 border border-white/5 rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h4 className="text-xs font-bold text-[#F3E5AB] uppercase">Quyền chủ phòng</h4>
                <p className="text-[10px] text-slate-400 mt-1">Đủ tối thiểu 2 người thật để bắt đầu. Vị trí trống sẽ tự động lấp đầy bằng Bot AI.</p>
              </div>
              <button 
                onClick={() => {
                  playCustomSound("sunrise");
                  if (mode === "BOT") {
                    // Bot start game
                    setGameState(curr => {
                      if (!curr) return null;
                      curr.status = "PLAYING";
                      curr.phase = "ROLE_REVEAL";
                      curr.phaseEndsAt = Date.now() + PHASE_DURATIONS.ROLE_REVEAL;
                      return { ...curr };
                    });
                  } else {
                    handleAction("START", { mode: "FRIEND" });
                  }
                }}
                className="py-2.5 px-6 rounded-xl bg-purple-600 text-white hover:bg-purple-500 hover:shadow-lg hover:shadow-purple-500/20 transition text-xs font-black uppercase tracking-wider"
              >
                Khởi chạy trận đấu
              </button>
            </div>
          )}

          {/* DAY VOTE ABSTAIN (BỎ PHIẾU TRẮNG) */}
          {gameState.phase === "DAY_VOTE" && isAlive && (
            <div className="flex justify-center my-2">
              <button 
                onClick={() => handleVoteClick("ABSTAIN")}
                className={`py-2 px-6 rounded-xl border text-xs font-black uppercase transition ${
                  gameState.votes[profile.id] === "ABSTAIN" 
                    ? "bg-slate-300 border-white text-slate-950 shadow-md" 
                    : "bg-slate-950/40 border-slate-700 text-slate-400 hover:bg-slate-800"
                }`}
              >
                Không bỏ phiếu lynch (Abstain)
              </button>
            </div>
          )}
        </section>

        {/* CHAT PANEL & GAME LOGS - 4 COLS */}
        <section className="md:col-span-4 flex flex-col gap-4 min-h-[400px]">
          
          {/* TAP CONTROLS (CHAT / LOGS) */}
          <div className="pixel-box-nested flex-1 flex flex-col bg-black/40 rounded-3xl border border-white/10 overflow-hidden min-h-[300px]">
            {/* Tab header */}
            <div className="grid grid-cols-2 border-b border-white/10 text-xs font-bold text-center bg-black/20">
              <button 
                onClick={() => setActiveMobileTab("chat")}
                className={`py-3 flex items-center justify-center gap-1.5 transition md:cursor-default md:pointer-events-none md:border-r md:border-white/10 md:bg-purple-950/5 md:text-purple-400 md:border-b-0 ${
                  activeMobileTab === "chat" 
                    ? "text-purple-400 bg-purple-950/20 border-b-2 border-purple-500" 
                    : "text-slate-400 hover:text-slate-200 border-b-2 border-transparent bg-transparent"
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" /> Hội Thoại Chat
              </button>
              <button 
                onClick={() => setActiveMobileTab("logs")}
                className={`py-3 flex items-center justify-center gap-1.5 transition md:cursor-default md:pointer-events-none md:bg-transparent md:text-slate-300 md:border-b-0 ${
                  activeMobileTab === "logs" 
                    ? "text-purple-400 bg-purple-950/20 border-b-2 border-purple-500" 
                    : "text-slate-400 hover:text-slate-200 border-b-2 border-transparent bg-transparent"
                }`}
              >
                <Clock className="w-3.5 h-3.5" /> Nhật Ký Game
              </button>
            </div>

            {/* Tab contents (Render cả 2 cạnh nhau hoặc cuộn) */}
            <div className="flex-1 p-3 flex flex-col md:grid md:grid-rows-2 gap-3 min-h-0">
              
              {/* KHU VỰC CHAT */}
              <div className={`flex-1 bg-black/30 border border-white/5 rounded-2xl p-2.5 overflow-hidden min-h-0 relative ${
                activeMobileTab === "chat" ? "flex flex-col" : "hidden md:flex md:flex-col"
              }`}>
                <div 
                  ref={chatScrollRef}
                  onScroll={handleChatScroll}
                  className="flex-1 overflow-y-auto space-y-2 mb-2 pr-1 h-[140px] md:h-auto min-h-0"
                >
                  {gameState.chat.length === 0 ? (
                    <div className="text-[10px] text-slate-600 text-center mt-6">
                      Chưa có tin nhắn nào. Chat mở vào Ban Ngày.
                    </div>
                  ) : (
                    gameState.chat.map((msg) => (
                      <div key={msg.id} className="text-[11px] leading-relaxed">
                        <span className="font-extrabold text-amber-300 mr-1.5">{msg.senderName}:</span>
                        <span className="text-slate-200">{msg.text}</span>
                      </div>
                    ))
                  )}
                </div>

                {/* Floating "↓ Tin nhắn mới" Indicator */}
                {showNewMessageIndicator && (
                  <button
                    onClick={() => {
                      const container = chatScrollRef.current;
                      if (container) {
                        container.scrollTop = container.scrollHeight;
                      }
                      setShowNewMessageIndicator(false);
                    }}
                    className="absolute bottom-12 left-1/2 -translate-x-1/2 px-3 py-1 bg-purple-600/90 border border-purple-400 text-[10px] text-white font-bold rounded-full shadow-md backdrop-blur-sm animate-bounce z-30 font-sans"
                  >
                    ↓ Tin nhắn mới
                  </button>
                )}
                {renderQuickChatPanel()}
              </div>
              {/* KHU VỰC NHẬT KÝ GAME LOG */}
              <div className={`flex-1 bg-black/20 border border-white/5 rounded-2xl p-2.5 overflow-hidden min-h-0 h-[120px] md:h-auto ${
                activeMobileTab === "logs" ? "flex flex-col" : "hidden md:flex md:flex-col"
              }`}>
                <h4 className="text-[10px] text-slate-400 font-extrabold border-b border-white/5 pb-1 uppercase tracking-wider mb-2">Nhật ký biến cố</h4>
                <div ref={logScrollRef} className="flex-1 overflow-y-auto pr-1 space-y-1.5 min-h-0">
                  {gameState.logs.length === 0 ? (
                    <div className="text-[10px] text-slate-600 text-center mt-6">Đang đợi game bắt đầu...</div>
                  ) : (
                    gameState.logs.map((log, idx) => (
                      <div key={idx} className="text-[10px] leading-normal text-slate-300 border-l border-purple-500/20 pl-2">
                        {log}
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>
          </div>
        </section>
      </main>

      {/* POPUP KẾT THÚC GAME OVERLAY */}
      {gameState.status === "FINISHED" && gameState.winner && (
        <div className="absolute inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 rounded-3xl border border-purple-500/30 bg-gradient-to-br from-[#120c1f] via-[#090610] to-[#050308] text-center space-y-6 shadow-2xl relative overflow-hidden">
            {/* Lớp lưới neon trang trí */}
            <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff03_1px,transparent_1px),linear-gradient(to_bottom,#ffffff03_1px,transparent_1px)] bg-[size:2rem_2rem] pointer-events-none"></div>

            <div className="relative z-10 space-y-2">
              <Award className="w-14 h-14 text-purple-400 mx-auto animate-bounce" />
              <h2 className="text-lg tracking-widest font-black uppercase text-[#F3E5AB]">Kết quả chung cuộc</h2>
              <h3 className="text-2xl font-black text-purple-400 uppercase tracking-widest mt-1">
                {gameState.winner === "WEREWOLF" ? "Phe Ma Sói Thắng 🐺" : "Phe Dân Làng Thắng 👤"}
              </h3>
            </div>

            {/* BẢNG TỔNG KẾT VAI TRÒ VÀ PHẦN THƯỞNG */}
            <div className="relative z-10 p-4 bg-black/40 border border-white/5 rounded-2xl text-left space-y-3 font-sans">
              <h4 className="text-[11px] font-extrabold uppercase font-mono text-purple-400 border-b border-white/5 pb-1">Chi tiết vai trò & phần thưởng:</h4>
              
              <div className="space-y-2 max-h-[180px] overflow-y-auto">
                {gameState.players.map((p) => {
                  const role = gameState.secret?.roles?.[p.id];
                  const won = (role === "WEREWOLF" && gameState.winner === "WEREWOLF") || (role !== "WEREWOLF" && gameState.winner === "VILLAGE");
                  
                  return (
                    <div key={p.id} className="flex items-center justify-between text-xs text-slate-300">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${p.alive ? "bg-emerald-500" : "bg-red-500"}`}></span>
                        <span className="font-semibold text-white truncate max-w-[120px]">{p.username}</span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          ({role === "WEREWOLF" ? "Sói 🐺" : role === "SEER" ? "Tiên Tri 🔮" : role === "BODYGUARD" ? "Bảo vệ 🛡" : "Dân 👤"})
                        </span>
                      </div>
                      <div className="font-mono text-right text-[11px]">
                        {!p.isBot && (
                          <span className={won ? "text-emerald-400" : "text-red-400"}>
                            {won ? `+25 ELO / +50 🥚` : `-15 ELO / +10 🥚`}
                          </span>
                        )}
                        {p.isBot && <span className="text-slate-500">Bot AI</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <button 
              onClick={() => {
                sound.playClick();
                onBack();
              }}
              className="relative z-10 w-full py-2.5 rounded-xl bg-purple-600 text-white font-black text-xs uppercase hover:bg-purple-500 transition"
            >
              Trở về sảnh chính
            </button>
          </div>
        </div>
      )}

      {/* ROLE HELP POPUP ON FIRST NIGHT */}
      {gameState.phase === "NIGHT_WOLF" && gameState.round === 1 && !rolePopupDismissed && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4">
          <div className="w-full max-w-md bg-[#130f24]/95 border border-purple-500/40 rounded-3xl p-6 text-center space-y-4 shadow-[0_0_50px_rgba(168,85,247,0.35)] animate-in fade-in zoom-in duration-300">
            <div className="mx-auto w-16 h-16 rounded-full bg-purple-950/50 border border-purple-500/30 flex items-center justify-center text-4xl shadow-[0_0_20px_rgba(168,85,247,0.2)]">
              {myRole === "WEREWOLF" && "🐺"}
              {myRole === "SEER" && "🔮"}
              {myRole === "BODYGUARD" && "🛡"}
              {myRole === "VILLAGER" && "👤"}
            </div>
            
            <h2 className="text-lg font-black text-purple-400 uppercase tracking-widest font-mono">
              {myRole === "WEREWOLF" && "Bạn là Ma Sói 🐺"}
              {myRole === "SEER" && "Bạn là Tiên Tri 🔮"}
              {myRole === "BODYGUARD" && "Bạn là Bảo Vệ 🛡"}
              {myRole === "VILLAGER" && "Bạn là Dân Làng 👤"}
            </h2>

            <div className="p-4 bg-black/60 rounded-2xl border border-white/5 text-left text-xs space-y-3.5 text-slate-300 font-sans leading-relaxed">
              <div>
                <p className="font-mono text-purple-400 font-bold border-b border-white/5 pb-0.5 mb-1 text-[10px] uppercase tracking-wider">Mục tiêu chiến thắng:</p>
                <p className="text-[11px]">
                  {myRole === "WEREWOLF" && "Tiêu diệt toàn bộ dân thường. Game thắng khi số Ma Sói bằng số Dân Làng còn sống."}
                  {myRole !== "WEREWOLF" && "Tìm ra và vote treo cổ Ma Sói duy nhất trong làng vào ban ngày."}
                </p>
              </div>
              
              <div>
                <p className="font-mono text-purple-400 font-bold border-b border-white/5 pb-0.5 mb-1 text-[10px] uppercase tracking-wider">Kỹ năng vai trò:</p>
                <p className="text-[11px]">
                  {myRole === "WEREWOLF" && "Đêm 1: Đánh dấu (Mark) 1 mục tiêu. Đêm sau: Quyết định Hành quyết (Execute) tiêu diệt mục tiêu đó hoặc thay đổi mục tiêu đánh dấu."}
                  {myRole === "SEER" && "Mỗi đêm thức dậy, chọn 1 người chơi để soi vai trò thật. Vai trò soi được sẽ hiển thị vĩnh viễn trên thẻ bài."}
                  {myRole === "BODYGUARD" && "Mỗi đêm, chọn bảo vệ 1 người khỏi nanh vuốt Sói. Không thể bảo vệ cùng 1 người trong 2 đêm liên tiếp."}
                  {myRole === "VILLAGER" && "Không có chức năng đặc biệt ban đêm. Hãy ngủ ngon và dùng suy luận tìm Sói dựa trên log/chat ban ngày."}
                </p>
              </div>

              <div>
                <p className="font-mono text-purple-400 font-bold border-b border-white/5 pb-0.5 mb-1 text-[10px] uppercase tracking-wider">Cách thi triển:</p>
                <p className="text-[11px]">
                  {myRole === "VILLAGER" 
                    ? "Tích cực đọc lịch sử logs và tin nhắn chat của các Bots. Phát hiện kâu thoại mâu thuẫn để lynch Sói." 
                    : "Nhấp chọn trực tiếp các nút chức năng đỏ/xanh lá ở dưới thẻ bài của người chơi khác ban đêm."}
                </p>
              </div>
            </div>

            <button 
              onClick={() => {
                sound.playClick();
                setRolePopupDismissed(true);
              }}
              className="w-full py-3 rounded-2xl bg-purple-600 hover:bg-purple-500 font-black text-xs uppercase tracking-widest text-white transition shadow-[0_0_15px_#a855f7]"
            >
              Đã hiểu, Bắt đầu chơi!
            </button>
          </div>
        </div>
      )}

      {/* TURN OVERLAY BANNER */}
      {showTurnOverlay && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm transition-all duration-300 animate-in fade-in duration-200">
          <div className="text-center space-y-4 animate-in zoom-in duration-300">
            <div className="text-5xl animate-bounce">
              {gameState.phase === "NIGHT_WOLF" && "🐺"}
              {gameState.phase === "NIGHT_SEER" && "🔮"}
              {gameState.phase === "NIGHT_GUARD" && "🛡"}
              {gameState.phase === "NIGHT_RESULT" && "☀"}
              {gameState.phase === "DAY_DISCUSSION" && "💬"}
              {gameState.phase === "DAY_VOTE" && "🗳"}
              {gameState.phase === "DAY_RESULT" && "📢"}
              {gameState.status === "FINISHED" && "🏆"}
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold uppercase tracking-widest bg-gradient-to-r from-purple-400 via-pink-500 to-purple-400 bg-clip-text text-transparent drop-shadow-[0_0_10px_rgba(168,85,247,0.3)] animate-pulse font-mono">
              {overlayText}
            </h1>
            <p className="text-[10px] text-slate-400 tracking-widest uppercase font-mono">Vòng {gameState.round}</p>
          </div>
        </div>
      )}

      {/* WAITING STATE OVERLAY (FOR USER ON OTHER ROLES' TURN DURING NIGHT) */}
      {!showTurnOverlay && (gameState.phase === "NIGHT_WOLF" || gameState.phase === "NIGHT_SEER" || gameState.phase === "NIGHT_GUARD") && isAlive && (
        (() => {
          const secret = gameState.secret as any;
          const currentPhase = gameState.phase;

          let isMyTurn = false;
          let hasActed = false;
          let waitingMessage = "Đang ngủ ngon... Hãy cầu nguyện phe Dân an toàn. 🌙";

          if (currentPhase === "NIGHT_WOLF") {
            isMyTurn = myRole === "WEREWOLF";
            hasActed = !!secret?.wolfAction;
            waitingMessage = isMyTurn 
              ? "Săn mồi hoàn tất. Đang chờ các vai trò khác hành động... 🐺"
              : "Ma Sói đang đi săn trong đêm... 🐺";
          } else if (currentPhase === "NIGHT_SEER") {
            isMyTurn = myRole === "SEER";
            hasActed = !!secret?.seerTarget;
            waitingMessage = isMyTurn
              ? "Soi vai trò hoàn tất. Đang chờ Bảo Vệ cứu người... 🔮"
              : "Tiên Tri đang thức dậy soi vai trò... 🔮";
          } else if (currentPhase === "NIGHT_GUARD") {
            isMyTurn = myRole === "BODYGUARD";
            hasActed = !!secret?.guardTarget;
            waitingMessage = isMyTurn
              ? "Bảo vệ mục tiêu thành công. Đang chờ trời sáng... 🛡"
              : "Bảo Vệ đang thức dậy cứu người... 🛡";
          }

          const shouldWait = !isMyTurn || hasActed;

          if (shouldWait) {
            return (
              <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm transition-all duration-300">
                <div className="text-center space-y-4 p-6 bg-[#0f0b18]/90 border border-white/5 rounded-3xl max-w-sm mx-4 shadow-lg backdrop-blur-md">
                  <RefreshCw className="w-8 h-8 animate-spin text-purple-500 mx-auto" />
                  <p className="text-xs font-bold text-slate-300 uppercase tracking-widest font-mono animate-pulse">
                    {waitingMessage}
                  </p>
                  <span className="text-[9px] text-slate-500 font-mono">Trò chơi sẽ tự động chuyển lượt sau khi kết thúc lượt</span>
                </div>
              </div>
            );
          }
          return null;
        })()
      )}

    </div>
  );
}
