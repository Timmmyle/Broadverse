"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  initGameState,
  summonChicken,
  playSpell,
  equipWeapon,
  equipEquipment,
  setTrap,
  executeAttack,
  endTurn,
  getChickenDamage,
  getDamageReduction,
  getLegalActions,
  getBaiGaBotMove,
  BAI_GA_CARD_POOL,
  BaiGaGameState,
  CardRuntimeState,
  SpaceType,
  GameMode,
  LegalAction,
  CardType,
  getEffectiveStats
} from "@/lib/baiGaEngine";
import BaiGaCard from "@/components/BaiGaCard";
import {
  Sword,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  Bot,
  User,
  Users,
  Trophy,
  ArrowLeft,
  Heart,
  Swords,
  Activity,
  HelpCircle,
  BookOpen,
  Info,
  Copy,
  Check
} from "lucide-react";
import confetti from "canvas-confetti";
import { useLanguage } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/client";
import { QRCodeSVG } from "qrcode.react";
import { sound } from "@/lib/sound";

interface BaiGaViewProps {
  mode: "BOT" | "FRIEND" | "LOCAL" | "RANDOM";
  details?: any;
  onBack: () => void;
  userProfile?: any;
  refreshProfile?: () => void;
  roomId?: string;
}

interface CombatAnimationState {
  stage: "NONE" | "ATTACK_STRIKE" | "DAMAGE_DEALT" | "COUNTER_STRIKE" | "COUNTER_DAMAGE";
  attackerId: string;
  damage: number;
  defenderDied?: boolean;
  floatingText?: string;
}

export default function BaiGaView({ mode, details, onBack, userProfile, refreshProfile, roomId: initialRoomId }: BaiGaViewProps) {
  const { lang } = useLanguage();
  const supabase = createClient();
  const [roomId, setRoomId] = useState<string | undefined>(initialRoomId);
  const [roomData, setRoomData] = useState<any>(null);
  const isPlayer1 = roomId && roomData && userProfile
    ? userProfile.id === roomData.playerXId
    : true;
  const opponentProfile = isPlayer1 ? roomData?.playerO : roomData?.playerX;
  const opponentName = opponentProfile?.username || (roomId ? "Đang chờ..." : "Đối thủ");
  const [copiedLink, setCopiedLink] = useState(false);
  const lastSpaceClickRef = useRef<number>(0);

  // --- STATE CỦA GAME ---
  const [gameState, setGameState] = useState<BaiGaGameState | null>(null);
  const [selectedSpacesP1, setSelectedSpacesP1] = useState<SpaceType[]>(["GRASSLAND", "DUNGEON"]);
  const [selectedSpacesP2, setSelectedSpacesP2] = useState<SpaceType[]>(["DUNGEON", "HEAVEN"]);
  const [botDifficulty, setBotDifficulty] = useState<"EASY" | "HARD">("HARD");
  const [gameSetupMode, setGameSetupMode] = useState<"BOT_EASY" | "BOT_HARD" | "FRIEND">(
    mode === "FRIEND" ? "FRIEND" : "BOT_HARD"
  );
  const [gameStarted, setGameStarted] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const saveAndSetGameState = (state: BaiGaGameState | null) => {
    setGameState(state);
    if (roomId && state) {
      const turnPlayerId = roomData 
        ? (state.activePlayerId === "player1" ? roomData.playerXId : roomData.playerOId)
        : state.activePlayerId;

      fetch("/api/match/baiga/move", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          gameState: JSON.stringify(state),
          turnPlayerId,
        }),
      }).catch((err) => console.error("Lỗi đồng bộ nước đi:", err));
    }
  };

  const updateSpacesInDb = async (spaces: SpaceType[], isP1: boolean) => {
    if (!roomId || roomData?.status !== "WAITING") return;
    try {
      let currentBoard: any = {};
      if (roomData?.board) {
        try {
          currentBoard = JSON.parse(roomData.board);
        } catch (e) {}
      }
      if (isP1) {
        currentBoard.p1Spaces = spaces;
      } else {
        currentBoard.p2Spaces = spaces;
      }
      await supabase
        .from("GameRoom")
        .update({ board: JSON.stringify(currentBoard) })
        .eq("id", roomId);
    } catch (e) {
      console.error("Lỗi cập nhật không gian cờ lên DB:", e);
    }
  };

  // Đồng bộ không gian chọn của P1
  useEffect(() => {
    if (!roomId || !userProfile || !roomData) return;
    if (roomData.status !== "WAITING") return;
    if (isPlayer1 && selectedSpacesP1.length > 0) {
      let dbP1Spaces: string[] = [];
      if (roomData.board) {
        try {
          const parsed = JSON.parse(roomData.board);
          if (parsed && parsed.p1Spaces) dbP1Spaces = parsed.p1Spaces;
        } catch (e) {}
      }
      const isSame = dbP1Spaces.length === selectedSpacesP1.length &&
        selectedSpacesP1.every((val) => dbP1Spaces.includes(val));
      if (!isSame) {
        updateSpacesInDb(selectedSpacesP1, true);
      }
    }
  }, [selectedSpacesP1, isPlayer1, roomId, userProfile, roomData]);

  // Đồng bộ không gian chọn của P2
  useEffect(() => {
    if (!roomId || !userProfile || !roomData) return;
    if (roomData.status !== "WAITING") return;
    if (!isPlayer1 && selectedSpacesP2.length > 0) {
      let dbP2Spaces: string[] = [];
      if (roomData.board) {
        try {
          const parsed = JSON.parse(roomData.board);
          if (parsed && parsed.p2Spaces) dbP2Spaces = parsed.p2Spaces;
        } catch (e) {}
      }
      const isSame = dbP2Spaces.length === selectedSpacesP2.length &&
        selectedSpacesP2.every((val) => dbP2Spaces.includes(val));
      if (!isSame) {
        updateSpacesInDb(selectedSpacesP2, false);
      }
    }
  }, [selectedSpacesP2, isPlayer1, roomId, userProfile, roomData]);

  // Đăng ký Supabase Realtime để đồng bộ bàn đấu online
  useEffect(() => {
    if (!roomId) return;

    const fetchInitialRoom = async () => {
      try {
        const { data } = await supabase
          .from("GameRoom")
          .select(`
            *,
            playerX:User!GameRoom_playerXId_fkey(*),
            playerO:User!GameRoom_playerOId_fkey(*)
          `)
          .eq("id", roomId)
          .single();
        if (data) {
          setRoomData(data);
          if (data.board) {
            try {
              const parsed = JSON.parse(data.board);
              if (parsed && parsed.players) {
                setGameState(parsed);
                setGameStarted(true);
              } else {
                if (parsed.p1Spaces) setSelectedSpacesP1(parsed.p1Spaces);
                if (parsed.p2Spaces) setSelectedSpacesP2(parsed.p2Spaces);
              }
            } catch (e) {}
          }
        }
      } catch (err) {
        console.error("Lỗi tải phòng ban đầu:", err);
      }
    };
    fetchInitialRoom();

    const channel = supabase
      .channel(`baiga_room_${roomId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "GameRoom",
          filter: `id=eq.${roomId}`,
        },
        (payload) => {
          const updatedRoom = payload.new;
          if (updatedRoom) {
            // Nếu có đối thủ vừa mới tham gia (playerOId đổi từ null/undefined sang có ID)
            const opponentJoined = updatedRoom.playerOId && (!roomData || !roomData.playerOId);
            if (opponentJoined) {
              fetchInitialRoom();
              return;
            }
            setRoomData(updatedRoom);
            if (updatedRoom.board) {
              try {
                const parsed = JSON.parse(updatedRoom.board);
                if (parsed && parsed.players) {
                  setGameState(parsed);
                  setGameStarted(true);
                } else {
                  // Chỉ cập nhật lựa chọn của đối thủ để tránh ghi đè giật lag
                  if (isPlayer1) {
                    if (parsed.p2Spaces) setSelectedSpacesP2(parsed.p2Spaces);
                  } else {
                    if (parsed.p1Spaces) setSelectedSpacesP1(parsed.p1Spaces);
                  }
                }
              } catch (e) {}
            }
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId, userProfile]);

  // --- TRẠNG THÁI HIỂN THỊ CHI TIẾT CARD ---
  const [hoveredCard, setHoveredCard] = useState<any>(null);
  const [showItemSelectionModal, setShowItemSelectionModal] = useState(false);
  const [spellCardToPlay, setSpellCardToPlay] = useState<CardRuntimeState | null>(null);
  const [selectedItemToKeep, setSelectedItemToKeep] = useState<string>("");
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [eloResult, setEloResult] = useState<any>(null);
  const [savingElo, setSavingElo] = useState(false);

  // --- MỚI: CHẾ ĐỘ GIẢI THÍCH & BANNER THÔNG BÁO ---
  const [explainMode, setExplainMode] = useState(false);
  const [explainCard, setExplainCard] = useState<CardRuntimeState | null>(null);
  const [showCardGalleryModal, setShowCardGalleryModal] = useState(false);
  const [galleryCategory, setGalleryCategory] = useState<string>("ALL");
  const [middleBanner, setMiddleBanner] = useState<{
    title: string;
    subtitle: string;
    type: "summon" | "spell" | "equip" | "trap" | "attack" | "damage" | "death" | "info";
  } | null>(null);

  // --- MỚI: TRẠNG THÁI ANIMATION COMBAT & THỐNG KÊ HP ---
  const [combatAnim, setCombatAnim] = useState<CombatAnimationState | null>(null);
  const [deathNotice, setDeathNotice] = useState<{ name: string; owner: string; items: string[] } | null>(null);
  const [showDamageBreakdown, setShowDamageBreakdown] = useState<string | null>(null);

  // --- MOBILE BOTTOM SHEET CONTROLS ---
  const [showMobileLog, setShowMobileLog] = useState(false);
  const [showSpaceSummary, setShowSpaceSummary] = useState<SpaceType | null>(null);
  const [spellEffectOverlay, setSpellEffectOverlay] = useState<{
    title: string;
    targetName: string;
    detail: string;
    fromValue: string;
    toValue: string;
    type: "hp" | "damage" | "space";
  } | null>(null);

  // Audio Context & Scroll Refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const logContainerRef = useRef<HTMLDivElement | null>(null);

  const handleExitRoom = async () => {
    setShowExitConfirm(false);
    if (roomId) {
      try {
        if (roomData?.status === "PLAYING") {
          // Xử thua ngay lập tức
          const res = await fetch("/api/match/forfeit", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ roomId, action: "SURRENDER" }),
          });
          if (!res.ok) {
            const err = await res.json();
            alert(err.error || "Không thể xử lý đầu hàng!");
          }
        } else if (roomData?.status === "WAITING" && isPlayer1) {
          // Hủy phòng nếu chủ phòng thoát khi chưa ai vào
          await supabase
            .from("GameRoom")
            .update({ status: "FINISHED" })
            .eq("id", roomId);
        }
      } catch (err) {
        console.error("Lỗi khi rời phòng:", err);
      }
    }
    onBack();
  };

  // Tự động cuộn xuống dưới cùng của nhật ký khi có tin mới
  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [gameState?.eventLog.length, showMobileLog]);

  // Cấu hình độ khó Bot dựa theo Elo của người chơi cho chế độ Xếp hạng
  useEffect(() => {
    if (mode === "RANDOM" && userProfile) {
      const userElo = userProfile.eloBaiGa ?? 100;
      const diff = userElo < 1000 ? "EASY" : "HARD";
      setBotDifficulty(diff);
      setGameSetupMode(diff === "EASY" ? "BOT_EASY" : "BOT_HARD");
    }
  }, [mode, userProfile]);

  // Phát âm thanh đơn giản
  const playSound = (type: "draw" | "summon" | "spell" | "equip" | "trap" | "attack" | "damage" | "win" | "lose") => {
    if (!soundEnabled) return;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        ctx.resume();
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      const now = ctx.currentTime;

      if (type === "draw") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(500, now + 0.1);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
      } else if (type === "summon") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.exponentialRampToValueAtTime(800, now + 0.2);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
        osc.start(now);
        osc.stop(now + 0.2);
      } else if (type === "spell") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(600, now);
        osc.frequency.linearRampToValueAtTime(1200, now + 0.3);
        gain.gain.setValueAtTime(0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
        osc.start(now);
        osc.stop(now + 0.3);
      } else if (type === "equip") {
        osc.type = "triangle";
        osc.frequency.setValueAtTime(400, now);
        osc.frequency.exponentialRampToValueAtTime(600, now + 0.15);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (type === "trap") {
        osc.type = "square";
        osc.frequency.setValueAtTime(100, now);
        osc.frequency.exponentialRampToValueAtTime(400, now + 0.25);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (type === "attack") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(150, now);
        osc.frequency.linearRampToValueAtTime(80, now + 0.15);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
        osc.start(now);
        osc.stop(now + 0.15);
      } else if (type === "damage") {
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(90, now);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (type === "win") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(523.25, now);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
        osc.start(now);
        osc.stop(now + 0.5);
      } else if (type === "lose") {
        osc.type = "sine";
        osc.frequency.setValueAtTime(150, now);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.6);
        osc.start(now);
        osc.stop(now + 0.6);
      }
    } catch (e) {
      console.warn("Lỗi phát âm thanh Web Audio API:", e);
    }
  };

  // --- HÀNH ĐỘNG KHỞI TẠO TRẬN ĐẤU ---
  const handleStartGame = () => {
    const currentSpacesP1 = isPlayer1 ? selectedSpacesP1 : selectedSpacesP2;
    const currentSpacesP2 = isPlayer1 ? selectedSpacesP2 : selectedSpacesP1;

    if (currentSpacesP1.length !== 2) {
      alert("Vui lòng chọn chính xác 2 không gian cho Bộ bài của bạn.");
      return;
    }

    if (gameSetupMode === "FRIEND" && !roomId) {
      // Gọi API tạo phòng đấu bạn bè cho Gà Chiến
      fetch("/api/match/create-friend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ gameType: "BAI_GA", wager: 0 }),
      })
        .then((res) => {
          if (res.ok) return res.json();
          throw new Error("Không thể kết nối đến server");
        })
        .then((room) => {
          setRoomId(room.id);
          setRoomData(room);
        })
        .catch((err) => {
          alert("Lỗi tạo phòng bạn bè: " + err.message);
        });
      return;
    }

    if (currentSpacesP2.length !== 2) {
      // Mặc định không gian đối thủ nếu chưa chọn
      if (isPlayer1) {
        setSelectedSpacesP2(["DUNGEON", "HEAVEN"]);
      } else {
        setSelectedSpacesP1(["DUNGEON", "HEAVEN"]);
      }
    }

    const playMode: GameMode = roomId 
      ? (mode === "RANDOM" ? (botDifficulty === "EASY" ? "BOT_EASY" : "BOT_HARD") : "FRIEND_LOSE")
      : (gameSetupMode === "BOT_EASY"
        ? "BOT_EASY"
        : "BOT_HARD");

    const spacesP1 = isPlayer1 ? selectedSpacesP1 : selectedSpacesP2;
    const spacesP2 = isPlayer1 ? selectedSpacesP2 : selectedSpacesP1;

    const state = initGameState(playMode, spacesP1, spacesP2);
    saveAndSetGameState(state);
    setGameStarted(true);
    playSound("draw");

    setMiddleBanner({
      title: "⚔️ TRẬN ĐẤU BẮT ĐẦU",
      subtitle: "Bày gà đã sẵn sàng lâm trận!",
      type: "info"
    });
    setTimeout(() => setMiddleBanner(null), 1500);
  };

  // --- KIỂM TRÀ LƯỢT ĐI CỦA BOT TỰ ĐỘNG ---
  useEffect(() => {
    if (!gameStarted || !gameState || gameState.gameOver) return;

    const isBotTurn = gameState.activePlayerId === "player2";
    const isBotMode = (gameState.mode === "BOT_EASY" || gameState.mode === "BOT_HARD") && (!roomId || roomData?.playerOId === "bot");

    if (isBotTurn && isBotMode && !combatAnim) {
      const difficulty = (gameState.mode === "BOT_EASY" || (gameState.mode === "RANK" && botDifficulty === "EASY")) ? "EASY" : "HARD";
      const timer = setTimeout(() => {
        const botAction = getBaiGaBotMove(gameState, "player2", difficulty);
        handleExecuteAction("player2", botAction);
      }, 1500);

      return () => clearTimeout(timer);
    }
  }, [gameStarted, gameState, combatAnim]);

  // Pháo hoa khi GameOver
  useEffect(() => {
    if (gameState?.gameOver && gameState.winner === "player1") {
      confetti({
        particleCount: 150,
        spread: 80,
        origin: { y: 0.6 },
        colors: ["#D4AF37", "#F3E5AB", "#FF9F0A", "#10B981"]
      });
      playSound("win");
    } else if (gameState?.gameOver && gameState.winner === "player2") {
      playSound("lose");
    }
  }, [gameState?.gameOver, gameState?.winner]);

  // Gửi kết quả ELO xếp hạng lên máy chủ khi game kết thúc
  useEffect(() => {
    if (gameState?.gameOver && mode === "RANDOM" && details?.roomId && !savingElo && !eloResult) {
      setSavingElo(true);
      const outcome = gameState.winner === "player1" ? "WIN" : "LOSE";
      fetch("/api/match/baiga/end", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ roomId: details.roomId, outcome }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setEloResult(data);
            refreshProfile?.();
          } else {
            console.error("Lỗi cập nhật ELO:", data.error);
          }
        })
        .catch((err) => console.error("Lỗi kết nối API ELO:", err))
        .finally(() => setSavingElo(false));
    }
  }, [gameState?.gameOver, mode, details?.roomId]);

  // --- XỬ LÝ HÀNH ĐỘNG HỆ THỐNG ---
  const handleExecuteAction = (playerId: string, action: LegalAction) => {
    if (!gameState) return;

    // Nếu ở chế độ giải thích, click vào bài sẽ mở thông tin chi tiết
    if (explainMode && action.instanceId && action.type !== "END_TURN" && action.type !== "ATTACK") {
      const p = gameState.players[playerId];
      const card = p.hand.find((c) => c.instanceId === action.instanceId) || 
                   (p.fieldChicken?.instanceId === action.instanceId ? p.fieldChicken : null);
      if (card) {
        setExplainCard(card);
      }
      return;
    }

    const nextState = { ...gameState };
    let events: any[] = [];

    // --- INTERCEPT BANNER HÀNH ĐỘNG ---
    const def = action.cardId ? BAI_GA_CARD_POOL[action.cardId] : null;
    const isBotMode = gameState.mode.startsWith("BOT") && (!roomId || roomData?.playerOId === "bot");
    const getPlayerName = (pId: string) => {
      if (pId === (isPlayer1 ? "player1" : "player2")) return "Bạn";
      return isBotMode ? "Bot" : "Đối thủ";
    };
    const actorName = getPlayerName(playerId);

    if (action.type === "SUMMON" && action.instanceId && def) {
      const res = summonChicken(nextState, playerId, action.instanceId);
      events = res.events;
      playSound("summon");
      setMiddleBanner({
        title: "🐓 TRIỆU HỒI GÀ CHÍNH",
        subtitle: `${actorName} đã triệu hồi ${def.name}!`,
        type: "summon"
      });
      setTimeout(() => setMiddleBanner(null), 1200);
    } else if (action.type === "PLAY_SPELL" && action.instanceId && def) {
      const player = nextState.players[playerId];
      const chicken = player.fieldChicken;
      const countAttached = (chicken?.weapon ? 1 : 0) + (chicken?.equipment.length || 0);

      if (action.cardId === "S03" && countAttached > 0 && playerId === "player1" && !showItemSelectionModal) {
        const spellCard = player.hand.find((c) => c.instanceId === action.instanceId)!;
        setSpellCardToPlay(spellCard);
        setSelectedItemToKeep("");
        setShowItemSelectionModal(true);
        return;
      }

      const keepId = playerId === "player1" ? selectedItemToKeep : undefined;
      const res = playSpell(nextState, playerId, action.instanceId, action.space, keepId);
      events = res.events;
      playSound("spell");
      setMiddleBanner({
        title: "✨ KÍCH HOẠT PHÉP",
        subtitle: `${actorName} dùng phép: ${def.name}!`,
        type: "spell"
      });
      setTimeout(() => setMiddleBanner(null), 1200);

      // --- MỚI: DỮ LIỆU HIỆU ỨNG PHÉP THUẬT (SPELL EFFECT OVERLAY) ---
      let overlayData = null;
      const spellCardId = def?.cardId || player.hand.find((c) => c.instanceId === action.instanceId)?.cardId || "";
      const chickenBefore = nextState.players[playerId].fieldChicken;
      const chickenAfter = res.state.players[playerId].fieldChicken;
      const oppChickenBefore = nextState.players[playerId === "player1" ? "player2" : "player1"].fieldChicken;
      const oppChickenAfter = res.state.players[playerId === "player1" ? "player2" : "player1"].fieldChicken;

      if (spellCardId === "S01") {
        overlayData = {
          title: "✨ THỨC ĂN",
          targetName: playerId === "player1" ? "Bạn" : "Đối thủ",
          detail: "Hồi sinh lực cho Player (+5 HP)",
          fromValue: `${nextState.players[playerId].hp} HP`,
          toValue: `${res.state.players[playerId].hp} HP`,
          type: "hp" as const
        };
      } else if (spellCardId === "S02") {
        overlayData = {
          title: "✨ GỌI ĐÀN",
          targetName: "Bài trên tay",
          detail: "Triệu tập đồng đội (+2 Lá)",
          fromValue: `${nextState.players[playerId].hand.length - 1} lá`,
          toValue: `${res.state.players[playerId].hand.length} lá`,
          type: "hp" as const
        };
      } else if (spellCardId === "S03") {
        overlayData = {
          title: "✨ THAY GÀ",
          targetName: "Trận địa",
          detail: "Đổi Gà chính trở về tay",
          fromValue: chickenBefore ? BAI_GA_CARD_POOL[chickenBefore.cardId].name : "Trống",
          toValue: chickenAfter ? BAI_GA_CARD_POOL[chickenAfter.cardId].name : "Trống",
          type: "space" as const
        };
      } else if (spellCardId === "S04") {
        const dmgBefore = chickenBefore ? getChickenDamage(chickenBefore, nextState.currentSpace, oppChickenBefore) : 0;
        const dmgAfter = chickenAfter ? getChickenDamage(chickenAfter, res.state.currentSpace, oppChickenAfter) : 0;
        overlayData = {
          title: "⚡ TIẾN HÓA",
          targetName: chickenBefore ? BAI_GA_CARD_POOL[chickenBefore.cardId].name : "Gà chính",
          detail: "Đột phá lực công (+3 Damage)",
          fromValue: `⚔️ ${dmgBefore}`,
          toValue: `⚔️ ${dmgAfter}`,
          type: "damage" as const
        };
      } else if (spellCardId === "S05") {
        overlayData = {
          title: "✨ HỒI SỨC",
          targetName: chickenBefore ? BAI_GA_CARD_POOL[chickenBefore.cardId].name : "Gà chính",
          detail: "Phục hồi sinh lực (+4 HP)",
          fromValue: `${chickenBefore ? chickenBefore.currentHp : 0} HP`,
          toValue: `${chickenAfter ? chickenAfter.currentHp : 0} HP`,
          type: "hp" as const
        };
      } else if (spellCardId === "S06") {
        const fromTheme = getSpaceThemeStyles(nextState.currentSpace);
        const toTheme = getSpaceThemeStyles(res.state.currentSpace);
        overlayData = {
          title: "🌀 CỔNG KHÔNG GIAN",
          targetName: "Chiến trường",
          detail: "Dịch chuyển chiều không gian trận đấu",
          fromValue: `${fromTheme.emoji} ${fromTheme.name}`,
          toValue: `${toTheme.emoji} ${toTheme.name}`,
          type: "space" as const
        };
      } else if (spellCardId === "S07") {
        const dmgBefore = chickenBefore ? getChickenDamage(chickenBefore, nextState.currentSpace, oppChickenBefore) : 0;
        const dmgAfter = chickenAfter ? getChickenDamage(chickenAfter, res.state.currentSpace, oppChickenAfter) : 0;
        overlayData = {
          title: "⚡ CUỒNG CHIẾN",
          targetName: chickenBefore ? BAI_GA_CARD_POOL[chickenBefore.cardId].name : "Gà chính",
          detail: "Kích phát điên cuồng (+4 Damage, nhận phản phản chấn)",
          fromValue: `⚔️ ${dmgBefore}`,
          toValue: `⚔️ ${dmgAfter}`,
          type: "damage" as const
        };
      } else if (spellCardId === "S08") {
        overlayData = {
          title: "✨ HỒI SINH",
          targetName: "Mộ bài ➔ Tay",
          detail: "Triệu hồi linh hồn Gà trở lại",
          fromValue: `${nextState.players[playerId].hand.length - 1} lá`,
          toValue: `${res.state.players[playerId].hand.length} lá`,
          type: "space" as const
        };
      } else if (spellCardId === "S09") {
        overlayData = {
          title: "✨ TẬP TRUNG",
          targetName: chickenBefore ? BAI_GA_CARD_POOL[chickenBefore.cardId].name : "Gà chính",
          detail: "Ngắm chuẩn yếu hại (Xuyên giáp đối thủ)",
          fromValue: "Bình thường",
          toValue: "Xuyên thấu",
          type: "damage" as const
        };
      } else if (spellCardId === "S10") {
        overlayData = {
          title: "✨ PHÉP MÀU",
          targetName: chickenBefore ? BAI_GA_CARD_POOL[chickenBefore.cardId].name : "Gà chính",
          detail: "Thanh tẩy hoàn toàn hiệu ứng bất lợi",
          fromValue: "Bị nguyền",
          toValue: "Thanh sạch",
          type: "hp" as const
        };
      }

      if (overlayData) {
        setSpellEffectOverlay(overlayData);
        setTimeout(() => setSpellEffectOverlay(null), 1500);
      }
    } else if (action.type === "EQUIP_WEAPON" && action.instanceId && def) {
      const res = equipWeapon(nextState, playerId, action.instanceId);
      events = res.events;
      playSound("equip");
      setMiddleBanner({
        title: "🔪 TRANG BỊ VŨ KHÍ",
        subtitle: `${actorName} gắn ${def.name} cho Gà!`,
        type: "equip"
      });
      setTimeout(() => setMiddleBanner(null), 1200);
    } else if (action.type === "EQUIP_EQUIPMENT" && action.instanceId && def) {
      const res = equipEquipment(nextState, playerId, action.instanceId);
      events = res.events;
      playSound("equip");
      setMiddleBanner({
        title: "🛡️ GẮN PHỤ KIỆN",
        subtitle: `${actorName} trang bị ${def.name} cho Gà!`,
        type: "equip"
      });
      setTimeout(() => setMiddleBanner(null), 1200);
    } else if (action.type === "SET_TRAP" && action.instanceId) {
      const res = setTrap(nextState, playerId, action.instanceId);
      events = res.events;
      playSound("trap");
      setMiddleBanner({
        title: "🪤 ĐẶT BẪY ẨN",
        subtitle: `${actorName} đã úp 1 quân bẫy bí mật!`,
        type: "trap"
      });
      setTimeout(() => setMiddleBanner(null), 1200);
    } else if (action.type === "ATTACK") {
      // --- SEQUENCE ANIMATION TẤN CÔNG (COMBAT SEQUENCE) ---
      const beforeState = { ...gameState };
      const calculationState = { ...gameState };
      const res = executeAttack(calculationState, playerId);

      const isP1 = playerId === "player1";
      const isAttackerP1 = isP1;
      const isSelfAttacker = isAttackerP1 === isPlayer1;
      const isBotMode = gameState.mode.startsWith("BOT") && (!roomId || roomData?.playerOId === "bot");
      const attackerName = isSelfAttacker ? "Bạn" : (isBotMode ? "Bot" : "Đối thủ");
      const defenderName = isSelfAttacker ? (isBotMode ? "Bot" : "Đối thủ") : "Bạn";

      const p1ChickenBefore = beforeState.players.player1.fieldChicken;
      const p2ChickenBefore = beforeState.players.player2.fieldChicken;

      const p1ChickenAfter = calculationState.players.player1.fieldChicken;
      const p2ChickenAfter = calculationState.players.player2.fieldChicken;

      const attackerDmg = isP1
        ? (p1ChickenBefore ? getChickenDamage(p1ChickenBefore, beforeState.currentSpace, p2ChickenBefore) : 0)
        : (p2ChickenBefore ? getChickenDamage(p2ChickenBefore, beforeState.currentSpace, p1ChickenBefore) : 0);

      const defenderDmg = isP1
        ? (p2ChickenBefore ? getChickenDamage(p2ChickenBefore, beforeState.currentSpace, p1ChickenBefore) : 0)
        : (p1ChickenBefore ? getChickenDamage(p1ChickenBefore, beforeState.currentSpace, p2ChickenBefore) : 0);

      const defenderDied = isP1
        ? (p2ChickenBefore !== null && (!p2ChickenAfter || p2ChickenAfter.currentHp <= 0))
        : (p1ChickenBefore !== null && (!p1ChickenAfter || p1ChickenAfter.currentHp <= 0));

      const attackerDied = isP1
        ? (p1ChickenBefore !== null && (!p1ChickenAfter || p1ChickenAfter.currentHp <= 0))
        : (p2ChickenBefore !== null && (!p2ChickenAfter || p2ChickenAfter.currentHp <= 0));

      // 1. Giai đoạn 1: Ra đòn (Attacker Strike)
      setCombatAnim({
        stage: "ATTACK_STRIKE",
        attackerId: playerId,
        damage: attackerDmg
      });
      playSound("attack");

      setMiddleBanner({
        title: "⚔️ PHÁT ĐỘNG TẤN CÔNG",
        subtitle: `${attackerName} chỉ huy Gà chính lao lên tấn công!`,
        type: "attack"
      });

      // 2. Giai đoạn 2: Trúng đòn (Damage Dealt)
      setTimeout(() => {
        setCombatAnim({
          stage: "DAMAGE_DEALT",
          attackerId: playerId,
          damage: attackerDmg,
          floatingText: `-${attackerDmg} HP`,
          defenderDied: defenderDied
        });
        playSound("damage");

        setMiddleBanner({
          title: "💥 ĐÃ GÂY SÁT THƯƠNG",
          subtitle: `Gây ${attackerDmg} sát thương lên Gà đối thủ.`,
          type: "damage"
        });

        // 3. Giai đoạn 3: Phản công hoặc Kết thúc
        setTimeout(() => {
          if (defenderDied) {
            // Đối thủ chết, không phản công
            setCombatAnim(null);
            setMiddleBanner(null);
            calculationState.eventLog = [...calculationState.eventLog, ...res.events];
            saveAndSetGameState(calculationState);

            const victimCard = isP1 ? p2ChickenBefore : p1ChickenBefore;
            setDeathNotice({
              name: BAI_GA_CARD_POOL[victimCard!.cardId].name,
              owner: defenderName,
              items: [
                victimCard!.weapon ? `Vũ khí: ${BAI_GA_CARD_POOL[victimCard!.weapon.cardId].name}` : "",
                ...victimCard!.equipment.map((eq) => `Trang bị: ${BAI_GA_CARD_POOL[eq.cardId].name}`)
              ].filter(Boolean)
            });
          } else {
            // Còn sống -> Bắt đầu Phản công
            setCombatAnim({
              stage: "COUNTER_STRIKE",
              attackerId: isP1 ? "player2" : "player1",
              damage: defenderDmg
            });
            playSound("attack");

            setMiddleBanner({
              title: "⚡ PHẢN CÔNG",
              subtitle: `Gà của ${defenderName} chống trả quyết liệt!`,
              type: "attack"
            });

            // 4. Giai đoạn 4: Nhận sát thương phản công
            setTimeout(() => {
              setCombatAnim({
                stage: "COUNTER_DAMAGE",
                attackerId: isP1 ? "player2" : "player1",
                damage: defenderDmg,
                floatingText: `-${defenderDmg} HP`,
                defenderDied: attackerDied
              });
              playSound("damage");

              setMiddleBanner({
                title: "💥 PHẢN SÁT THƯƠNG",
                subtitle: `Nhận lại ${defenderDmg} sát thương phản công.`,
                type: "damage"
              });

              // Kết thúc combat, cập nhật state chính thức
              setTimeout(() => {
                setCombatAnim(null);
                setMiddleBanner(null);
                calculationState.eventLog = [...calculationState.eventLog, ...res.events];
                saveAndSetGameState(calculationState);

                if (attackerDied) {
                  const victimCard = isP1 ? p1ChickenBefore : p2ChickenBefore;
                  setDeathNotice({
                    name: BAI_GA_CARD_POOL[victimCard!.cardId].name,
                    owner: attackerName,
                    items: [
                      victimCard!.weapon ? `Vũ khí: ${BAI_GA_CARD_POOL[victimCard!.weapon.cardId].name}` : "",
                      ...victimCard!.equipment.map((eq) => `Trang bị: ${BAI_GA_CARD_POOL[eq.cardId].name}`)
                    ].filter(Boolean)
                  });
                }
              }, 800);

            }, 800);
          }
        }, 1000);
      }, 800);

      return;
    } else if (action.type === "END_TURN") {
      const res = endTurn(nextState);
      events = res.events;
      playSound("draw");
      const nextPlayerId = playerId === "player1" ? "player2" : "player1";
      const isNextSelf = nextPlayerId === localPlayerId;
      const isBotMode = gameState.mode.startsWith("BOT") && (!roomId || roomData?.playerOId === "bot");
      const nextPlayerName = isNextSelf ? "Bạn" : (isBotMode ? "Bot" : "Đối thủ");

      setMiddleBanner({
        title: "🔄 ĐỔI LƯỢT",
        subtitle: `Lượt chơi chuyển sang ${nextPlayerName}!`,
        type: "info"
      });
      setTimeout(() => setMiddleBanner(null), 1200);
    }

    // Kiểm tra quét bẫy kích hoạt nếu có trong events
    const trapEvent = events.find((e) => e.message.includes("BẪY KÍCH HOẠT"));
    if (trapEvent) {
      setMiddleBanner({
        title: "💥 BẪY KÍCH HOẠT!",
        subtitle: trapEvent.message,
        type: "trap"
      });
      setTimeout(() => setMiddleBanner(null), 2200);
    }

    nextState.eventLog = [...nextState.eventLog, ...events];
    saveAndSetGameState(nextState);

    setShowItemSelectionModal(false);
    setSpellCardToPlay(null);
    setSelectedItemToKeep("");
  };

  const toggleSpaceSelection = (space: SpaceType) => {
    const now = Date.now();
    if (now - lastSpaceClickRef.current < 350) return; // Throttling: Chống click đúp và lặp âm thanh
    lastSpaceClickRef.current = now;

    if (soundEnabled) {
      sound.playClick();
    }

    if (isPlayer1) {
      if (selectedSpacesP1.includes(space)) {
        setSelectedSpacesP1(selectedSpacesP1.filter((s) => s !== space));
      } else {
        if (selectedSpacesP1.length < 2) {
          setSelectedSpacesP1([...selectedSpacesP1, space]);
        } else {
          setSelectedSpacesP1([selectedSpacesP1[1], space]);
        }
      }
    } else {
      if (selectedSpacesP2.includes(space)) {
        setSelectedSpacesP2(selectedSpacesP2.filter((s) => s !== space));
      } else {
        if (selectedSpacesP2.length < 2) {
          setSelectedSpacesP2([...selectedSpacesP2, space]);
        } else {
          setSelectedSpacesP2([selectedSpacesP2[1], space]);
        }
      }
    }
  };

  // --- TRÍ TUỆ CHI TIẾT SÁT THƯƠNG (BREAKDOWN) ---
  const getDamageBreakdown = (card: CardRuntimeState, opponentCard: CardRuntimeState | null) => {
    if (!gameState) return [`Sức mạnh gốc (Base): ${BAI_GA_CARD_POOL[card.cardId].damage}`];
    const stats = getEffectiveStats(card, gameState, opponentCard);
    return stats.details;
  };

  // Trả về nguyên nhân GameOver cụ thể
  const getGameOverReason = () => {
    if (!gameState) return "";
    if (gameState.winner === "player1") {
      if (gameState.players.player2.hp <= 0) return "Bạn đã tiêu diệt Gà chính của đối thủ và đánh sập HP của họ về 0.";
      if (gameState.players.player2.deck.length === 0) return "Đối thủ hết bài trong bộ bài (Deck out) không thể rút thêm bài.";
      return "Đối thủ đã đầu hàng.";
    } else {
      if (gameState.players.player1.hp <= 0) return "HP của bạn đã bị đối thủ hạ gục về 0.";
      if (gameState.players.player1.deck.length === 0) return "Bạn đã hết sạch bài trong bộ bài (Deck out) và bị xử thua lập tức.";
      return "Bạn đã chịu thất bại.";
    }
  };

  // --- HỆ THỐNG HIỂN THỊ CHI TIẾT CARD ĐỒNG BỘ ---
  const renderCardDetailContent = (card: CardRuntimeState) => {
    const def = BAI_GA_CARD_POOL[card.cardId];
    if (!def) return null;

    const typeLabels: Record<CardType, string> = {
      CHICKEN: "🐔 GÀ CHIẾN BÌNH",
      SPELL: "✨ PHÉP THUẬT",
      WEAPON: "🔪 VŨ KHÍ GẮN KÈM",
      EQUIPMENT: "🛡️ TRANG BỊ BẢO HỘ",
      TRAP: "🪤 BẪY ÚP SÂN",
    };

    const isChicken = def.type === "CHICKEN";
    const oppChicken = p2Chicken;
    const effStats = isChicken && gameState ? getEffectiveStats(card, gameState, oppChicken) : null;

    // Tính chỉ số không gian cho 3 không gian khác nhau
    const getSpaceStatsText = (spaceType: SpaceType) => {
      if (!gameState) return "";
      const mockState: BaiGaGameState = {
        ...gameState,
        currentSpace: spaceType
      };
      
      const stats = getEffectiveStats(card, mockState, oppChicken);
      if (!stats.canSummon) {
        return "❌ Không thể triệu hồi tại đây";
      }
      
      const isSpaceDependent = def.availability === "SPACE_DEPENDENT";
      const hasShoes = card.equipment.some((e) => e.cardId === "E03");
      const isMatch = def.space === spaceType || hasShoes;
      
      if (isSpaceDependent && !isMatch) {
        return `⚠️ Mất hiệu ứng Không Gian (⚔️ ${stats.damage} / ❤️ ${stats.maxHp})`;
      }

      if (stats.damage === def.damage && stats.maxHp === def.maxHp) {
        return "Không thay đổi";
      }

      return `⚔️ ${stats.damage} / ❤️ ${stats.maxHp}`;
    };

    return (
      <div className="space-y-3.5 text-left leading-relaxed">
        <div className="flex justify-between items-center border-b border-[#D4AF37]/10 pb-1.5">
          <h4 className="font-extrabold text-xs md:text-sm text-white uppercase tracking-wider">{def.name}</h4>
          <span className="text-[8px] bg-[#141412] px-1.5 py-0.5 rounded border border-[#D4AF37]/15 text-[#D4AF37] font-semibold">
            {typeLabels[def.type]}
          </span>
        </div>

        {/* Bố cục Responsive Grid: 1 cột trên Mobile, 2 cột trên Tablet/Desktop */}
        <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start">
          <BaiGaCard card={def} size="md" className="hidden sm:flex shrink-0 shadow-xl" />

          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3 md:gap-4 items-start text-[10px] md:text-xs">
            {/* CỘT TRÁI: THÔNG TIN CƠ BẢN */}
            <div className="space-y-3">
              {isChicken && (
                <div className="grid grid-cols-2 gap-1.5 bg-[#0a0a0c]/60 p-1.5 rounded border border-white/5 font-mono">
                  <div>
                    <span className="text-white/40">⚔️ Công:</span> <span className="text-[#FF9F0A] font-bold">{def.damage}</span>
                    {effStats && effStats.damage !== def.damage && (
                      <span className="text-emerald-400 font-bold ml-0.5">➔ {effStats.damage}</span>
                    )}
                  </div>
                  <div>
                    <span className="text-white/40">❤️ HP:</span> <span className="text-emerald-400 font-bold">{def.maxHp}</span>
                    {effStats && effStats.maxHp !== def.maxHp && (
                      <span className="text-emerald-400 font-bold ml-0.5">➔ {effStats.maxHp}</span>
                    )}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div>
                  <span className="text-white/40 block font-semibold text-[8px] uppercase tracking-wider mb-0.5">Mô tả:</span>
                  <p className="text-[#F3E5AB]/90 italic leading-snug">{def.description}</p>
                </div>
                <div>
                  <span className="text-cyan-400 block font-semibold text-[8px] uppercase tracking-wider mb-0.5">Hiệu ứng cốt lõi:</span>
                  <p className="text-[#F3E5AB] leading-snug font-medium text-cyan-300 bg-[#0a0a0c]/40 p-1.5 rounded border border-cyan-500/10">{def.effectText}</p>
                </div>
              </div>
            </div>

            {/* CỘT PHẢI: ĐIỀU KIỆN & THUỘC TÍNH KHÔNG GIAN */}
            <div className="space-y-3">
              <div className="space-y-2">
                <div>
                  <span className="text-white/40 block font-semibold text-[8px] uppercase tracking-wider mb-0.5">Điều kiện kích hoạt:</span>
                  <p className="text-[#F3E5AB]/75 leading-snug">{def.condition}</p>
                </div>
                <div>
                  <span className="text-white/40 block font-semibold text-[8px] uppercase tracking-wider mb-0.5">Cách thức sử dụng:</span>
                  <p className="text-[#F3E5AB]/75 leading-snug">{def.usageText}</p>
                </div>
              </div>

              {isChicken && (
                <div className="border-t border-white/5 pt-2 space-y-1">
                  <span className="text-white/40 block font-semibold text-[8px] uppercase tracking-wider">Ảnh hưởng theo không gian đấu:</span>
                  <div className="space-y-0.5 text-[9px] font-mono leading-relaxed bg-[#0a0a0c]/50 p-1.5 rounded border border-white/5">
                    <div className="flex justify-between border-b border-white/5 pb-0.5">
                      <span>🌳 Đồng Cỏ:</span>
                      <span className="text-white/80">{getSpaceStatsText("GRASSLAND")}</span>
                    </div>
                    <div className="flex justify-between border-b border-white/5 py-0.5">
                      <span>🕳️ Hầm Ngục:</span>
                      <span className="text-white/80">{getSpaceStatsText("DUNGEON")}</span>
                    </div>
                    <div className="flex justify-between pt-0.5">
                      <span>☁️ Thiên Đường:</span>
                      <span className="text-white/80">{getSpaceStatsText("HEAVEN")}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const handleCopyLink = () => {
    if (typeof window === "undefined" || !roomId) return;
    const inviteLink = `${window.location.origin}?joinRoom=${roomId}`;
    navigator.clipboard.writeText(inviteLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // --- PHÒNG ĐẤU BẠN BÈ ĐANG CHỜ ---
  if (roomId && roomData?.status === "WAITING") {
    const inviteLink = typeof window !== "undefined" ? `${window.location.origin}?joinRoom=${roomId}` : roomId;
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#0a0a0c] text-[#F3E5AB] py-12 px-4 relative select-none">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1c1c18_1px,transparent_1px),linear-gradient(to_bottom,#1c1c18_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-5 pointer-events-none"></div>

        <div className="w-full max-w-md pixel-box p-8 bg-[#1C1C18]/90 border border-[#D4AF37]/25 shadow-2xl relative z-10 space-y-6 text-center">
          <button
            onClick={() => setShowExitConfirm(true)}
            className="absolute left-4 top-4 text-[#F3E5AB]/60 hover:text-white flex items-center gap-1.5 text-xs transition border border-[#D4AF37]/10 px-3 py-1.5 rounded-lg bg-[#141412]/80 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" /> Quay lại
          </button>

          <h2 className="text-sm font-bold uppercase text-[#FF9F0A] tracking-wider border-b border-[#D4AF37]/10 pb-3 mt-4">
            Phòng Đấu Bạn Bè
          </h2>

          <p className="text-xs text-[#F3E5AB]/75 leading-relaxed uppercase max-w-xs mx-auto">
            Hãy gửi link mời bên dưới cho bạn bè để cùng tham gia đấu cược {roomData?.wager ?? 0} Coin.
          </p>

          <div className="p-5 flex flex-col items-center justify-center bg-[#141412] border border-[#D4AF37]/15 rounded-xl">
            <div className="bg-white p-2.5 rounded-lg mb-4">
              <QRCodeSVG value={inviteLink} size={150} />
            </div>
            <span className="text-[10px] text-white/40 font-mono select-all break-all">
              ID: {roomId}
            </span>
          </div>

          <button
            onClick={handleCopyLink}
            className="w-full py-3 bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-lg text-xs font-extrabold uppercase transition hover:scale-[1.01] active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
          >
            {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copiedLink ? "Đã copy link mời!" : "Copy Link Mời Trực Tiếp"}
          </button>

          <div className="text-[11px] text-emerald-400 font-bold uppercase tracking-wider animate-pulse pt-2">
            === ĐANG CHỜ BẠN BÈ KẾT NỐI ===
          </div>
        </div>
      </div>
    );
  }

  // --- GIAO DIỆN CHỜ ĐẤU (SETUP SCREEN) ---
  if (!gameStarted) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#0a0a0c] text-[#F3E5AB] py-12 px-4 relative select-none">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1c1c18_1px,transparent_1px),linear-gradient(to_bottom,#1c1c18_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-5 pointer-events-none"></div>

        <div className="w-full max-w-2xl pixel-box p-8 bg-[#1C1C18]/90 border border-[#D4AF37]/25 shadow-2xl relative z-10 space-y-8">
          <div className="text-center space-y-3">
            <button
              onClick={() => setShowExitConfirm(true)}
              className="absolute left-4 top-4 text-[#F3E5AB]/60 hover:text-white flex items-center gap-1.5 text-xs transition border border-[#D4AF37]/10 px-3 py-1.5 rounded-lg bg-[#141412]/80 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" /> Quay lại
            </button>

            <div className="w-20 h-20 rounded-2xl bg-[#141412] border-2 border-[#D4AF37]/35 flex items-center justify-center shadow-lg mx-auto mb-2 relative group">
              <span className="text-4xl group-hover:scale-110 transition-transform">🐔</span>
              <div className="absolute -inset-1 border border-dashed border-[#D4AF37]/20 rounded-2xl animate-[spin_20s_linear_infinite]"></div>
            </div>
            <h1 className="text-3xl font-extrabold uppercase tracking-wider text-white">
              GÀ CHIẾN <span className="text-[#D4AF37]">— ĐẤU TRƯỜNG</span>
            </h1>
            <p className="text-xs text-[#F3E5AB]/70 uppercase tracking-widest">
              Card Game Chiến Thuật 1v1 Cốt Lõi
            </p>
          </div>

          <hr className="border-t border-[#D4AF37]/10" />

          {/* Chọn chế độ chơi (chỉ hiện nếu không phải Xếp Hạng hay Đấu Bạn Bè) */}
          {(mode !== "RANDOM" && mode !== "FRIEND") ? (
            <div className="space-y-3">
              <h3 className="text-sm font-bold uppercase text-[#FF9F0A] tracking-wider">
                1. Chọn chế độ đấu trí:
              </h3>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { key: "BOT_HARD", name: "Bot Khó (Rank)", icon: <Bot className="w-4 h-4 text-[#D4AF37]" />, desc: "Thua khi hết bài" },
                  { key: "BOT_EASY", name: "Bot Dễ (Tập)", icon: <Sparkles className="w-4 h-4 text-[#D4AF37]" />, desc: "Xáo lại bài khi hết" },
                  { key: "FRIEND", name: "Đấu Bạn Bè", icon: <Swords className="w-4 h-4 text-[#D4AF37]" />, desc: "Tạo phòng thách đấu" },
                ].map((mOpt) => (
                  <button
                    key={mOpt.key}
                    onClick={() => setGameSetupMode(mOpt.key as any)}
                    className={`p-4 rounded-xl border flex flex-col items-center justify-center text-center gap-2 transition cursor-pointer ${
                      gameSetupMode === mOpt.key
                        ? "border-[#D4AF37] bg-[#232319] text-[#D4AF37] shadow-[0_0_15px_rgba(212,175,55,0.15)]"
                        : "border-[#D4AF37]/10 bg-[#141412] text-[#F3E5AB]/60 hover:border-[#D4AF37]/30 hover:text-white"
                    }`}
                  >
                    {mOpt.icon}
                    <span className="font-bold text-xs">{mOpt.name}</span>
                    <span className="text-[10px] opacity-75">{mOpt.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : mode === "RANDOM" ? (
            <div className="p-4 rounded-xl border border-orange-500/20 bg-orange-950/10 text-center space-y-1">
              <div className="text-xs font-black uppercase text-[#FF9F0A] tracking-widest flex items-center justify-center gap-1.5 animate-pulse">
                <span>🏆</span> CHẾ ĐỘ XẾP HẠNG (RANKED)
              </div>
              <p className="text-[10px] text-[#F3E5AB]/75">
                Đối thủ: Bot AI ({botDifficulty === "EASY" ? "Dễ" : "Khó"}) dựa trên Elo của bạn ({userProfile?.eloBaiGa ?? 100}).
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-xl border border-[#D4AF37]/20 bg-[#1C1C18] text-center space-y-1">
              <div className="text-xs font-black uppercase text-[#FF9F0A] tracking-widest flex items-center justify-center gap-1.5 animate-pulse">
                👥 ĐẤU BẠN BÈ (FRIEND MATCH)
              </div>
              <p className="text-[10px] text-[#F3E5AB]/75">
                Đối thủ: <span className="font-extrabold text-white">{opponentName}</span>
              </p>
            </div>
          )}

          {/* Chọn Không Gian cho Bộ Bài (2/3) */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-bold uppercase text-[#FF9F0A] tracking-wider">
                2. Chọn Không Gian Cho Bộ Bài (Chọn 2/3):
              </h3>
              <span className="text-xs font-mono text-[#D4AF37]">
                {(isPlayer1 ? selectedSpacesP1 : selectedSpacesP2).length}/2 Đã chọn
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                { space: "GRASSLAND" as SpaceType, emoji: "🌳", name: "Đồng Cỏ", style: "border-emerald-500/20 hover:border-emerald-400 text-emerald-400 bg-emerald-950/20" },
                { space: "DUNGEON" as SpaceType, emoji: "🕳️", name: "Hầm Ngục", style: "border-orange-500/20 hover:border-orange-400 text-orange-400 bg-orange-950/20" },
                { space: "HEAVEN" as SpaceType, emoji: "☁️", name: "Thiên Đường", style: "border-sky-500/20 hover:border-sky-400 text-sky-400 bg-sky-950/20" },
              ].map((spaceOpt) => {
                const isSelected = (isPlayer1 ? selectedSpacesP1 : selectedSpacesP2).includes(spaceOpt.space);
                return (
                  <button
                    key={spaceOpt.space}
                    onClick={() => toggleSpaceSelection(spaceOpt.space)}
                    className={`p-4 rounded-xl border flex flex-col items-center justify-center text-center gap-2 transition cursor-pointer ${
                      isSelected
                        ? "border-2 !border-current shadow-lg"
                        : "opacity-40"
                    } ${spaceOpt.style}`}
                  >
                    <span className="text-3xl">{spaceOpt.emoji}</span>
                    <span className="font-bold text-xs">{spaceOpt.name}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[10px] text-[#F3E5AB]/40 italic text-center">
              * Bộ bài 30 lá của bạn sẽ chỉ chứa các quân Gà và bài phép cổng tương thích với 2 không gian này.
            </p>
          </div>

          {/* Nút bắt đầu */}
          {(() => {
            const isOnline = !!roomId;
            const mySelectedSpaces = isPlayer1 ? selectedSpacesP1 : selectedSpacesP2;

            if (isOnline) {
              if (isPlayer1) {
                // Chủ phòng (Player 1)
                const isReadyToStart = selectedSpacesP1.length === 2 && selectedSpacesP2.length === 2;
                return (
                  <button
                    onClick={handleStartGame}
                    disabled={!isReadyToStart}
                    className={`w-full py-4 text-xs font-bold uppercase tracking-wider rounded-xl transition cursor-pointer ${
                      isReadyToStart
                        ? "bg-gradient-to-r from-[#D4AF37] to-[#FF9F0A] text-black hover:scale-[1.01] active:scale-[0.99] font-extrabold shadow-lg"
                        : "bg-gray-800 text-gray-500 cursor-not-allowed"
                    }`}
                  >
                    {isReadyToStart
                      ? "Vào Trận Quyết Đấu"
                      : selectedSpacesP1.length !== 2
                      ? "Hãy chọn đủ 2 Không Gian cho bạn"
                      : "Chờ đối thủ sẵn sàng (đối thủ chưa chọn)..."}
                  </button>
                );
              } else {
                // Khách (Player 2)
                const isP2Ready = selectedSpacesP2.length === 2;
                return (
                  <button
                    disabled
                    className={`w-full py-4 text-xs font-bold uppercase tracking-wider rounded-xl transition bg-gray-800 text-gray-500 cursor-not-allowed`}
                  >
                    {isP2Ready
                      ? "Đã sẵn sàng. Đang chờ chủ phòng bắt đầu..."
                      : "Hãy chọn đủ 2 Không Gian để sẵn sàng"}
                  </button>
                );
              }
            } else {
              // Chế độ chơi offline / Bot
              const canPlay = selectedSpacesP1.length === 2;
              return (
                <button
                  onClick={handleStartGame}
                  disabled={!canPlay}
                  className={`w-full py-4 text-xs font-bold uppercase tracking-wider rounded-xl transition cursor-pointer ${
                    canPlay
                      ? "bg-gradient-to-r from-[#D4AF37] to-[#FF9F0A] text-black hover:scale-[1.01] active:scale-[0.99] font-extrabold shadow-lg"
                      : "bg-gray-800 text-gray-500 cursor-not-allowed"
                  }`}
                >
                  Vào Trận Quyết Đấu
                </button>
              );
            }
          })()}
        </div>
      </div>
    );
  }

  // --- TRẬN ĐẤU ĐANG DIỄN RA ---
  const localPlayerId = isPlayer1 ? "player1" : "player2";
  const opponentPlayerId = isPlayer1 ? "player2" : "player1";

  const activePlayerId = gameState?.activePlayerId || "player1";
  const p1 = gameState?.players[localPlayerId]!;
  const p2 = gameState?.players[opponentPlayerId]!;
  const currentSpace = gameState?.currentSpace || "GRASSLAND";
  const p1Chicken = p1.fieldChicken;
  const p2Chicken = p2.fieldChicken;
  const legalActions = getLegalActions(gameState!, localPlayerId);

  const getSpaceThemeStyles = (space: SpaceType) => {
    switch (space) {
      case "GRASSLAND":
        return {
          bg: "bg-emerald-950/20",
          border: "border-emerald-500/30",
          glow: "shadow-[inset_0_0_50px_rgba(16,185,129,0.15)]",
          neonBorder: "border-[#10B981]",
          accentColor: "text-emerald-400",
          name: "Đồng Cỏ",
          emoji: "🌳",
          desc: "Đồng Cỏ: Lợi thế phòng ngự & hồi phục. Gà Mẹ tự động hồi 2 HP mỗi đầu lượt."
        };
      case "DUNGEON":
        return {
          bg: "bg-orange-950/20",
          border: "border-orange-500/30",
          glow: "shadow-[inset_0_0_50px_rgba(249,115,22,0.15)]",
          neonBorder: "border-[#F97316]",
          accentColor: "text-orange-400",
          name: "Hầm Ngục",
          emoji: "🕳️",
          desc: "Hầm Ngục: Sân chơi của đấu sĩ. Gà Đen được tăng 2 Sát thương khi HP về dưới 3."
        };
      case "HEAVEN":
        return {
          bg: "bg-sky-950/20",
          border: "border-sky-500/30",
          glow: "shadow-[inset_0_0_50px_rgba(14,165,233,0.15)]",
          neonBorder: "border-[#0EA5E9]",
          accentColor: "text-sky-400",
          name: "Thiên Đường",
          emoji: "☁️",
          desc: "Thiên Đường: Vùng đất thần thánh. Gà Thiên Thần tấn công mà không chịu phản công từ đối thủ."
        };
      default:
        return {
          bg: "bg-[#141412]",
          border: "border-[#D4AF37]/20",
          glow: "",
          neonBorder: "border-[#D4AF37]",
          accentColor: "text-[#D4AF37]",
          name: "Vô định",
          emoji: "🪐",
          desc: "Vô định"
        };
    }
  };

  const spaceStyle = getSpaceThemeStyles(currentSpace);

  // Helper hiển thị Card trong tay (responsive size)
  const renderCardItem = (card: CardRuntimeState, isP1: boolean, isFaceDown: boolean = false) => {
    const def = BAI_GA_CARD_POOL[card.cardId];
    if (isFaceDown) {
      return (
        <div key={card.instanceId} className="w-[110px] h-[155px] md:w-[130px] md:h-[185px] shrink-0 rounded-lg border border-[#D4AF37]/20 bg-[#1C1C18] relative flex items-center justify-center overflow-hidden shadow-md select-none">
          <div className="absolute inset-2 border border-dashed border-[#D4AF37]/10 rounded flex items-center justify-center">
            <span className="text-[#D4AF37]/30 text-[10px] md:text-xs font-bold uppercase tracking-widest rotate-12">GÀ CHIẾN</span>
          </div>
        </div>
      );
    }

    let cardBorder = "border-[#D4AF37]/15";
    let cardGlow = "";
    if (def.type === "CHICKEN") {
      if (def.space === "GRASSLAND") { cardBorder = "border-emerald-500/30"; cardGlow = "shadow-[0_0_8px_rgba(16,185,129,0.05)]"; }
      if (def.space === "DUNGEON") { cardBorder = "border-orange-500/30"; cardGlow = "shadow-[0_0_8px_rgba(249,115,22,0.05)]"; }
      if (def.space === "HEAVEN") { cardBorder = "border-sky-500/30"; cardGlow = "shadow-[0_0_8px_rgba(14,165,233,0.05)]"; }
    } else if (def.type === "SPELL") {
      cardBorder = "border-purple-500/20";
    } else if (def.type === "WEAPON") {
      cardBorder = "border-red-500/20";
    } else if (def.type === "EQUIPMENT") {
      cardBorder = "border-blue-500/20";
    } else if (def.type === "TRAP") {
      cardBorder = "border-yellow-500/20";
    }

    const typeIcons: Record<CardType, string> = {
      CHICKEN: "🐓",
      SPELL: "✨",
      WEAPON: "🔪",
      EQUIPMENT: "🛡️",
      TRAP: "🪤",
    };

    const isSummonable = legalActions.some((act) => act.instanceId === card.instanceId && act.type === "SUMMON");
    const isSpellPlayable = legalActions.some((act) => act.instanceId === card.instanceId && act.type === "PLAY_SPELL");
    const isWeaponEquipable = legalActions.some((act) => act.instanceId === card.instanceId && act.type === "EQUIP_WEAPON");
    const isEquipEquipable = legalActions.some((act) => act.instanceId === card.instanceId && act.type === "EQUIP_EQUIPMENT");
    const isTrapSettable = legalActions.some((act) => act.instanceId === card.instanceId && act.type === "SET_TRAP");

    const isInteractable = isP1 && (isSummonable || isSpellPlayable || isWeaponEquipable || isEquipEquipable || isTrapSettable);
    const calculatedDamage = def.type === "CHICKEN" ? getChickenDamage(card, currentSpace, p2Chicken) : 0;
    const finalHp = def.type === "CHICKEN" ? card.currentHp : 0;

    return (
      <div
        key={card.instanceId}
        onMouseEnter={() => setHoveredCard(card)}
        onMouseLeave={() => setHoveredCard(null)}
        onClick={() => {
          setExplainCard(card);
        }}
        className={`w-[110px] h-[155px] md:w-[130px] md:h-[185px] shrink-0 rounded-lg border bg-[#141412] flex flex-col justify-between p-2 md:p-3 relative overflow-hidden transition-all duration-200 select-none cursor-pointer ${cardBorder} ${cardGlow} ${
          explainMode
            ? "border-cyan-500/40 hover:border-cyan-400 hover:scale-105"
            : isInteractable
            ? "hover:border-[#D4AF37] hover:scale-[1.03] shadow-lg shadow-black/50"
            : "opacity-85 hover:border-white/20 hover:scale-[1.01]"
        }`}
      >
        {/* Header */}
        <div className="flex justify-between items-center">
          <span className="text-[10px] md:text-[11px] font-extrabold text-white/90 truncate max-w-[70px] md:max-w-[85px]">
            {def.name}
          </span>
          <span className="text-[10px] md:text-[11px]">{typeIcons[def.type]}</span>
        </div>

        {/* Thân bài / Mô tả nhanh */}
        <div className="my-auto flex flex-col items-center justify-center">
          {def.type === "CHICKEN" ? (
            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-1.5">
                <span className="text-[#FF9F0A] font-bold text-xs flex items-center gap-0.5"><Sword className="w-3 h-3" />{calculatedDamage}</span>
                <span className="text-white/40">/</span>
                <span className="text-emerald-400 font-bold text-xs flex items-center gap-0.5"><Heart className="w-3 h-3" />{finalHp}</span>
              </div>
              {explainMode && <span className="text-[8px] bg-cyan-900/30 text-cyan-400 px-1 rounded">💡 Xem luật</span>}
            </div>
          ) : (
            <span className="text-[8px] md:text-[9px] text-[#F3E5AB]/75 text-center line-clamp-3 md:line-clamp-4 leading-snug">
              {def.special}
            </span>
          )}
        </div>

        {/* Nút hành động đè lên (Chỉ khi không bật ExplainMode) */}
        {isInteractable && !explainMode && (
          <div className="absolute inset-0 bg-[#0a0a0c]/95 opacity-0 hover:opacity-100 transition-opacity flex flex-col gap-1 items-center justify-center p-1.5 md:p-2">
            {isSummonable && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleExecuteAction(localPlayerId, { type: "SUMMON", instanceId: card.instanceId, cardId: card.cardId });
                }}
                className="w-full py-1 md:py-1.5 text-[9px] font-extrabold uppercase bg-emerald-600 hover:bg-emerald-500 text-white rounded cursor-pointer"
              >
                Summon
              </button>
            )}
            {isSpellPlayable && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  const matchedAct = legalActions.find((a) => a.instanceId === card.instanceId && a.type === "PLAY_SPELL")!;
                  handleExecuteAction(localPlayerId, matchedAct);
                }}
                className="w-full py-1 md:py-1.5 text-[9px] font-extrabold uppercase bg-purple-600 hover:bg-purple-500 text-white rounded cursor-pointer"
              >
                Kích hoạt
              </button>
            )}
            {(isWeaponEquipable || isEquipEquipable) && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  const actType = isWeaponEquipable ? "EQUIP_WEAPON" : "EQUIP_EQUIPMENT";
                  handleExecuteAction(localPlayerId, { type: actType, instanceId: card.instanceId, cardId: card.cardId });
                }}
                className="w-full py-1 md:py-1.5 text-[9px] font-extrabold uppercase bg-blue-600 hover:bg-blue-500 text-white rounded cursor-pointer"
              >
                Trang bị
              </button>
            )}
            {isTrapSettable && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleExecuteAction(localPlayerId, { type: "SET_TRAP", instanceId: card.instanceId, cardId: card.cardId });
                }}
                className="w-full py-1 md:py-1.5 text-[9px] font-extrabold uppercase bg-yellow-600 hover:bg-yellow-500 text-black rounded cursor-pointer"
              >
                Úp Bẫy
              </button>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="flex justify-between items-center text-[8px] md:text-[9px] text-white/50 border-t border-white/5 pt-0.5 md:pt-1">
          <span className="truncate max-w-[50px] md:max-w-[60px]">{def.space === "ALL" ? "Hợp nhất" : def.space}</span>
          
          {/* Tag Tiếp Tục / Hết Lượt */}
          {def.afterAction === "CONTINUE" ? (
            <span className="text-emerald-400 font-bold text-[8px] bg-emerald-950/20 px-1 rounded flex items-center gap-0.5 group relative cursor-help">
              🟢 TIẾP TỤC
              <span className="absolute bottom-full right-0 bg-[#0a0a0c] border border-emerald-500/20 text-[9px] p-2 rounded w-40 text-left font-normal text-[#F3E5AB]/90 leading-snug hidden group-hover:block z-30">
                🟢 Sau khi dùng lá này, bạn vẫn có thể thực hiện hành động khác.
              </span>
            </span>
          ) : (
            <span className="text-red-400 font-bold text-[8px] bg-red-950/20 px-1 rounded flex items-center gap-0.5 group relative cursor-help">
              🔴 HẾT LƯỢT
              <span className="absolute bottom-full right-0 bg-[#0a0a0c] border border-red-500/20 text-[9px] p-2 rounded w-40 text-left font-normal text-[#F3E5AB]/90 leading-snug hidden group-hover:block z-30">
                🔴 Lượt của bạn sẽ kết thúc ngay sau khi dùng lá bài này.
              </span>
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="h-screen w-full bg-[#0a0a0c] text-[#F3E5AB] flex flex-col relative overflow-hidden font-sans select-none">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1c1c18_1px,transparent_1px),linear-gradient(to_bottom,#1c1c18_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-5 pointer-events-none"></div>

      {/* HEADER GAME BAR */}
      <header className="border-b border-[#D4AF37]/15 h-[60px] px-4 md:px-6 flex justify-between items-center bg-[#141412]/95 relative z-20 shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowExitConfirm(true)}
            className="text-[#F3E5AB]/60 hover:text-white flex items-center gap-1 text-xs transition border border-[#D4AF37]/15 px-2.5 py-1 rounded bg-[#1C1C18] cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Thoát
          </button>
          <div>
            <h2 className="text-xs md:text-sm font-bold uppercase tracking-wider text-white">Gà Chiến</h2>
            <p className="text-[9px] md:text-[10px] text-[#FF9F0A] uppercase tracking-widest hidden sm:block">
              Lượt Đấu: {gameState?.turnNumber} • Mode: {gameState?.mode.replace("_", " ")}
            </p>
          </div>
        </div>

        {/* Chế độ giải thích và Nhật ký */}
        <div className="flex items-center gap-2">
          {/* NÚT XEM TOÀN BỘ THẺ BÀI */}
          <button
            onClick={() => setShowCardGalleryModal(true)}
            className="flex items-center gap-1 px-2.5 py-1 text-xs border border-[#D4AF37]/25 rounded bg-[#1C1C18] text-[#D4AF37] hover:bg-[#232319] hover:border-[#D4AF37]/50 transition cursor-pointer font-bold shadow-sm"
            title="Xem toàn bộ các thẻ bài Gà Chiến (TCG Deck Gallery)"
          >
            🎴 BỘ BÀI
          </button>

          {/* NÚT THIẾT LẬP EXPLAIN MODE */}
          <button
            onClick={() => setExplainMode(!explainMode)}
            className={`flex items-center gap-1 px-3 py-1 text-xs border rounded transition cursor-pointer font-bold ${
              explainMode
                ? "bg-cyan-600 border-cyan-400 text-white shadow-[0_0_10px_rgba(6,182,212,0.3)]"
                : "bg-[#1C1C18] border-[#D4AF37]/15 text-[#F3E5AB]/65 hover:text-white"
            }`}
          >
            💡 {explainMode ? "GIẢI THÍCH: BẬT" : "GIẢI THÍCH: TẮT"}
          </button>

          <button
            onClick={() => setShowMobileLog(true)}
            className="lg:hidden flex items-center gap-1.5 px-3 py-1 text-xs border border-[#D4AF37]/15 rounded bg-[#1C1C18] text-[#F3E5AB]/85 hover:text-white cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" /> Nhật ký
          </button>
          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="w-8 h-8 rounded border border-[#D4AF37]/15 bg-[#1C1C18] flex items-center justify-center hover:bg-[#232319] transition cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-[#D4AF37]" /> : <VolumeX className="w-4 h-4 text-white/40" />}
          </button>
        </div>
      </header>

      {/* RESPONSIVE LAYOUT SHELL */}
      <div className="flex-1 w-full max-w-[1700px] mx-auto p-2 md:p-4 flex gap-4 overflow-hidden items-stretch h-[calc(100vh-60px)] min-h-0">
        
        {/* SIDEBAR TRÁI: BATTLE LOG (CHỈ HIỂN THỊ TRÊN DESKTOP) */}
        <div className="hidden lg:flex lg:w-[240px] xl:w-[260px] shrink-0 border border-[#D4AF37]/15 bg-[#141412]/90 backdrop-blur-md rounded-xl flex flex-col overflow-hidden shadow-xl">
          <div className="p-3 border-b border-[#D4AF37]/10 bg-[#1C1C18]/60 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase text-[#FF9F0A] tracking-wider flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#FF9F0A] animate-pulse" /> Nhật ký chiến đấu
            </h3>
            <span className="text-[9px] font-mono bg-[#141412] px-1.5 py-0.5 rounded border border-[#D4AF37]/10 text-[#D4AF37]">
              Lượt {gameState?.turnNumber}
            </span>
          </div>

          {/* List log */}
          <div ref={logContainerRef} className="flex-1 p-3 overflow-y-auto space-y-2 font-mono text-[10px] leading-relaxed">
            {gameState?.eventLog.map((evt, idx) => (
              <div
                key={idx}
                className={`p-1.5 rounded border border-[#D4AF37]/5 bg-[#1C1C18]/30 ${
                  evt.playerId === "player1"
                    ? "border-l border-l-[#D4AF37]"
                    : evt.playerId === "player2"
                    ? "border-l border-l-orange-400"
                    : "border-l border-l-blue-400"
                }`}
              >
                <div className="text-white/80">{evt.message}</div>
              </div>
            ))}
          </div>

          {/* Hover Card Detail Panel (Desktop) */}
          <div className="p-3 border-t border-[#D4AF37]/10 bg-[#1C1C18]/90 min-h-[180px] max-h-[380px] overflow-y-auto flex flex-col justify-center scrollbar-thin">
            {hoveredCard ? (
              renderCardDetailContent(hoveredCard)
            ) : (
              <div className="text-center text-[9px] text-[#F3E5AB]/40">
                <HelpCircle className="w-4 h-4 mx-auto mb-1 opacity-40" />
                Rê chuột lên lá bài để xem trước
              </div>
            )}
          </div>
        </div>

        {/* CỘT GIỮA: CHỨA BOARD GAME VÀ BÀI TAY */}
        <div className="flex-1 h-full flex flex-col gap-3 md:gap-4 min-w-0 overflow-hidden">
          
          {/* TRUNG TÂM: GAME BOARD (FIXED ASPECT RATIO TRÊN DESKTOP) */}
          <div className="flex-1 min-h-0 flex flex-col justify-between overflow-hidden bg-[#0c0c0e]/80 border border-[#D4AF37]/15 rounded-2xl relative shadow-2xl md:aspect-[16/9] game-board-container">
            {/* Background glow theo không gian đấu */}
            <div className={`absolute inset-0 transition-all duration-700 pointer-events-none ${spaceStyle.bg} ${spaceStyle.glow}`}></div>

            {/* 1. KHU VỰC ĐỐI THỦ (OPPONENT REGION - TOP) */}
            <div className="p-3 md:p-4 bg-[#141412]/50 border-b border-[#D4AF37]/10 flex justify-between items-center relative z-10 shrink-0">
              <div className="flex items-center gap-2 md:gap-3">
                <div className="w-8 h-8 md:w-10 md:h-10 rounded-full border border-orange-500/20 bg-orange-950/20 flex items-center justify-center text-base md:text-lg shadow-inner overflow-hidden">
                  {(gameState?.mode.startsWith("BOT") && (!roomId || roomData?.playerOId === "bot")) ? (
                    "🤖"
                  ) : opponentProfile?.avatarUrl ? (
                    <img src={opponentProfile.avatarUrl} alt="Opponent" className="w-full h-full object-cover" />
                  ) : (
                    "👥"
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-bold text-[11px] md:text-xs text-white">
                      {(gameState?.mode.startsWith("BOT") && (!roomId || roomData?.playerOId === "bot")) ? `Bot ${botDifficulty === "EASY" ? "Dễ" : "Khó"}` : opponentName}
                    </h3>
                    <span className="text-[8px] bg-orange-500/10 text-orange-400 px-1 rounded uppercase font-semibold">Địch</span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] md:text-xs font-mono mt-0.5">
                    <Heart className="w-3 h-3 text-red-500 fill-red-500/10" />
                    <span className="text-white font-extrabold">{p2.hp} HP</span>
                  </div>
                </div>
              </div>

              {/* Bài ẩn trong tay đối thủ */}
              <div className="hidden sm:flex gap-1">
                {p2.hand.slice(0, 5).map((_, i) => (
                  <div key={i} className="w-[30px] h-[42px] border border-red-500/20 bg-red-950/20 rounded opacity-65 flex items-center justify-center text-[10px]">
                    🐔
                  </div>
                ))}
                {p2.hand.length > 5 && (
                  <div className="text-[10px] font-mono text-white/40 flex items-center ml-1">+{p2.hand.length - 5}</div>
                )}
              </div>

              {/* TRỰC QUAN GIAO DIỆN GAME PHASE */}
              <div className="hidden md:block">
                {gameState && (
                  <div className="flex items-center gap-2 text-[9px] font-extrabold tracking-wider bg-[#0a0a0c]/80 px-3 py-1 rounded-full border border-white/5 uppercase">
                    <span className="text-emerald-400">RÚT BÀI ✓</span>
                    <span className="text-white/20">➔</span>
                    <span className={activePlayerId === localPlayerId && p1.fieldChicken?.summonTurn !== gameState.turnNumber ? "text-[#FF9F0A] animate-pulse" : "text-[#10B981]"}>Chính Phase ●</span>
                    <span className="text-white/20">➔</span>
                    <span className={activePlayerId === localPlayerId && p1Chicken && legalActions.some(a => a.type === "ATTACK") ? "text-[#FF9F0A] animate-pulse" : "text-white/30"}>Tấn Công</span>
                  </div>
                )}
              </div>

              {/* Bẫy úp và số bài */}
              <div className="flex items-center gap-3">
                <div className="flex gap-1.5">
                  {p2.setTraps.map((_, idx) => (
                    <div key={idx} className="w-[30px] h-[42px] rounded border border-red-500/30 bg-red-950/20 flex items-center justify-center shadow text-[10px]">
                      🪤
                    </div>
                  ))}
                </div>
                <div className="font-mono text-[9px] md:text-[10px] text-white/50 text-right">
                  <div>📚 Bộ: {p2.deck.length}</div>
                  <div>🪦 Mộ: {p2.graveyard.length}</div>
                </div>
              </div>
            </div>

            {/* 2. CHIẾN TRƯỜNG TRUNG TÂM (BATTLEFIELD ARENA) */}
            <div className="flex-1 flex flex-col justify-center items-center gap-3 md:gap-4 relative z-10 py-3 overflow-y-auto px-2">
              
              {/* MIDDLE POPUP BANNER THÔNG BÁO HÀNH ĐỘNG HỆ THỐNG */}
              {middleBanner && (
                <div className="absolute inset-x-4 top-[40%] -translate-y-1/2 z-40 bg-[#1C1C18]/95 border border-[#D4AF37] p-4 rounded-xl shadow-2xl text-center space-y-1 max-w-sm mx-auto animate-[pulse_1s_infinite]">
                  <div className="text-[10px] uppercase font-black tracking-widest text-[#FF9F0A]">{middleBanner.title}</div>
                  <div className="text-xs font-bold text-white">{middleBanner.subtitle}</div>
                </div>
              )}

              {/* SPELL EFFECT OVERLAY */}
              {spellEffectOverlay && (() => {
                const borderGlow = 
                  spellEffectOverlay.type === "hp"
                    ? "border-emerald-500/50 shadow-[0_0_25px_rgba(16,185,129,0.35)]"
                    : spellEffectOverlay.type === "damage"
                    ? "border-red-500/50 shadow-[0_0_25px_rgba(239,68,68,0.35)]"
                    : "border-purple-500/50 shadow-[0_0_25px_rgba(168,85,247,0.35)]";

                const icon = 
                  spellEffectOverlay.type === "hp" ? "💚" : spellEffectOverlay.type === "damage" ? "⚡" : "🌀";

                return (
                  <div className={`absolute inset-x-4 top-[40%] -translate-y-1/2 z-45 bg-[#0a0a0c]/95 border p-4 rounded-2xl max-w-sm mx-auto text-center space-y-3 backdrop-blur-md transition-all duration-300 animate-[slideUp_0.2s_ease-out] ${borderGlow}`}>
                    <div className="flex items-center justify-center gap-1.5 text-xs font-black tracking-widest text-[#D4AF37] uppercase">
                      <span>{icon}</span>
                      <span>{spellEffectOverlay.title}</span>
                    </div>
                    
                    <div className="space-y-0.5">
                      <div className="text-[10px] text-white/50">{spellEffectOverlay.targetName}</div>
                      <div className="text-xs font-bold text-white leading-snug">{spellEffectOverlay.detail}</div>
                    </div>

                    <div className="flex items-center justify-center gap-3 font-mono text-sm font-extrabold pt-1">
                      <span className="text-white/40">{spellEffectOverlay.fromValue}</span>
                      <span className="text-[#D4AF37]">➔</span>
                      <span className="text-emerald-400 animate-pulse">{spellEffectOverlay.toValue}</span>
                    </div>
                  </div>
                );
              })()}

              {/* GÀ CHÍNH ĐỊNH (OPPONENT CHICKEN SLOT) */}
              <div className="flex flex-col items-center gap-1 shrink-0 relative">
                
                {/* HIỂN THỊ FLOATING DAMAGE TEXT CHO ĐỊNH */}
                {combatAnim && combatAnim.attackerId === "player1" && combatAnim.stage === "DAMAGE_DEALT" && (
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-red-600 text-white font-extrabold text-xs md:text-sm px-2.5 py-1 rounded shadow-lg animate-[bounce_1s_infinite] z-40">
                    {combatAnim.floatingText} SÁT THƯƠNG!
                  </div>
                )}

                {p2Chicken ? (
                  <div className="flex items-center gap-3">
                    <div
                      onMouseEnter={() => setHoveredCard(p2Chicken)}
                      onMouseLeave={() => setHoveredCard(null)}
                      onClick={() => setExplainCard(p2Chicken)}
                      className={`w-[110px] h-[155px] md:w-[130px] md:h-[185px] rounded-xl border border-orange-500/40 bg-orange-950/15 flex flex-col justify-between p-2 md:p-3 shadow-lg relative active-chicken-card cursor-pointer hover:border-orange-400 hover:scale-[1.02] transition-all duration-200 ${
                        combatAnim?.attackerId === "player2" && combatAnim?.stage === "ATTACK_STRIKE" ? "animate-shake" : ""
                      } ${
                        combatAnim?.attackerId === "player1" && combatAnim?.stage === "DAMAGE_DEALT" ? "border-red-500 bg-red-950/20" : ""
                      } ${
                        p2Chicken.cardId === "G16" && p2.guardianChickenUsed ? "opacity-60 saturate-50" : ""
                      }`}
                    >
                      <span className="text-[10px] md:text-xs font-extrabold text-white truncate text-center">
                        {BAI_GA_CARD_POOL[p2Chicken.cardId].name}
                      </span>
                      
                      {/* STATS TRỰC QUAN CÓ HOVER BREAKDOWN */}
                      <div className="flex justify-between items-center text-xs md:text-sm font-bold text-white my-auto w-full px-1">
                        <div
                          onMouseEnter={() => setShowDamageBreakdown(p2Chicken.instanceId)}
                          onMouseLeave={() => setShowDamageBreakdown(null)}
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowDamageBreakdown(showDamageBreakdown === p2Chicken.instanceId ? null : p2Chicken.instanceId);
                          }}
                          className="text-[#FF9F0A] flex items-center gap-0.5 cursor-help hover:scale-105 transition"
                        >
                          <Sword className="w-3 h-3 md:w-3.5 md:h-3.5" />
                          <span>{getChickenDamage(p2Chicken, currentSpace, p1Chicken)}</span>
                        </div>
                        <span className="text-emerald-400 flex items-center gap-0.5"><Heart className="w-3 h-3 md:w-3.5 md:h-3.5" />{p2Chicken.currentHp}</span>
                      </div>

                      {/* HP Progress Bar */}
                      <div className="w-full bg-gray-800 rounded-full h-1">
                        <div
                          className="bg-emerald-500 h-1 rounded-full transition-all duration-300"
                          style={{ width: `${(p2Chicken.currentHp / p2Chicken.maxHp) * 100}%` }}
                        ></div>
                      </div>

                      {/* Space Modifier & Status Badges */}
                      <div className="flex gap-1 justify-center items-center py-0.5 border-t border-white/5 text-[8px] font-mono leading-none">
                        {p2Chicken.cardId === "G16" && (
                          p2.guardianChickenUsed ? (
                            <span title={lang === "vi" ? "Đã miễn sát thương — hiệu ứng chỉ sử dụng 1 lần mỗi ván." : "Damage prevented — effect usable once per match."} className="cursor-help text-rose-400 bg-rose-950/40 px-1 rounded border border-rose-500/20 font-bold uppercase">
                              🛡️ {lang === "vi" ? "ĐÃ SỬ DỤNG" : "USED"}
                            </span>
                          ) : (
                            <span title={lang === "vi" ? "Gà Hộ Mệnh: Chặn hoàn toàn 1 đòn sát thương tiếp theo từ đối thủ (1 lần duy nhất mỗi ván)." : "Guardian Chicken: Prevents the next damage event completely (usable once per match)."} className="cursor-help text-emerald-400 bg-emerald-950/40 px-1 rounded border border-emerald-500/20 font-bold uppercase animate-pulse">
                              🛡️ {lang === "vi" ? "SẴN SÀNG" : "READY"}
                            </span>
                          )
                        )}

                        {(() => {
                          const def = BAI_GA_CARD_POOL[p2Chicken.cardId];
                          const hasShoes = p2Chicken.equipment.some((e) => e.cardId === "E03");
                          const isSpaceMatch = def.space === currentSpace || hasShoes;

                          if (def.availability === "SPACE_EXCLUSIVE") {
                            return (
                              <span title={`Độc quyền ${getSpaceThemeStyles(def.space).name}: Chỉ có thể triệu hồi tại đây.`} className="cursor-help text-red-400 bg-red-950/40 px-1 rounded border border-red-500/20 font-extrabold uppercase">
                                {getSpaceThemeStyles(def.space).emoji} Độc Quyền
                              </span>
                            );
                          }

                          if (def.availability === "SPACE_DEPENDENT") {
                            if (isSpaceMatch) {
                              let bonusText = "";
                              if (p2Chicken.cardId === "G02" && currentSpace === "GRASSLAND") bonusText = "+1 DMG";
                              if (p2Chicken.cardId === "G07" && currentSpace === "DUNGEON" && p2Chicken.currentHp <= 3) bonusText = "+2 DMG";
                              if (p2Chicken.cardId === "G10" && currentSpace === "DUNGEON" && p2Chicken.demonBonus) bonusText = `+${p2Chicken.demonBonus} DMG`;

                              return (
                                <span title={`${getSpaceThemeStyles(def.space).name}: Hiệu ứng đang hoạt động.`} className="cursor-help text-emerald-400 bg-emerald-950/40 px-1 rounded border border-emerald-500/20">
                                  {getSpaceThemeStyles(def.space).emoji} {bonusText || "ON"}
                                </span>
                              );
                            } else {
                              return (
                                <span title="Hiệu ứng này chỉ hoạt động tại không gian phù hợp." className="cursor-help text-gray-400 bg-gray-900/60 px-1 rounded border border-gray-700/30">
                                  🌀 OFF
                                </span>
                              );
                            }
                          }

                          return (
                            <span title="Thích nghi: Không bị ảnh hưởng bởi Không Gian." className="cursor-help text-gray-500">
                              🌱 Thích nghi
                            </span>
                          );
                        })()}
                      </div>

                      {/* POPUP BREAKDOWN SÁT THƯƠNG */}
                      {showDamageBreakdown === p2Chicken.instanceId && (
                        <div className="absolute top-full left-0 bg-[#0a0a0c] border border-orange-500/40 text-[9px] p-2 mt-1 rounded w-44 shadow-xl z-35 text-left font-mono leading-relaxed text-[#F3E5AB]">
                          <div className="font-bold text-white border-b border-white/10 pb-0.5 mb-1">⚡ Phân tích Sức Mạnh:</div>
                          {getDamageBreakdown(p2Chicken, p1Chicken).map((l, i) => <div key={i}>{l}</div>)}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col gap-1 text-[9px] md:text-[10px]">
                      <div className="py-0.5 px-2 rounded border border-red-500/20 bg-red-950/20 text-red-300">
                        🔪 {p2Chicken.weapon ? BAI_GA_CARD_POOL[p2Chicken.weapon.cardId].name : "Không vũ khí"}
                      </div>
                      {p2Chicken.equipment.map((eq, eIdx) => (
                        <div key={eIdx} className="py-0.5 px-2 rounded border border-blue-500/20 bg-blue-950/20 text-blue-300 truncate max-w-[90px]">
                          🛡️ {BAI_GA_CARD_POOL[eq.cardId].name}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="w-[110px] h-[155px] md:w-[130px] md:h-[185px] rounded-xl border-2 border-dashed border-orange-500/10 bg-orange-950/5 flex items-center justify-center text-orange-400/20 text-[10px] md:text-xs font-bold active-chicken-card">
                    Sân Đối Thủ Trống
                  </div>
                )}
              </div>

              {/* DẢI KHÔNG GIAN ĐẤU (SPACE BAR CÓ GIẢI THÍCH) */}
              <div
                onClick={() => setShowSpaceSummary(currentSpace)}
                className="flex flex-col items-center gap-1 shrink-0 cursor-pointer hover:scale-[1.02] active:scale-95 transition-all duration-150"
                title="Xem chi tiết luật Không Gian này"
              >
                <div className={`w-full max-w-[280px] md:max-w-md p-1.5 md:p-2 rounded-full border flex items-center justify-between px-4 md:px-6 transition-all duration-300 shadow-md ${spaceStyle.border} ${spaceStyle.bg} bg-opacity-70 backdrop-blur-sm`}>
                  <div className="flex items-center gap-1.5">
                    <span className="text-base md:text-lg">{spaceStyle.emoji}</span>
                    <span className="text-[9px] md:text-xs uppercase font-extrabold tracking-widest text-white">
                      <span className={spaceStyle.accentColor}>{spaceStyle.name}</span>
                    </span>
                  </div>

                  <div className="text-[9px] md:text-xs font-bold uppercase tracking-widest animate-pulse px-2 py-0.5 rounded bg-[#141412]">
                    {activePlayerId === localPlayerId ? (
                      <span className="text-emerald-400">Lượt bạn</span>
                    ) : (
                      <span className="text-orange-400">
                        {(gameState?.mode.startsWith("BOT") && (!roomId || roomData?.playerOId === "bot")) ? "Lượt Bot" : "Lượt đối thủ"}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-[8px] md:text-[9px] text-[#F3E5AB]/50 text-center max-w-[280px] md:max-w-md italic leading-tight">
                  {spaceStyle.desc}
                </div>
              </div>

              {/* BẢNG DỰ BÁO CHIẾN ĐẤU (ATTACK PREVIEW WIDGET) */}
              {activePlayerId === localPlayerId && p1Chicken && (
                <div className="w-full max-w-[280px] md:max-w-md p-2 rounded-xl border border-[#D4AF37]/20 bg-[#1C1C18]/80 text-[9px] md:text-[10px] font-mono leading-relaxed shadow-lg relative shrink-0">
                  <div className="font-extrabold text-white text-center border-b border-[#D4AF37]/10 pb-1 mb-1">
                    🎯 DỰ BÁO KẾT QUẢ GIAO CHIẾN
                  </div>
                  {p2Chicken ? (
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span>Lực đả kích của bạn:</span>
                        <span className="text-emerald-400 font-bold">
                          {getChickenDamage(p1Chicken, currentSpace, p2Chicken)} Damage
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>HP đối thủ sau nhận đòn:</span>
                        <span className="text-white font-bold">
                          {p2Chicken.currentHp} ➔ {Math.max(0, p2Chicken.currentHp - getChickenDamage(p1Chicken, currentSpace, p2Chicken))} HP
                        </span>
                      </div>
                      
                      {p2Chicken.currentHp - getChickenDamage(p1Chicken, currentSpace, p2Chicken) <= 0 ? (
                        <div className="text-[#FF9F0A] font-extrabold text-center pt-1 border-t border-white/5 mt-1">
                          💀 Gà địch sẽ chết lập tức ➔ Địch không thể phản công.
                        </div>
                      ) : currentSpace === "HEAVEN" && p1Chicken.cardId === "G13" ? (
                        <div className="text-sky-400 font-extrabold text-center pt-1 border-t border-white/5 mt-1">
                          ☁️ Hiệu ứng Thiên Thần: Bạn không nhận sát thương phản công.
                        </div>
                      ) : (
                        <div className="space-y-0.5 pt-1 border-t border-white/5 mt-1">
                          <div className="flex justify-between">
                            <span>Sức phản công của địch:</span>
                            <span className="text-orange-400 font-bold">
                              {getChickenDamage(p2Chicken, currentSpace, p1Chicken)} Damage
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>HP của bạn sau phản công:</span>
                            <span className="text-white font-bold">
                              {p1Chicken.currentHp} ➔ {Math.max(0, p1Chicken.currentHp - getChickenDamage(p2Chicken, currentSpace, p1Chicken))} HP
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1 text-center">
                      <p className="text-emerald-400 font-bold">Gà địch trống! Đòn đánh trực tiếp thẳng vào HP người chơi!</p>
                      <p className="text-white">Gây {getChickenDamage(p1Chicken, currentSpace, null)} damage trực tiếp.</p>
                    </div>
                  )}
                </div>
              )}

              {/* GÀ CHÍNH MÌNH (YOUR CHICKEN SLOT) */}
              <div className="flex flex-col items-center gap-1 shrink-0 relative">
                
                {/* HIỂN THỊ FLOATING DAMAGE TEXT CHO TA */}
                {combatAnim && combatAnim.attackerId === "player2" && combatAnim.stage === "COUNTER_DAMAGE" && (
                  <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-red-600 text-white font-extrabold text-xs md:text-sm px-2.5 py-1 rounded shadow-lg animate-[bounce_1s_infinite] z-40">
                    {combatAnim.floatingText} PHẢN SÁT THƯƠNG!
                  </div>
                )}

                {p1Chicken ? (
                  <div className="flex items-center gap-3">
                    <div
                      onMouseEnter={() => setHoveredCard(p1Chicken)}
                      onMouseLeave={() => setHoveredCard(null)}
                      onClick={() => setExplainCard(p1Chicken)}
                      className={`w-[110px] h-[155px] md:w-[130px] md:h-[185px] rounded-xl border border-emerald-500/40 bg-emerald-950/15 flex flex-col justify-between p-2 md:p-3 shadow-lg relative active-chicken-card cursor-pointer hover:border-emerald-400 hover:scale-[1.02] transition-all duration-200 ${
                        combatAnim?.attackerId === "player1" && combatAnim?.stage === "ATTACK_STRIKE" ? "animate-shake" : ""
                      } ${
                        combatAnim?.attackerId === "player2" && combatAnim?.stage === "COUNTER_DAMAGE" ? "border-red-500 bg-red-950/20" : ""
                      } ${
                        p1Chicken.cardId === "G16" && p1.guardianChickenUsed ? "opacity-60 saturate-50" : ""
                      }`}
                    >
                      <span className="text-[10px] md:text-xs font-extrabold text-white truncate text-center">
                        {BAI_GA_CARD_POOL[p1Chicken.cardId].name}
                      </span>
                      
                      {/* STATS TRỰC QUAN CÓ HOVER BREAKDOWN */}
                      <div className="flex justify-between items-center text-xs md:text-sm font-bold text-white my-auto w-full px-1">
                        <div
                          onMouseEnter={() => setShowDamageBreakdown(p1Chicken.instanceId)}
                          onMouseLeave={() => setShowDamageBreakdown(null)}
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowDamageBreakdown(showDamageBreakdown === p1Chicken.instanceId ? null : p1Chicken.instanceId);
                          }}
                          className="text-[#FF9F0A] flex items-center gap-0.5 cursor-help hover:scale-105 transition animate-pulse"
                        >
                          <Sword className="w-3 h-3 md:w-3.5 md:h-3.5" />
                          <span>{getChickenDamage(p1Chicken, currentSpace, p2Chicken)}</span>
                        </div>
                        <span className="text-emerald-400 flex items-center gap-0.5"><Heart className="w-3 h-3 md:w-3.5 md:h-3.5" />{p1Chicken.currentHp}</span>
                      </div>

                      {/* HP Progress Bar */}
                      <div className="w-full bg-gray-800 rounded-full h-1">
                        <div
                          className="bg-emerald-500 h-1 rounded-full transition-all duration-300"
                          style={{ width: `${(p1Chicken.currentHp / p1Chicken.maxHp) * 100}%` }}
                        ></div>
                      </div>

                      {/* Space Modifier & Status Badges */}
                      <div className="flex gap-1 justify-center items-center py-0.5 border-t border-white/5 text-[8px] font-mono leading-none">
                        {p1Chicken.cardId === "G16" && (
                          p1.guardianChickenUsed ? (
                            <span title={lang === "vi" ? "Đã miễn sát thương — hiệu ứng chỉ sử dụng 1 lần mỗi ván." : "Damage prevented — effect usable once per match."} className="cursor-help text-rose-400 bg-rose-950/40 px-1 rounded border border-rose-500/20 font-bold uppercase">
                              🛡️ {lang === "vi" ? "ĐÃ SỬ DỤNG" : "USED"}
                            </span>
                          ) : (
                            <span title={lang === "vi" ? "Gà Hộ Mệnh: Chặn hoàn toàn 1 đòn sát thương tiếp theo từ đối thủ (1 lần duy nhất mỗi ván)." : "Guardian Chicken: Prevents the next damage event completely (usable once per match)."} className="cursor-help text-emerald-400 bg-emerald-950/40 px-1 rounded border border-emerald-500/20 font-bold uppercase animate-pulse">
                              🛡️ {lang === "vi" ? "SẴN SÀNG" : "READY"}
                            </span>
                          )
                        )}

                        {(() => {
                          const def = BAI_GA_CARD_POOL[p1Chicken.cardId];
                          const hasShoes = p1Chicken.equipment.some((e) => e.cardId === "E03");
                          const isSpaceMatch = def.space === currentSpace || hasShoes;

                          if (def.availability === "SPACE_EXCLUSIVE") {
                            return (
                              <span title={`Độc quyền ${getSpaceThemeStyles(def.space).name}: Chỉ có thể triệu hồi tại đây.`} className="cursor-help text-red-400 bg-red-950/40 px-1 rounded border border-red-500/20 font-extrabold uppercase">
                                {getSpaceThemeStyles(def.space).emoji} Độc Quyền
                              </span>
                            );
                          }

                          if (def.availability === "SPACE_DEPENDENT") {
                            if (isSpaceMatch) {
                              let bonusText = "";
                              if (p1Chicken.cardId === "G02" && currentSpace === "GRASSLAND") bonusText = "+1 DMG";
                              if (p1Chicken.cardId === "G07" && currentSpace === "DUNGEON" && p1Chicken.currentHp <= 3) bonusText = "+2 DMG";
                              if (p1Chicken.cardId === "G10" && currentSpace === "DUNGEON" && p1Chicken.demonBonus) bonusText = `+${p1Chicken.demonBonus} DMG`;

                              return (
                                <span title={`${getSpaceThemeStyles(def.space).name}: Hiệu ứng đang hoạt động.`} className="cursor-help text-emerald-400 bg-emerald-950/40 px-1 rounded border border-emerald-500/20">
                                  {getSpaceThemeStyles(def.space).emoji} {bonusText || "ON"}
                                </span>
                              );
                            } else {
                              return (
                                <span title="Hiệu ứng này chỉ hoạt động tại không gian phù hợp." className="cursor-help text-gray-400 bg-gray-900/60 px-1 rounded border border-gray-700/30">
                                  🌀 OFF
                                </span>
                              );
                            }
                          }

                          return (
                            <span title="Thích nghi: Không bị ảnh hưởng bởi Không Gian." className="cursor-help text-gray-500">
                              🌱 Thích nghi
                            </span>
                          );
                        })()}
                      </div>

                      {/* POPUP BREAKDOWN SÁT THƯƠNG */}
                      {showDamageBreakdown === p1Chicken.instanceId && (
                        <div className="absolute top-full left-0 bg-[#0a0a0c] border border-emerald-500/40 text-[9px] p-2 mt-1 rounded w-44 shadow-xl z-35 text-left font-mono leading-relaxed text-[#F3E5AB]">
                          <div className="font-bold text-white border-b border-white/10 pb-0.5 mb-1">⚡ Phân tích Sức Mạnh:</div>
                          {getDamageBreakdown(p1Chicken, p2Chicken).map((l, i) => <div key={i}>{l}</div>)}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col gap-1 text-[9px] md:text-[10px]">
                      <div className="py-0.5 px-2 rounded border border-red-500/20 bg-red-950/20 text-red-300">
                        🔪 {p1Chicken.weapon ? BAI_GA_CARD_POOL[p1Chicken.weapon.cardId].name : "Không vũ khí"}
                      </div>
                      {p1Chicken.equipment.map((eq, eIdx) => (
                        <div key={eIdx} className="py-0.5 px-2 rounded border border-blue-500/20 bg-blue-950/20 text-blue-300 truncate max-w-[90px]">
                          🛡️ {BAI_GA_CARD_POOL[eq.cardId].name}
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="w-[110px] h-[155px] md:w-[130px] md:h-[185px] rounded-xl border-2 border-dashed border-emerald-500/10 bg-emerald-950/5 flex items-center justify-center text-emerald-400/20 text-[10px] md:text-xs font-bold active-chicken-card">
                    Sân Của Bạn Trống
                  </div>
                )}
              </div>
            </div>

            {/* 3. KHU VỰC BẢN THÂN (PLAYER REGION - BOTTOM) */}
            <div className="p-3 bg-[#141412]/60 border-t border-[#D4AF37]/10 flex justify-between items-center relative z-10 shrink-0">
              <div className="flex items-center gap-2 md:gap-3">
                <div className="w-8 h-8 md:w-10 md:h-10 rounded-full border border-emerald-500/20 bg-emerald-950/20 flex items-center justify-center text-base md:text-lg shadow-inner overflow-hidden">
                  {userProfile?.avatarUrl ? (
                    <img src={userProfile.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                  ) : (
                    "😎"
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-bold text-[11px] md:text-xs text-white">
                      {userProfile?.username || "Bạn"}
                    </h3>
                    <span className="text-[8px] bg-emerald-500/10 text-emerald-400 px-1 rounded uppercase font-semibold">Ta</span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] md:text-xs font-mono mt-0.5">
                    <Heart className="w-3 h-3 text-red-500 fill-red-500/10" />
                    <span className="text-white font-extrabold">{p1.hp} HP</span>
                  </div>
                </div>
              </div>

              {/* Các bẫy úp sập */}
              <div className="flex gap-1.5">
                {p1.setTraps.map((trap, idx) => {
                  const def = BAI_GA_CARD_POOL[trap.cardId];
                  return (
                    <div key={idx} className="relative group cursor-pointer">
                      <div className="w-[30px] h-[42px] rounded border border-emerald-500/30 bg-emerald-950/20 flex flex-col justify-center items-center shadow">
                        <span className="text-[9px]">🪤</span>
                      </div>
                      {/* Tooltip chi tiết */}
                      <div className="absolute bottom-full right-0 bg-[#0a0a0c] border border-emerald-500/30 text-[10px] p-2 mt-1 rounded w-48 shadow-lg hidden group-hover:block z-30 leading-relaxed text-left">
                        <div className="font-bold text-white border-b border-white/10 pb-0.5 mb-1">{def.name}</div>
                        <div className="text-[#F3E5AB]/80 text-[9px]">{def.special}</div>
                      </div>
                    </div>
                  );
                })}
                {p1.setTraps.length < 2 && (
                  <div className="w-[30px] h-[42px] rounded border border-dashed border-[#D4AF37]/5 bg-[#141412]/30 flex items-center justify-center opacity-30 text-[8px] text-white/20">
                    TRAP
                  </div>
                )}
              </div>

              {/* Thống kê deck & End Turn */}
              <div className="flex gap-3 items-center">
                <div className="hidden sm:flex flex-col gap-0.5 text-right font-mono text-[9px] md:text-[10px] text-white/50">
                  <div>📚 Bộ: {p1.deck.length}</div>
                  <div>🪦 Mộ: {p1.graveyard.length}</div>
                </div>

                {activePlayerId === localPlayerId ? (
                  <div className="flex gap-2">
                    {p1Chicken && legalActions.some((a) => a.type === "ATTACK") && (
                      <button
                        onClick={() => handleExecuteAction(localPlayerId, { type: "ATTACK" })}
                        className="px-3.5 py-1.5 md:py-2 text-[10px] font-black uppercase bg-red-600 hover:bg-red-500 text-white rounded-lg transition hover:scale-105 shadow-md shadow-red-600/10 cursor-pointer animate-pulse"
                      >
                        TẤN CÔNG
                      </button>
                    )}
                    <button
                      onClick={() => handleExecuteAction(localPlayerId, { type: "END_TURN" })}
                      className="py-1.5 md:py-2 px-3 md:px-4 text-[10px] font-black uppercase bg-[#D4AF37] hover:bg-[#C49F27] text-black rounded-lg transition hover:scale-105 active:scale-95 shadow-md shadow-[#D4AF37]/10 cursor-pointer"
                    >
                      Kết thúc lượt
                    </button>
                  </div>
                ) : (
                  <button
                    disabled
                    className="py-1.5 md:py-2 px-3 md:px-4 text-[10px] font-black uppercase bg-gray-800 text-gray-500 rounded-lg cursor-not-allowed"
                  >
                    Địch...
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 4. KHU VỰC BÀI TRÊN TAY NGƯỜI CHƠI (PLAYER HAND - BOTTOM ANCHORED) */}
          <div className="bg-[#141412]/95 border border-[#D4AF37]/15 py-2 px-4 rounded-xl relative z-10 shrink-0 select-none">
            <div className="max-w-[1200px] mx-auto flex items-center gap-3">
              <span className="hidden sm:block text-[9px] text-white/30 font-extrabold uppercase tracking-wider rotate-90 shrink-0">BÀI TAY</span>
              
              {/* Scroll ngang chứa bài */}
              <div className="flex-1 flex gap-2 md:gap-3 overflow-x-auto py-2 scroll-smooth">
                {p1.hand.map((card) => renderCardItem(card, activePlayerId === localPlayerId))}
              </div>
            </div>
          </div>

        </div> {/* Kết thúc Middle Column Wrapper */}

        {/* SIDEBAR PHẢI: PLAYER INFO & GAME STATS (CHỈ HIỂN THỊ TRÊN DESKTOP RỘNG) */}
        <div className="hidden xl:flex xl:w-[200px] shrink-0 border border-[#D4AF37]/15 bg-[#141412]/90 backdrop-blur-md rounded-xl p-4 flex-col justify-between overflow-y-auto shadow-xl">
          <div className="space-y-4">
            <div className="border-b border-[#D4AF37]/10 pb-2">
              <h3 className="text-xs font-bold uppercase text-[#FF9F0A] tracking-wider flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" /> Thông tin trận
              </h3>
            </div>

            <div className="space-y-2.5 font-mono text-[10px]">
              <div className="flex justify-between">
                <span className="text-white/40">Chế độ:</span>
                <span className="text-white font-bold">{gameState?.mode.replace("BOT_", "BOT ")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/40">Số lượt đi:</span>
                <span className="text-white font-bold">{gameState?.turnNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/40">Không gian:</span>
                <span className={spaceStyle.accentColor}>{spaceStyle.name}</span>
              </div>
            </div>

            <hr className="border-t border-[#D4AF37]/10" />

            {/* Chi tiết ELO nếu có */}
            <div className="space-y-1">
              <span className="text-[9px] text-white/30 uppercase tracking-widest font-semibold">Tài khoản</span>
              <div className="p-2 rounded bg-[#1C1C18]/60 border border-white/5 text-[10px]">
                <div className="font-bold text-white truncate">{userProfile?.username || "Chiến binh Gà"}</div>
                <div className="text-[#D4AF37] font-mono mt-0.5">🏆 ELO: {userProfile?.eloBaiGa ?? 100}</div>
              </div>
            </div>
          </div>

          <div className="text-[9px] text-[#F3E5AB]/40 text-center space-y-1">
            <p>Gà Chiến 🐔 Vuiga.com</p>
            <p className="font-mono">v1.1.0-responsive</p>
          </div>
        </div>

      </div>

      {/* MOBILE LOG BOTTOM SHEET DRAWERS */}
      {showMobileLog && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-end justify-center lg:hidden">
          <div className="w-full max-w-md bg-[#141412] border-t-2 border-t-[#D4AF37] rounded-t-2xl p-4 flex flex-col h-[400px] shadow-2xl space-y-3">
            <div className="flex justify-between items-center pb-2 border-b border-white/10">
              <span className="text-xs font-extrabold uppercase text-[#FF9F0A] flex items-center gap-1.5">
                <Activity className="w-4 h-4 text-[#FF9F0A]" /> Nhật ký chiến đấu
              </span>
              <button
                onClick={() => setShowMobileLog(false)}
                className="text-xs font-bold px-2.5 py-1 rounded bg-gray-800 text-white cursor-pointer"
              >
                Đóng
              </button>
            </div>

            <div ref={logContainerRef} className="flex-1 overflow-y-auto space-y-2 font-mono text-[10px] leading-relaxed">
              {gameState?.eventLog.map((evt, idx) => (
                <div
                  key={idx}
                  className={`p-1.5 rounded border border-[#D4AF37]/5 bg-[#1C1C18]/30 ${
                    evt.playerId === "player1"
                      ? "border-l border-l-[#D4AF37]"
                      : evt.playerId === "player2"
                      ? "border-l border-l-orange-400"
                      : "border-l border-l-blue-400"
                  }`}
                >
                  <div className="text-white/80">{evt.message}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MOBILE ACTION FLOATING BAR (CHỈ HIỂN THỊ DÀNH CHO MOBILE <= 700PX KHI ĐẾN LƯỢT) */}
      <div className="sm:hidden fixed bottom-[165px] right-4 z-20 flex flex-col gap-2">
        {activePlayerId === localPlayerId && p1Chicken && legalActions.some((a) => a.type === "ATTACK") && (
          <button
            onClick={() => handleExecuteAction(localPlayerId, { type: "ATTACK" })}
            className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center text-white shadow-lg active:scale-90 border border-red-500/50 cursor-pointer"
            title="TẤN CÔNG"
          >
            <Swords className="w-5 h-5" />
          </button>
        )}
        {activePlayerId === localPlayerId && (
          <button
            onClick={() => handleExecuteAction(localPlayerId, { type: "END_TURN" })}
            className="w-10 h-10 rounded-full bg-[#D4AF37] flex items-center justify-center text-black shadow-lg active:scale-90 border border-[#D4AF37]/50 font-bold text-xs cursor-pointer"
            title="KẾT THÚC LƯỢT"
          >
            END
          </button>
        )}
      </div>

      {/* MODAL CHI TIẾT THẺ BÀI (CARD DETAIL MODAL) */}
      {explainCard && (() => {
        const def = BAI_GA_CARD_POOL[explainCard.cardId];
        if (!def) return null;

        const isP1HandCard = p1.hand.some((c) => c.instanceId === explainCard.instanceId);
        
        const isSummonable = legalActions.some((act) => act.instanceId === explainCard.instanceId && act.type === "SUMMON");
        const isSpellPlayable = legalActions.some((act) => act.instanceId === explainCard.instanceId && act.type === "PLAY_SPELL");
        const isWeaponEquipable = legalActions.some((act) => act.instanceId === explainCard.instanceId && act.type === "EQUIP_WEAPON");
        const isEquipEquipable = legalActions.some((act) => act.instanceId === explainCard.instanceId && act.type === "EQUIP_EQUIPMENT");
        const isTrapSettable = legalActions.some((act) => act.instanceId === explainCard.instanceId && act.type === "SET_TRAP");

        const isInteractable = activePlayerId === localPlayerId && (isSummonable || isSpellPlayable || isWeaponEquipable || isEquipEquipable || isTrapSettable);

        return (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="p-5 max-w-2xl w-full bg-[#1C1C18] border border-[#D4AF37]/35 rounded-xl space-y-4 shadow-2xl relative">
              
              <button 
                onClick={() => setExplainCard(null)}
                className="absolute top-3 right-3 text-white/40 hover:text-white transition cursor-pointer text-base"
              >
                ✕
              </button>

              <div className="text-center font-bold text-xs text-[#D4AF37] uppercase tracking-wider">
                🔍 CHI TIẾT THẺ BÀI
              </div>

              <div className="max-h-[75vh] sm:max-h-none overflow-y-auto sm:overflow-visible pr-1 scrollbar-thin">
                {renderCardDetailContent(explainCard)}
              </div>

              {/* Action buttons inside detail modal */}
              <div className="flex gap-2 pt-2 border-t border-white/5">
                {isInteractable && isP1HandCard && (
                  <button
                    onClick={() => {
                      setExplainCard(null);
                      if (isSummonable) {
                        handleExecuteAction(localPlayerId, { type: "SUMMON", instanceId: explainCard.instanceId, cardId: explainCard.cardId });
                      } else if (isSpellPlayable) {
                        const matchedAct = legalActions.find((a) => a.instanceId === explainCard.instanceId && a.type === "PLAY_SPELL")!;
                        handleExecuteAction(localPlayerId, matchedAct);
                      } else if (isWeaponEquipable || isEquipEquipable) {
                        const actType = isWeaponEquipable ? "EQUIP_WEAPON" : "EQUIP_EQUIPMENT";
                        handleExecuteAction(localPlayerId, { type: actType, instanceId: explainCard.instanceId, cardId: explainCard.cardId });
                      } else if (isTrapSettable) {
                        handleExecuteAction(localPlayerId, { type: "SET_TRAP", instanceId: explainCard.instanceId, cardId: explainCard.cardId });
                      }
                    }}
                    className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-xs font-bold transition cursor-pointer uppercase"
                  >
                    {isSummonable ? "Triệu Hồi Gà" : isSpellPlayable ? "Kích Hoạt Phép" : isTrapSettable ? "Úp Bẫy" : "Trang Bị"}
                  </button>
                )}
                <button
                  onClick={() => setExplainCard(null)}
                  className={`py-2 text-xs font-bold rounded transition cursor-pointer ${isInteractable && isP1HandCard ? "w-24 bg-gray-800 hover:bg-gray-700 text-white" : "w-full bg-[#D4AF37]/90 hover:bg-[#D4AF37] text-black"}`}
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL CHI TIẾT KHÔNG GIAN (SPACE SUMMARY MODAL) */}
      {showSpaceSummary && (() => {
        const theme = getSpaceThemeStyles(showSpaceSummary);
        
        let gameplay = "";
        let details: string[] = [];
        let boss = "";

        if (showSpaceSummary === "GRASSLAND") {
          gameplay = "Phòng thủ / Phát triển bầy đàn";
          details = [
            "Gà thuộc Đồng Cỏ hoạt động bình thường, các hiệu ứng phụ thuộc Không Gian kích hoạt hoàn chỉnh.",
            "Gà Trống (G02): Nhận thêm +1 ATK (Sát thương) cho đòn tấn công.",
            "Gà Nông Dân (G05): Tự động hồi phục +1 HP vào đầu mỗi lượt đi.",
            "Gà Mẹ (G06) [Boss]: Chỉ được triệu hồi tại Đồng Cỏ. Đầu mỗi lượt tạo thêm 1 lá Gà Con vào tay. Nếu không gian đổi sang loại khác, hiệu ứng tạo Gà Con lập tiếp bị vô hiệu."
          ];
          boss = "👩🌾 Gà Mẹ (G06) - ⚔️ 2 / ❤️ 12";
        } else if (showSpaceSummary === "DUNGEON") {
          gameplay = "Giao tranh khốc liệt / Tối đa sát thương";
          details = [
            "Gà thuộc Hầm Ngục hoạt động bình thường, các hiệu ứng bóng tối trỗi dậy mạnh mẽ.",
            "Gà Đen (G07): Nhận thêm +2 ATK cuồng nộ khi lượng HP hiện tại từ 3 trở xuống.",
            "Gà Quỷ (G10): Mỗi đầu lượt tăng thêm +1 ATK, tích lũy tối đa lên tới +6 (ATK tối đa đạt 8).",
            "Gà Chọi (G12) [Boss]: Chỉ được triệu hồi tại Hầm Ngục. Có quyền phát động tấn công 2 lần mỗi lượt (Đòn đánh thứ 2 sẽ kết thúc lượt lập tức)."
          ];
          boss = "⚔️ Gà Chọi (G12) - ⚔️ 6 / ❤️ 10";
        } else if (showSpaceSummary === "HEAVEN") {
          gameplay = "Hồi phục / Miễn trừ phản công / Thiên hộ";
          details = [
            "Gà thuộc Thiên Đường hoạt động bình thường, nhận sự che chở thần thánh.",
            "Gà Thiên Thần (G13): Tự động giảm 2 sát thương phải nhận đầu tiên trong mỗi lượt.",
            "Phượng Hoàng (G18) [Boss]: Chỉ được triệu hồi tại Thiên Đường. Khi bị tiêu diệt, Phượng Hoàng sẽ tự động tái sinh với 5 HP từ đống tro tàn sau 1 lượt đấu."
          ];
          boss = "🔥 Phượng Hoàng (G18) - ⚔️ 6 / ❤️ 10";
        }

        return (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="p-5 max-w-sm w-full bg-[#1C1C18] border border-[#D4AF37]/35 rounded-xl space-y-4 shadow-2xl relative text-left">
              <button 
                onClick={() => setShowSpaceSummary(null)}
                className="absolute top-3 right-3 text-white/40 hover:text-white transition cursor-pointer text-base"
              >
                ✕
              </button>

              <div className="text-center font-bold text-xs text-[#D4AF37] uppercase tracking-wider">
                🌌 THÔNG TIN KHÔNG GIAN
              </div>

              <div className="space-y-3">
                <div className="text-center">
                  <span className="text-2xl mr-2">{theme.emoji}</span>
                  <span className={`text-base font-black uppercase ${theme.accentColor}`}>{theme.name}</span>
                </div>

                <div className="space-y-1">
                  <span className="text-white/40 block font-semibold text-[8px] uppercase tracking-wider">Lối chơi chủ đạo:</span>
                  <p className="text-white font-bold text-xs">{gameplay}</p>
                </div>

                <div className="space-y-1.5">
                  <span className="text-white/40 block font-semibold text-[9px] uppercase tracking-wider">Quy tắc & hiệu ứng kích hoạt:</span>
                  <ul className="space-y-1 text-[10px] text-[#F3E5AB]/90 leading-relaxed bg-[#0a0a0c]/40 p-2.5 rounded border border-white/5 font-sans list-disc list-inside">
                    {details.map((d, i) => (
                      <li key={i} className="pl-1 -indent-3.5 ml-3.5">{d}</li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-1">
                  <span className="text-white/40 block font-semibold text-[9px] uppercase tracking-wider">Boss Không Gian:</span>
                  <p className="text-[#FF9F0A] font-extrabold text-[10px] font-mono bg-[#141412] px-2 py-1 rounded border border-white/5 inline-block">{boss}</p>
                </div>
              </div>

              <button
                onClick={() => setShowSpaceSummary(null)}
                className="w-full py-2 bg-[#D4AF37]/90 hover:bg-[#D4AF37] text-black font-extrabold text-xs rounded transition cursor-pointer"
              >
                Tôi đã hiểu
              </button>
            </div>
          </div>
        );
      })()}

      {/* THÔNG BÁO GÀ BỊ HẠ (DEATH NOTICE MODAL OVERLAY) */}
      {deathNotice && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="pixel-box p-6 max-w-sm w-full bg-[#1C1C18] border border-red-500/40 space-y-4 shadow-2xl text-center">
            <div className="w-12 h-12 bg-red-950/20 border border-red-500/20 rounded-full flex items-center justify-center text-2xl mx-auto shadow-md">
              ☠️
            </div>
            <div className="space-y-1">
              <h3 className="text-red-500 font-extrabold uppercase tracking-widest text-xs">
                GÀ CHÍNH BỊ TIÊU DIỆT!
              </h3>
              <p className="text-xs text-white font-bold">
                {deathNotice.name} ({deathNotice.owner === "Bạn" ? "Của bạn" : "Của địch"})
              </p>
            </div>
            <p className="text-[10px] text-[#F3E5AB]/70 leading-relaxed">
              Gà đã bị hạ gục và di chuyển vào Mộ bài. Toàn bộ vũ khí và trang bị đi kèm cũng bị hủy bỏ gửi vào Mộ bài:
            </p>

            {deathNotice.items.length > 0 ? (
              <div className="p-2 bg-[#0a0a0c] rounded text-[9px] font-mono text-white/50 text-left space-y-0.5">
                {deathNotice.items.map((item, idx) => (
                  <div key={idx}>• {item} ➔ Graveyard</div>
                ))}
              </div>
            ) : (
              <p className="text-[9px] text-white/40 italic">Không có trang bị nào bị hủy.</p>
            )}

            <button
              onClick={() => setDeathNotice(null)}
              className="w-full py-2 bg-red-900 hover:bg-red-800 text-white rounded text-xs font-bold cursor-pointer"
            >
              Xác nhận
            </button>
          </div>
        </div>
      )}

      {/* MODAL LỰA CHỌN TRANG BỊ KHI THAY GÀ */}
      {showItemSelectionModal && spellCardToPlay && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="pixel-box p-6 max-w-sm w-full bg-[#1C1C18] border border-[#D4AF37]/25 space-y-4">
            <h3 className="text-sm font-bold uppercase text-white tracking-wider text-center">
              Thay Gà: Chọn 1 Trang Bị Để Giữ Lại
            </h3>
            <p className="text-[11px] text-[#F3E5AB]/70 leading-relaxed text-center">
              Theo quy tắc core của Gà Chiến, khi đưa Gà về tay, bạn được chọn **đúng 1 món** (Vũ khí hoặc Trang bị) để giữ lại, các món còn lại sẽ bị gửi vào Mộ bài.
            </p>

            <div className="space-y-2.5 py-2">
              {p1Chicken?.weapon && (
                <label className="flex items-center gap-3 p-2.5 rounded bg-[#141412] border border-[#D4AF37]/10 hover:border-[#D4AF37]/30 transition cursor-pointer">
                  <input
                    type="radio"
                    name="keep-item"
                    value={p1Chicken.weapon.instanceId}
                    checked={selectedItemToKeep === p1Chicken.weapon.instanceId}
                    onChange={() => setSelectedItemToKeep(p1Chicken.weapon!.instanceId)}
                    className="accent-[#D4AF37]"
                  />
                  <div>
                    <span className="text-xs font-bold text-red-400">🔪 {BAI_GA_CARD_POOL[p1Chicken.weapon.cardId].name}</span>
                    <p className="text-[9px] text-white/50">{BAI_GA_CARD_POOL[p1Chicken.weapon.cardId].special}</p>
                  </div>
                </label>
              )}
              {p1Chicken?.equipment.map((eq) => (
                <label key={eq.instanceId} className="flex items-center gap-3 p-2.5 rounded bg-[#141412] border border-[#D4AF37]/10 hover:border-[#D4AF37]/30 transition cursor-pointer">
                  <input
                    type="radio"
                    name="keep-item"
                    value={eq.instanceId}
                    checked={selectedItemToKeep === eq.instanceId}
                    onChange={() => setSelectedItemToKeep(eq.instanceId)}
                    className="accent-[#D4AF37]"
                  />
                  <div>
                    <span className="text-xs font-bold text-blue-400">🛡️ {BAI_GA_CARD_POOL[eq.cardId].name}</span>
                    <p className="text-[9px] text-white/50">{BAI_GA_CARD_POOL[eq.cardId].special}</p>
                  </div>
                </label>
              ))}
            </div>

            <div className="flex gap-2.5">
              <button
                onClick={() => {
                  setShowItemSelectionModal(false);
                  setSpellCardToPlay(null);
                }}
                className="flex-1 py-2 text-xs font-bold bg-gray-800 text-gray-400 hover:text-white rounded transition cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                onClick={() => {
                  if (!selectedItemToKeep) {
                    alert("Vui lòng chọn 1 món để giữ lại!");
                    return;
                  }
                  handleExecuteAction(localPlayerId, {
                    type: "PLAY_SPELL",
                    instanceId: spellCardToPlay.instanceId,
                    cardId: spellCardToPlay.cardId,
                  });
                }}
                className="flex-1 py-2 text-xs font-bold bg-[#D4AF37] hover:bg-[#C49F27] text-black rounded transition cursor-pointer"
              >
                Xác nhận Thay Gà
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOM EXIT CONFIRMATION MODAL */}
      {showExitConfirm && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="pixel-box p-6 max-w-sm w-full bg-[#1C1C18] border border-[#D4AF37]/35 space-y-6 shadow-2xl relative">
            <div className="w-14 h-14 rounded-full bg-red-950/20 border border-red-500/30 flex items-center justify-center text-red-500 text-2xl mx-auto shadow-lg">
              ⚠️
            </div>

            <div className="text-center space-y-2">
              <h3 className="text-sm font-bold uppercase text-white tracking-widest">
                🚨 XÁC NHẬN THOÁT TRẬN
              </h3>
              <p className="text-xs text-[#F3E5AB]/80 leading-relaxed">
                Bạn có chắc chắn muốn rời khỏi trận đấu? Ván cờ này sẽ bị hủy bỏ ngay lập tức và kết quả sẽ không được ghi nhận.
              </p>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setShowExitConfirm(false)}
                className="flex-1 py-2.5 text-xs font-extrabold uppercase bg-gray-800 hover:bg-gray-700 text-[#F3E5AB] rounded-lg transition cursor-pointer"
              >
                Tiếp tục đấu
              </button>
              <button
                onClick={handleExitRoom}
                className="flex-1 py-2.5 text-xs font-black uppercase bg-red-600 hover:bg-red-500 text-white rounded-lg transition shadow-md shadow-red-600/10 cursor-pointer"
              >
                Rời Trận
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL XEM BỘ BÀI IN-GAME (CARD GALLERY MODAL) */}
      {showCardGalleryModal && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md flex items-center justify-center z-50 p-3 md:p-6">
          <div className="bg-[#1C1C18] border border-[#D4AF37]/35 rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Header Modal */}
            <div className="p-4 border-b border-[#D4AF37]/20 flex items-center justify-between bg-[#141412]">
              <div className="flex items-center gap-2">
                <span className="text-xl">🎴</span>
                <div>
                  <h3 className="text-sm md:text-base font-black uppercase text-white tracking-wider flex items-center gap-2">
                    BỘ BÀI CHIẾN THUẬT GÀ CHIẾN
                  </h3>
                  <span className="text-[10px] text-red-400 font-mono flex items-center gap-1">
                    🔒 Đã ẩn thẻ Gà Hộ Mệnh (Kháng toàn sát thương trong 1 vòng)
                  </span>
                </div>
              </div>

              <button
                onClick={() => setShowCardGalleryModal(false)}
                className="w-8 h-8 rounded-lg bg-[#1C1C18] hover:bg-[#232319] border border-white/10 text-white/60 hover:text-white flex items-center justify-center text-sm transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Filter Tabs */}
            <div className="px-4 py-2 border-b border-white/5 bg-[#181814] flex gap-1.5 overflow-x-auto scrollbar-none text-xs">
              {[
                { id: "ALL", label: "Tất cả", icon: "🎴" },
                { id: "CHICKEN", label: "Gà Chiến", icon: "🐓" },
                { id: "SPELL", label: "Phép Thuật", icon: "✨" },
                { id: "WEAPON", label: "Vũ Khí", icon: "🔪" },
                { id: "EQUIPMENT", label: "Trang Bị", icon: "🛡️" },
                { id: "TRAP", label: "Bẫy Úp", icon: "🪤" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setGalleryCategory(tab.id)}
                  className={`px-3 py-1 rounded-md text-[11px] font-semibold transition shrink-0 cursor-pointer flex items-center gap-1 ${
                    galleryCategory === tab.id
                      ? "bg-[#D4AF37] text-black shadow-sm"
                      : "bg-[#141412] text-[#F3E5AB]/70 hover:text-white border border-white/5"
                  }`}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {/* Cards Grid */}
            <div className="flex-1 overflow-y-auto p-4 scrollbar-thin">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {Object.entries(BAI_GA_CARD_POOL)
                  .filter(([id, def]) => {
                    // ẨN G16: Thẻ Gà có khả năng loại bỏ mọi sát thương trong 1 vòng/đòn
                    if (id === "G16") return false;
                    if (galleryCategory === "ALL") return true;
                    return def.type === galleryCategory;
                  })
                  .map(([cardId, cardDef]) => (
                    <BaiGaCard
                      key={cardId}
                      card={cardDef}
                      size="sm"
                      onClick={() => {
                        // Mở chi tiết lá bài thông qua Explain Card
                        setExplainCard({
                          instanceId: "preview_" + cardId,
                          cardId: cardId,
                          ownerId: localPlayerId,
                          zone: "HAND",
                          currentDamage: cardDef.damage,
                          currentHp: cardDef.maxHp,
                          maxHp: cardDef.maxHp,
                          attackCountThisTurn: 0,
                          hasAttackedThisTurn: false,
                          weapon: null,
                          equipment: [],
                          temporaryDamageBonus: 0,
                          temporaryDamageReduction: 0,
                          activeEffects: [],
                          disabledEffects: [],
                          summonTurn: 0,
                          lastAttackTurn: 0,
                        });
                        setShowCardGalleryModal(false);
                      }}
                      className="w-full h-auto aspect-[3/4.4]"
                    />
                  ))}
              </div>
            </div>

            {/* Footer */}
            <div className="p-3 border-t border-white/10 bg-[#141412] flex items-center justify-between text-xs text-white/50">
              <span className="text-[11px] font-mono">Bấm vào bất kỳ thẻ bài nào để xem hiệu ứng chi tiết.</span>
              <button
                onClick={() => setShowCardGalleryModal(false)}
                className="px-4 py-1.5 bg-[#D4AF37] hover:bg-[#C49F27] text-black font-bold rounded-lg text-xs transition cursor-pointer"
              >
                Đóng Thư Viện
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GAMEOVER OVERLAY */}
      {gameState?.gameOver && (
        <div className="fixed inset-0 bg-black/90 flex flex-col items-center justify-center z-50 p-4 space-y-6">
          <div className="w-20 h-20 rounded-full bg-[#1C1C18] border-2 border-[#D4AF37] flex items-center justify-center text-4xl shadow-lg shadow-[#D4AF37]/20">
            {gameState.winner === "player1" ? "🏆" : "💀"}
          </div>

          <div className="text-center space-y-2">
            <h2 className="text-3xl font-extrabold uppercase text-white tracking-wider">
              {gameState.winner === "player1" ? "CHIẾN THẮNG!" : "THẤT BẠI!"}
            </h2>
            <p className="text-sm text-[#F3E5AB]/85 max-w-md mx-auto">
              {gameState.winner === "player1"
                ? "Bạn đã đánh bại đối thủ và bảo vệ thành công danh hiệu Gà Vương!"
                : "Bầy gà của bạn đã gục ngã trước đối thủ đáng gờm. Hãy rút kinh nghiệm và phục thù!"}
            </p>

            {/* HIỂN THỊ CHI TIẾT NGUYÊN NHÂN THẮNG/THUA */}
            <div className="p-3 bg-[#1C1C18] border border-[#D4AF37]/20 rounded-lg max-w-sm mx-auto text-xs text-[#FF9F0A] font-mono leading-relaxed mt-4">
              <span className="font-extrabold text-white uppercase block mb-1">📝 Kết quả trận đấu:</span>
              {getGameOverReason()}
            </div>

            {/* KẾT QUẢ ELO XẾP HẠNG */}
            {mode === "RANDOM" && (
              <div className="p-3.5 bg-[#1C1C18] border border-[#D4AF37]/25 rounded-lg max-w-sm mx-auto text-xs font-mono text-center mt-3 space-y-1.5 shadow-[0_0_15px_rgba(212,175,55,0.08)]">
                <span className="font-extrabold text-[#D4AF37] uppercase block mb-1">🏆 ĐIỂM SỐ XẾP HẠNG</span>
                {savingElo && (
                  <span className="text-gray-400 animate-pulse block">Đang lưu kết quả...</span>
                )}
                {eloResult && (
                  <div className="space-y-1">
                    <div className="text-white">
                      Elo: <span className="text-gray-400">{eloResult.oldElo}</span> ➔{" "}
                      <span className="text-[#D4AF37] font-bold">{eloResult.newElo}</span>{" "}
                      <span className={eloResult.eloChange >= 0 ? "text-emerald-400" : "text-rose-500 font-bold"}>
                        ({eloResult.eloChange >= 0 ? `+${eloResult.eloChange}` : eloResult.eloChange})
                      </span>
                    </div>
                    <div className="text-white">
                      Điểm Rank: <span className="text-gray-400">{eloResult.oldRank.points}</span> ➔{" "}
                      <span className="text-[#D4AF37] font-bold">{eloResult.newRank.points}</span>
                    </div>
                    {eloResult.promoted && (
                      <div className="text-emerald-400 font-extrabold animate-bounce mt-1">🎉 THĂNG HẠNG TIẾN TRÌNH!</div>
                    )}
                    {eloResult.demoted && (
                      <div className="text-rose-500 font-extrabold mt-1">📉 GIẢM HẠNG TIẾN TRÌNH!</div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex gap-4">
            {mode !== "RANDOM" && (
              <button
                onClick={() => {
                  setGameState(null);
                  setGameStarted(false);
                }}
                className="py-3 px-6 text-xs font-black uppercase bg-[#D4AF37] hover:bg-[#C49F27] text-black rounded-lg transition hover:scale-105 active:scale-95 shadow-md shadow-[#D4AF37]/10 cursor-pointer"
              >
                Chơi trận mới
              </button>
            )}
            <button
              onClick={onBack}
              className="py-3 px-6 text-xs font-black uppercase bg-gray-800 hover:bg-gray-700 text-white rounded-lg transition hover:scale-105 active:scale-95 cursor-pointer"
            >
              Về Sảnh Chính
            </button>
          </div>
        </div>
      )}

      {/* INLINE STYLES DÀNH CHO THIẾT BỊ CHIỀU CAO THẤP VÀ ANIMATIONS */}
      <style dangerouslySetInnerHTML={{ __html: `
        /* Custom scrollbar matching Bai Ga game theme */
        ::-webkit-scrollbar {
          width: 5px;
          height: 5px;
        }
        ::-webkit-scrollbar-track {
          background: rgba(20, 20, 18, 0.4);
          border-radius: 9999px;
        }
        ::-webkit-scrollbar-thumb {
          background: rgba(212, 175, 55, 0.25);
          border-radius: 9999px;
          border: 1px solid rgba(212, 175, 55, 0.05);
          transition: background-color 0.2s;
        }
        ::-webkit-scrollbar-thumb:hover {
          background: rgba(212, 175, 55, 0.55);
        }
        * {
          scrollbar-width: thin;
          scrollbar-color: rgba(212, 175, 55, 0.25) rgba(20, 20, 18, 0.4);
        }

        /* Hỗ trợ scrollbar ẩn */
        .scrollbar-none::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-none {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }

        /* Animation rung lắc bài khi tấn công */
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          20% { transform: translateX(-8px) rotate(-1deg); }
          40% { transform: translateX(6px) rotate(1deg); }
          60% { transform: translateX(-6px) rotate(-1deg); }
          80% { transform: translateX(4px) rotate(1deg); }
        }
        .animate-shake {
          animation: shake 0.4s ease-in-out;
        }

        /* Animation bay lên và mờ dần của Floating Damage Text */
        @keyframes float-up {
          0% { transform: translate(-50%, 0); opacity: 0; }
          20% { opacity: 1; }
          80% { opacity: 1; }
          100% { transform: translate(-50%, -40px); opacity: 0; }
        }
        .animate-float-up {
          animation: float-up 1.8s ease-out forwards;
        }

        /* Responsive scale cho chiều cao viewport thấp */
        @media (max-height: 700px) and (min-width: 701px) {
          .game-board-container {
            aspect-ratio: 16/9 !important;
            max-height: calc(100vh - 200px) !important;
            max-width: 950px !important;
          }
          .active-chicken-card {
            height: 145px !important;
            width: 100px !important;
            padding: 0.5rem !important;
          }
        }
        @media (max-height: 580px) and (min-width: 701px) {
          .game-board-container {
            max-height: calc(100vh - 180px) !important;
            max-width: 800px !important;
          }
          .active-chicken-card {
            height: 110px !important;
            width: 80px !important;
            padding: 0.25rem !important;
          }
        }
      `}} />
    </div>
  );
}
