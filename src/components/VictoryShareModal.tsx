"use client";

import React, { useState } from "react";
import { X, Share2, Download, Copy, Check, Sparkles, Trophy } from "lucide-react";
import { sound } from "@/lib/sound";
import { useLanguage } from "@/lib/i18n";

interface VictoryShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameTitle: string;
  winnerName: string;
  opponentName?: string;
  scoreOrDetail?: string;
  rankTierName?: string;
  eloChange?: number;
  eggsEarned?: number;
}

export default function VictoryShareModal({
  isOpen,
  onClose,
  gameTitle,
  winnerName,
  opponentName = "Opponent",
  scoreOrDetail = "Victory!",
  rankTierName = "Chicken Tier",
  eloChange = 25,
  eggsEarned = 50,
}: VictoryShareModalProps) {
  const { lang, t } = useLanguage();
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopyLink = () => {
    sound.playClick();
    navigator.clipboard.writeText(window.location.origin);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-[#1C1C18] border border-[#D4AF37]/30 rounded-2xl max-w-md w-full overflow-hidden shadow-2xl relative">
        {/* Close Button */}
        <button
          onClick={() => {
            sound.playClick();
            onClose();
          }}
          className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-black/40 text-gray-400 hover:text-white flex items-center justify-center transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Victory Card Render Area */}
        <div className="p-6 bg-gradient-to-b from-[#2A261A] via-[#1C1C18] to-[#141412] text-center relative overflow-hidden">
          {/* Neon Glow & Pattern */}
          <div className="absolute -top-24 -left-24 w-48 h-48 bg-[#D4AF37]/20 rounded-full blur-3xl pointer-events-none"></div>
          <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-[#FF9F0A]/20 rounded-full blur-3xl pointer-events-none"></div>

          {/* Card Content Header */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#D4AF37] text-xs font-bold uppercase tracking-wider mb-4">
            <Sparkles className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: '4s' }} />
            {lang === "vi" ? "Chiến Thắng Rực Rỡ" : "Glorious Victory"} • {gameTitle}
          </div>

          {/* Trophy & Winner Badge */}
          <div className="relative w-24 h-24 mx-auto mb-4 flex items-center justify-center">
            <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#D4AF37] to-[#FFD700] opacity-20 animate-pulse"></div>
            <div className="w-20 h-20 rounded-full bg-[#2C2A1E] border-2 border-[#D4AF37] flex items-center justify-center shadow-lg shadow-[#D4AF37]/20">
              <Trophy className="w-10 h-10 text-[#FFD700] animate-bounce" style={{ animationDuration: '2s' }} />
            </div>
          </div>

          <h2 className="text-2xl font-black text-white tracking-wide uppercase mb-1">
            {winnerName}
          </h2>
          <p className="text-xs text-[#FF9F0A] font-semibold mb-4">
            {lang === "vi" ? (
              <>Đã đánh bại <span className="text-white">{opponentName}</span> trong trận {gameTitle}!</>
            ) : (
              <>Defeated <span className="text-white">{opponentName}</span> in {gameTitle}!</>
            )}
          </p>

          {/* Score & Rewards Box */}
          <div className="bg-[#141412]/80 border border-[#D4AF37]/20 rounded-xl p-4 my-4 grid grid-cols-3 gap-2 text-center backdrop-blur-md">
            <div>
              <span className="text-[10px] text-gray-400 block uppercase">{lang === "vi" ? "Thành Tích" : "Achievement"}</span>
              <span className="text-sm font-bold text-[#F3E5AB]">{scoreOrDetail}</span>
            </div>
            <div className="border-x border-[#D4AF37]/10">
              <span className="text-[10px] text-gray-400 block uppercase">{lang === "vi" ? "Cộng ELO" : "ELO Gained"}</span>
              <span className="text-sm font-bold text-green-400">+{eloChange} ELO</span>
            </div>
            <div>
              <span className="text-[10px] text-gray-400 block uppercase">{lang === "vi" ? "Trứng Gà" : "Eggs"}</span>
              <span className="text-sm font-bold text-[#FFD700]">+{eggsEarned} 🥚</span>
            </div>
          </div>

          {/* Branding footer inside card */}
          <div className="flex items-center justify-between text-[11px] text-gray-400 pt-2 border-t border-white/5">
            <span className="font-bold text-[#D4AF37] tracking-wider">VUIGA.COM</span>
            <span>{lang === "vi" ? "Trứng đến Phượng Hoàng 🏆" : "Egg to Phoenix 🏆"}</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="p-4 bg-[#141412] border-t border-[#D4AF37]/15 flex flex-col gap-2">
          <button
            onClick={handleCopyLink}
            className="w-full py-2.5 px-4 rounded-xl bg-[#D4AF37] hover:bg-[#FFD700] text-black font-bold text-sm flex items-center justify-center gap-2 transition shadow-lg shadow-[#D4AF37]/20 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? (lang === "vi" ? "Đã sao chép link game!" : "Link copied!") : (lang === "vi" ? "Sao chép Link chia sẻ (FB/Zalo/TikTok)" : "Copy Share Link (FB/Zalo/TikTok)")}
          </button>
          
          <p className="text-[11px] text-center text-gray-400">
            {lang === "vi" ? "Khoe ngay chiến thắng lên mạng xã hội để rủ bạn bè vào thách đấu!" : "Share your victory on social media to challenge your friends!"}
          </p>
        </div>
      </div>
    </div>
  );
}
