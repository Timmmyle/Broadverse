"use client";

import React, { useState, useEffect } from "react";
import { Users, Sparkles, TrendingUp, TrendingDown, Globe } from "lucide-react";
import { useLanguage } from "@/lib/i18n";

const ACTIVITIES_VI = [
  "🔥 CaoThủGà vừa thắng 5 trận liên tiếp trong Caro!",
  "🥚 TrùmBầuCua vừa nổ hũ nhận 500 Trứng Gà!",
  "🏆 PhượngHoàng99 đã đạt Hạng Kim Cương Bầu Cua!",
  "🎉 GàCon007 vừa mở khóa Khung Avatar Đêm Hoàng Kim!",
  "⚔️ Trận hỏa lực nảy lửa vừa kết thúc trong Battleship!",
  "🌾 SỏiThủ_AnNam vừa thu hoạch 10 Quan trong Ô Ăn Quan!",
  "💥 LãoNông_88 vừa lật kèo ngoạn mục trong Gomoku!",
  "🎯 TânThủ_Việt vừa thắng trận Rank đầu tiên!"
];

const ACTIVITIES_EN = [
  "🔥 ChickenMaster won 5 ranked Gomoku matches in a row!",
  "🥚 BauCuaKing hit the jackpot & won 500 Eggs!",
  "🏆 Phoenix99 achieved Diamond Rank in Bau Cua!",
  "🎉 Chick007 unlocked Golden Night Avatar Frame!",
  "⚔️ Intense naval battle just concluded in Battleship!",
  "🌾 MancalaPro harvested 10 Mandarin pits in O An Quan!",
  "💥 OldFarmer88 pulled off an epic comeback in Gomoku!",
  "🎯 NewbieViet won their first Ranked Match!"
];

interface OnlineActivityBarProps {
  onOnlineCountChange?: (count: number) => void;
}

export default function OnlineActivityBar({ onOnlineCountChange }: OnlineActivityBarProps) {
  const { lang, toggleLang, t } = useLanguage();
  const [onlineCount, setOnlineCount] = useState(1340);
  const [lastDelta, setLastDelta] = useState<number | null>(null);
  const [activityIndex, setActivityIndex] = useState(0);

  const activities = lang === "en" ? ACTIVITIES_EN : ACTIVITIES_VI;

  useEffect(() => {
    let phase = Math.random() * Math.PI * 2;
    const interval = setInterval(() => {
      phase += 0.15;
      const waveShift = Math.floor(Math.sin(phase) * 35);
      const randomNoise = Math.floor((Math.random() - 0.48) * 40);
      const delta = waveShift + randomNoise;

      setOnlineCount(prev => {
        const next = Math.max(750, Math.min(2650, prev + delta));
        const diff = next - prev;
        setLastDelta(diff);

        if (onOnlineCountChange) {
          const countToReport = next;
          setTimeout(() => {
            onOnlineCountChange(countToReport);
          }, 0);
        }
        return next;
      });

      // Reset delta badge after 2.5s
      setTimeout(() => setLastDelta(null), 2500);
    }, 4000);

    // Initial callback trigger safely asynchronous
    if (onOnlineCountChange) {
      setTimeout(() => {
        onOnlineCountChange(1340);
      }, 0);
    }

    // Ticker rotation
    const tickerInterval = setInterval(() => {
      setActivityIndex(prev => (prev + 1) % activities.length);
    }, 4500);

    return () => {
      clearInterval(interval);
      clearInterval(tickerInterval);
    };
  }, [onOnlineCountChange, activities.length]);

  return (
    <div className="w-full bg-[#1C1C18]/95 border-b border-[#D4AF37]/20 py-2 px-4 md:px-8 flex items-center justify-between gap-4 text-xs backdrop-blur-md sticky top-0 z-50 shadow-lg">
      {/* Realtime Online Fluctuation Indicator */}
      <div className="flex items-center gap-2 shrink-0">
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
        </span>
        <div className="flex items-center gap-1.5 font-bold text-gray-200">
          <Users className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span className="text-[#FF9F0A] transition-all duration-500">{onlineCount.toLocaleString()}</span> {t("online_players")}
          
          {/* Dynamic delta pill */}
          {lastDelta !== null && lastDelta !== 0 && (
            <span
              className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full flex items-center gap-0.5 animate-fadeIn ${
                lastDelta > 0
                  ? "bg-emerald-950/80 border border-emerald-500/40 text-emerald-400"
                  : "bg-rose-950/80 border border-rose-500/40 text-rose-400"
              }`}
            >
              {lastDelta > 0 ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
              {lastDelta > 0 ? `+${lastDelta}` : lastDelta}
            </span>
          )}
        </div>
      </div>

      {/* Activity Ticker (Center) */}
      <div className="hidden sm:flex items-center gap-2 max-w-lg truncate bg-[#141412]/80 px-3.5 py-1 rounded-full border border-[#D4AF37]/15 text-gray-300 transition-all shadow-inner">
        <Sparkles className="w-3.5 h-3.5 text-[#FFD700] animate-spin" style={{ animationDuration: '6s' }} />
        <span className="truncate font-medium text-[11px] text-[#F3E5AB] animate-fadeIn">
          {activities[activityIndex % activities.length]}
        </span>
      </div>


    </div>
  );
}
