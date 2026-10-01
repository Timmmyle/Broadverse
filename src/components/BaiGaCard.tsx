"use client";

import React from "react";
import { CardDefinition, CardType, SpaceType } from "@/lib/baiGaEngine";
import { 
  Sword, 
  Heart, 
  Sparkles, 
  Crown, 
  Shield, 
  Zap, 
  Compass, 
  Flame, 
  Feather,
  Lock
} from "lucide-react";

export interface BaiGaCardProps {
  card: CardDefinition;
  size?: "sm" | "md" | "lg";
  isSelected?: boolean;
  onClick?: () => void;
  showDetails?: boolean;
  className?: string;
  isFoil?: boolean;
}

// Icon và hình đại diện đặc thù cho từng lá bài
export const CARD_ART_METADATA: Record<string, { icon: string; bgGradient: string; accentColor: string }> = {
  // Gà Đồng Cỏ
  G01: { icon: "🐣", bgGradient: "from-emerald-950/60 to-emerald-900/30", accentColor: "#10b981" },
  G02: { icon: "🐓", bgGradient: "from-amber-950/60 to-emerald-900/40", accentColor: "#f59e0b" },
  G03: { icon: "🛡️🐓", bgGradient: "from-teal-950/60 to-emerald-900/40", accentColor: "#14b8a6" },
  G04: { icon: "🧭🐓", bgGradient: "from-stone-900/70 to-emerald-950/40", accentColor: "#a3e635" },
  G05: { icon: "🌾🐓", bgGradient: "from-lime-950/60 to-emerald-900/40", accentColor: "#84cc16" },
  G06: { icon: "👑🐔", bgGradient: "from-amber-900/60 to-emerald-900/60", accentColor: "#fbbf24" }, // Boss

  // Gà Hầm Ngục
  G07: { icon: "🌑🐓", bgGradient: "from-zinc-950 to-orange-950/50", accentColor: "#f97316" },
  G08: { icon: "⚔️🐓", bgGradient: "from-red-950/70 to-orange-950/50", accentColor: "#ef4444" },
  G09: { icon: "🧟🐓", bgGradient: "from-purple-950/70 to-zinc-900", accentColor: "#a855f7" },
  G10: { icon: "😈🐓", bgGradient: "from-rose-950/80 to-purple-950/60", accentColor: "#f43f5e" },
  G11: { icon: "🗡️🐓", bgGradient: "from-neutral-950 to-red-950/60", accentColor: "#e11d48" },
  G12: { icon: "🥊🐓", bgGradient: "from-amber-950/80 to-red-950/80", accentColor: "#ff7849" }, // Boss

  // Gà Thiên Đường
  G13: { icon: "🪽🐓", bgGradient: "from-sky-950/60 to-cyan-900/40", accentColor: "#38bdf8" },
  G14: { icon: "☀️🐓", bgGradient: "from-yellow-950/60 to-amber-900/40", accentColor: "#fde047" },
  G15: { icon: "🧚🐓", bgGradient: "from-indigo-950/60 to-cyan-900/40", accentColor: "#818cf8" },
  G16: { icon: "🛡️✨", bgGradient: "from-blue-950/70 to-amber-950/50", accentColor: "#60a5fa" }, // Gà Hộ Mệnh (ẩn trong thư viện)
  G17: { icon: "🌟🐓", bgGradient: "from-yellow-900/60 to-sky-950/60", accentColor: "#eab308" },
  G18: { icon: "🔥🦅", bgGradient: "from-amber-950/80 to-orange-900/70", accentColor: "#f59e0b" }, // Boss

  // Phép
  S01: { icon: "🌽", bgGradient: "from-purple-950/70 to-fuchsia-950/40", accentColor: "#c084fc" },
  S02: { icon: "📯", bgGradient: "from-violet-950/70 to-indigo-950/40", accentColor: "#a855f7" },
  S03: { icon: "🔄", bgGradient: "from-purple-950/70 to-blue-950/40", accentColor: "#9333ea" },
  S04: { icon: "🧬", bgGradient: "from-fuchsia-950/70 to-pink-950/40", accentColor: "#e879f9" },
  S05: { icon: "🧪", bgGradient: "from-purple-950/70 to-emerald-950/40", accentColor: "#34d399" },
  S06: { icon: "🌌", bgGradient: "from-indigo-950/80 to-purple-950/60", accentColor: "#818cf8" },
  S07: { icon: "💥", bgGradient: "from-rose-950/80 to-purple-950/60", accentColor: "#fb7185" },
  S08: { icon: "🪦", bgGradient: "from-zinc-950/80 to-purple-950/60", accentColor: "#cbd5e1" },
  S09: { icon: "🎯", bgGradient: "from-purple-950/70 to-cyan-950/40", accentColor: "#38bdf8" },
  S10: { icon: "🪄", bgGradient: "from-fuchsia-950/70 to-amber-950/40", accentColor: "#f472b6" },

  // Vũ khí
  W01: { icon: "⛏️", bgGradient: "from-red-950/70 to-zinc-900", accentColor: "#f87171" },
  W02: { icon: "🦅", bgGradient: "from-red-950/70 to-amber-950/40", accentColor: "#fb923c" },
  W03: { icon: "🗡️", bgGradient: "from-red-950/70 to-rose-900/50", accentColor: "#f43f5e" },
  W04: { icon: "💣", bgGradient: "from-zinc-950 to-red-950/70", accentColor: "#ef4444" },
  W05: { icon: "🌽🔫", bgGradient: "from-amber-950/70 to-red-950/60", accentColor: "#f59e0b" },

  // Trang bị
  E01: { icon: "🪖", bgGradient: "from-blue-950/70 to-slate-900", accentColor: "#60a5fa" },
  E02: { icon: "🛡️", bgGradient: "from-blue-950/70 to-indigo-950/40", accentColor: "#38bdf8" },
  E03: { icon: "👢", bgGradient: "from-blue-950/70 to-sky-950/40", accentColor: "#0284c7" },
  E04: { icon: "🪽⚙️", bgGradient: "from-cyan-950/70 to-blue-950/40", accentColor: "#22d3ee" },
  E05: { icon: "👑", bgGradient: "from-amber-950/70 to-blue-950/50", accentColor: "#fbbf24" },

  // Bẫy
  T01: { icon: "🥚🛡️", bgGradient: "from-amber-950/70 to-yellow-950/50", accentColor: "#eab308" },
  T02: { icon: "⚡💥", bgGradient: "from-orange-950/70 to-amber-950/50", accentColor: "#f97316" },
  T03: { icon: "🕳️🚧", bgGradient: "from-stone-950 to-yellow-950/50", accentColor: "#ca8a04" },
  T04: { icon: "💀🪶", bgGradient: "from-zinc-950 to-amber-950/50", accentColor: "#d97706" },
};

export const TYPE_INFO: Record<CardType, { label: string; icon: string; badgeClass: string; borderClass: string; glowClass: string }> = {
  CHICKEN: {
    label: "GÀ CHIẾN",
    icon: "🐓",
    badgeClass: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
    borderClass: "border-emerald-500/40",
    glowClass: "shadow-[0_0_15px_rgba(16,185,129,0.15)]",
  },
  SPELL: {
    label: "PHÉP THUẬT",
    icon: "✨",
    badgeClass: "bg-purple-500/20 text-purple-300 border-purple-500/40",
    borderClass: "border-purple-500/40",
    glowClass: "shadow-[0_0_15px_rgba(168,85,247,0.15)]",
  },
  WEAPON: {
    label: "VŨ KHÍ",
    icon: "🔪",
    badgeClass: "bg-red-500/20 text-red-300 border-red-500/40",
    borderClass: "border-red-500/40",
    glowClass: "shadow-[0_0_15px_rgba(239,68,68,0.15)]",
  },
  EQUIPMENT: {
    label: "TRANG BỊ",
    icon: "🛡️",
    badgeClass: "bg-blue-500/20 text-blue-300 border-blue-500/40",
    borderClass: "border-blue-500/40",
    glowClass: "shadow-[0_0_15px_rgba(59,130,246,0.15)]",
  },
  TRAP: {
    label: "BẪY ÚP",
    icon: "🪤",
    badgeClass: "bg-amber-500/20 text-amber-300 border-amber-500/40",
    borderClass: "border-amber-500/40",
    glowClass: "shadow-[0_0_15px_rgba(245,158,11,0.15)]",
  },
};

export const SPACE_INFO: Record<SpaceType, { label: string; icon: string; colorClass: string }> = {
  GRASSLAND: { label: "Đồng Cỏ", icon: "🌳", colorClass: "text-emerald-400" },
  DUNGEON: { label: "Hầm Ngục", icon: "🕳️", colorClass: "text-orange-400" },
  HEAVEN: { label: "Thiên Đường", icon: "☁️", colorClass: "text-cyan-400" },
  ALL: { label: "Đa Năng", icon: "🌌", colorClass: "text-purple-400" },
};

export default function BaiGaCard({
  card,
  size = "md",
  isSelected = false,
  onClick,
  showDetails = false,
  className = "",
  isFoil = false,
}: BaiGaCardProps) {
  const typeMeta = TYPE_INFO[card.type] || TYPE_INFO.CHICKEN;
  const spaceMeta = SPACE_INFO[card.space] || SPACE_INFO.ALL;
  const artMeta = CARD_ART_METADATA[card.cardId] || {
    icon: typeMeta.icon,
    bgGradient: "from-zinc-950 to-zinc-900",
    accentColor: "#D4AF37",
  };

  const isBoss = card.boss;
  const isChicken = card.type === "CHICKEN";

  // Phong cách khung viền theo thuộc tính không gian & loại bài
  let frameColor = typeMeta.borderClass;
  let bgOuter = "bg-[#141412]";

  if (isBoss) {
    frameColor = "border-[#D4AF37] ring-1 ring-[#D4AF37]/50";
    bgOuter = "bg-gradient-to-b from-[#241e12] to-[#141412]";
  } else if (isChicken) {
    if (card.space === "GRASSLAND") {
      frameColor = "border-emerald-500/45 hover:border-emerald-400";
    } else if (card.space === "DUNGEON") {
      frameColor = "border-orange-500/45 hover:border-orange-400";
    } else if (card.space === "HEAVEN") {
      frameColor = "border-cyan-500/45 hover:border-cyan-400";
    }
  }

  // Kích thước chuẩn TCG
  const sizeClasses = {
    sm: "w-[110px] h-[160px] text-[9px] p-2",
    md: "w-[175px] h-[255px] text-[11px] p-3",
    lg: "w-[240px] h-[345px] text-xs p-4",
  }[size];

  return (
    <div
      onClick={onClick}
      className={`relative select-none rounded-xl border flex flex-col justify-between overflow-hidden transition-all duration-300 group ${
        onClick ? "cursor-pointer hover:scale-[1.03] active:scale-[0.98]" : ""
      } ${sizeClasses} ${frameColor} ${bgOuter} ${
        isSelected
          ? "ring-2 ring-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.4)] scale-[1.03]"
          : typeMeta.glowClass
      } ${isBoss || isFoil ? "shadow-[0_0_18px_rgba(212,175,55,0.2)]" : ""} ${className}`}
    >
      {/* Hiệu ứng hào quang Hologram cho thẻ Boss */}
      {(isBoss || isFoil) && (
        <div className="absolute inset-0 bg-gradient-to-tr from-amber-500/10 via-yellow-200/5 to-cyan-400/10 pointer-events-none opacity-60 group-hover:opacity-100 transition-opacity" />
      )}

      {/* HEADER: Tên bài & Huy hiệu Loại bài */}
      <div className="relative z-10 flex items-center justify-between gap-1 border-b border-white/10 pb-1">
        <div className="flex items-center gap-1 min-w-0">
          {isBoss && (
            <Crown className="w-3 h-3 text-[#D4AF37] shrink-0 animate-pulse" />
          )}
          <span className="font-extrabold text-white truncate tracking-wide">
            {card.name}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span
            className={`text-[8px] font-mono px-1.5 py-0.2 rounded border ${typeMeta.badgeClass}`}
            title={typeMeta.label}
          >
            {typeMeta.icon}
          </span>
        </div>
      </div>

      {/* ARTWORK / MINH HỌA NGHỆ THUẬT */}
      <div
        className={`relative z-10 w-full rounded-lg bg-gradient-to-b ${artMeta.bgGradient} border border-white/10 flex flex-col items-center justify-center overflow-hidden my-auto shadow-inner transition-transform group-hover:scale-[1.02] ${
          size === "sm" ? "h-14" : size === "md" ? "h-24" : "h-36"
        }`}
      >
        {/* Vòng hào quang rune nền */}
        <div className="absolute inset-0 flex items-center justify-center opacity-20 pointer-events-none">
          <div className="w-16 h-16 md:w-20 md:h-20 border border-dashed border-white/40 rounded-full animate-[spin_20s_linear_infinite]" />
        </div>

        {/* Biểu tượng đại diện */}
        <span
          className={`select-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.6)] ${
            size === "sm" ? "text-2xl" : size === "md" ? "text-4xl" : "text-5xl"
          }`}
        >
          {artMeta.icon}
        </span>

        {/* Huy hiệu không gian thu nhỏ bên góc ảnh */}
        {card.space !== "ALL" && (
          <div className="absolute top-1 left-1.5 flex items-center gap-0.5 text-[8px] font-mono bg-black/60 px-1 py-0.5 rounded border border-white/10">
            <span>{spaceMeta.icon}</span>
            {size !== "sm" && <span className={spaceMeta.colorClass}>{spaceMeta.label}</span>}
          </div>
        )}

        {/* Boss Badge */}
        {isBoss && (
          <div className="absolute top-1 right-1.5 text-[7px] font-black uppercase tracking-wider bg-[#D4AF37] text-black px-1.5 py-0.5 rounded shadow">
            BOSS
          </div>
        )}
      </div>

      {/* TEXT HIỆU ỨNG CHI TIẾT (SIZE MD & LG) */}
      {size !== "sm" && (
        <div className="relative z-10 bg-[#0c0c0b]/80 border border-white/5 rounded-md p-1.5 space-y-1 text-left my-1 shadow-inner">
          <p className="text-[9px] md:text-[9.5px] text-[#F3E5AB]/90 leading-tight line-clamp-3">
            <strong className="text-white mr-1">{card.special.split("→")[0]}</strong>
            {card.special.includes("→") ? "→ " + card.special.split("→").slice(1).join("→") : ""}
          </p>

          {size === "lg" && card.description && (
            <p className="text-[8.5px] italic text-[#F3E5AB]/60 line-clamp-2 border-t border-white/5 pt-0.5">
              "{card.description}"
            </p>
          )}
        </div>
      )}

      {/* FOOTER: STATS / COMBAT BADGES */}
      <div className="relative z-10 w-full pt-1 border-t border-white/10 flex items-center justify-between font-mono">
        {isChicken ? (
          <div className="flex items-center justify-between w-full">
            {/* CÔNG */}
            <div className="flex items-center gap-0.5 bg-orange-950/40 border border-orange-500/30 px-1.5 py-0.5 rounded text-[#FF9F0A] font-bold shadow-sm">
              <Sword className="w-2.5 h-2.5 md:w-3 md:h-3" />
              <span className="text-[9px] md:text-xs">{card.damage}</span>
            </div>

            {/* MÃ THẺ */}
            <span className="text-[8px] text-white/40 tracking-wider">
              {card.cardId}
            </span>

            {/* THỦ / MÁU */}
            <div className="flex items-center gap-0.5 bg-emerald-950/40 border border-emerald-500/30 px-1.5 py-0.5 rounded text-emerald-400 font-bold shadow-sm">
              <Heart className="w-2.5 h-2.5 md:w-3 md:h-3" />
              <span className="text-[9px] md:text-xs">{card.maxHp}</span>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between w-full text-[8px] md:text-[9px]">
            <span className="text-white/40">{card.cardId}</span>
            
            <div className="flex items-center gap-1">
              {card.damage > 0 && (
                <span className="text-[#FF9F0A] font-bold flex items-center gap-0.5 bg-orange-950/30 px-1 py-0.2 rounded border border-orange-500/20">
                  <Sword className="w-2.5 h-2.5" /> +{card.damage}
                </span>
              )}
              {card.maxHp > 0 && (
                <span className="text-emerald-400 font-bold flex items-center gap-0.5 bg-emerald-950/30 px-1 py-0.2 rounded border border-emerald-500/20">
                  <Heart className="w-2.5 h-2.5" /> +{card.maxHp}
                </span>
              )}
              <span
                className={`px-1.5 py-0.5 rounded font-extrabold uppercase tracking-wider text-[7.5px] ${
                  card.afterAction === "CONTINUE"
                    ? "bg-emerald-900/50 text-emerald-300 border border-emerald-500/30"
                    : "bg-red-900/50 text-red-300 border border-red-500/30"
                }`}
              >
                {card.afterAction === "CONTINUE" ? "FREE" : "END"}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
