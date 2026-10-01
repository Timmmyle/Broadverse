"use client";

import React, { useState, useMemo } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import LoginScreen from "@/components/LoginScreen";
import { BAI_GA_CARD_POOL, CardType, SpaceType } from "@/lib/baiGaEngine";
import BaiGaCard, { TYPE_INFO, SPACE_INFO } from "@/components/BaiGaCard";
import { useLanguage } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { 
  ChevronLeft, 
  RefreshCw, 
  Sparkles, 
  Search, 
  EyeOff, 
  ShieldCheck, 
  Sword, 
  Heart,
  Layers,
  Filter
} from "lucide-react";

// Thẻ bài bị ẩn theo yêu cầu:
// G16 - Gà Hộ Mệnh (Thiên Đường / Adaptive): "1 lần mỗi trận → chặn hoàn toàn 1 đòn (loại bỏ mọi sát thương trong 1 vòng)"
const HIDDEN_CARD_IDS = new Set(["G16"]);

export default function BaoTangPage() {
  const { profile, loading } = useAuth();
  const { lang } = useLanguage();
  const router = useRouter();

  // Search & Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<"ALL" | CardType>("ALL");
  const [selectedSpaceFilter, setSelectedSpaceFilter] = useState<"ALL" | SpaceType>("ALL");
  const [selectedDeckCardId, setSelectedDeckCardId] = useState<string | null>("G01");

  // Lọc danh sách bài: TUYỆT ĐỐI LOẠI BỎ THẺ G16 (GÀ HỘ MỆNH)
  const visibleCards = useMemo(() => {
    return Object.entries(BAI_GA_CARD_POOL).filter(([id, def]) => {
      // Ẩn lá bài có khả năng loại bỏ mọi sát thương trong 1 vòng/đòn
      if (HIDDEN_CARD_IDS.has(id)) return false;

      // Lọc theo loại thẻ
      if (selectedTypeFilter !== "ALL" && def.type !== selectedTypeFilter) {
        return false;
      }

      // Lọc theo không gian
      if (selectedSpaceFilter !== "ALL" && def.space !== selectedSpaceFilter && def.space !== "ALL") {
        return false;
      }

      // Tìm kiếm từ khóa (tên hoặc mô tả hiệu ứng)
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim();
        const matchName = def.name.toLowerCase().includes(query);
        const matchId = def.cardId.toLowerCase().includes(query);
        const matchEffect = def.effectText.toLowerCase().includes(query) || def.special.toLowerCase().includes(query);
        if (!matchName && !matchId && !matchEffect) return false;
      }

      return true;
    });
  }, [selectedTypeFilter, selectedSpaceFilter, searchQuery]);

  // Nhóm các thẻ theo danh mục hiển thị
  const groupedSections = useMemo(() => {
    const list = visibleCards;
    return [
      {
        id: "GRASSLAND",
        title: lang === "vi" ? "🌳 Gà Đồng Cỏ (Grassland)" : "🌳 Grassland Chickens",
        cards: list.filter(([_, def]) => def.type === "CHICKEN" && def.space === "GRASSLAND"),
      },
      {
        id: "DUNGEON",
        title: lang === "vi" ? "🕳️ Gà Hầm Ngục (Dungeon)" : "🕳️ Dungeon Chickens",
        cards: list.filter(([_, def]) => def.type === "CHICKEN" && def.space === "DUNGEON"),
      },
      {
        id: "HEAVEN",
        title: lang === "vi" ? "☁️ Gà Thiên Đường (Heaven)" : "☁️ Heaven Chickens",
        cards: list.filter(([_, def]) => def.type === "CHICKEN" && def.space === "HEAVEN"),
      },
      {
        id: "ALL_CHICKEN",
        title: lang === "vi" ? "🧭 Gà Lang Thang (Đa Không Gian)" : "🧭 Wandering Chickens",
        cards: list.filter(([_, def]) => def.type === "CHICKEN" && def.space === "ALL"),
      },
      {
        id: "SPELL",
        title: lang === "vi" ? "✨ Bài Phép Thuật (Spell Magic)" : "✨ Spell Cards",
        cards: list.filter(([_, def]) => def.type === "SPELL"),
      },
      {
        id: "WEAPON",
        title: lang === "vi" ? "🔪 Vũ Khí Tấn Công (Weapons)" : "🔪 Weapons",
        cards: list.filter(([_, def]) => def.type === "WEAPON"),
      },
      {
        id: "EQUIPMENT",
        title: lang === "vi" ? "🛡️ Trang Bị Phòng Ngự (Equipment)" : "🛡️ Equipment",
        cards: list.filter(([_, def]) => def.type === "EQUIPMENT"),
      },
      {
        id: "TRAP",
        title: lang === "vi" ? "🪤 Bẫy Chiến Thuật (Traps)" : "🪤 Strategy Traps",
        cards: list.filter(([_, def]) => def.type === "TRAP"),
      },
    ].filter((s) => s.cards.length > 0);
  }, [visibleCards, lang]);

  // Đảm bảo thẻ đang chọn hợp lệ và không nằm trong danh sách ẩn
  const currentCard = useMemo(() => {
    if (!selectedDeckCardId || HIDDEN_CARD_IDS.has(selectedDeckCardId)) {
      return visibleCards[0] ? BAI_GA_CARD_POOL[visibleCards[0][0]] : null;
    }
    return BAI_GA_CARD_POOL[selectedDeckCardId] || null;
  }, [selectedDeckCardId, visibleCards]);

  if (loading) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#0a0a0c] relative overflow-hidden select-none">
        <div className="relative z-10 flex flex-col items-center space-y-4">
          <div className="relative w-16 h-16 overflow-hidden bg-[#1C1C18] rounded-2xl flex items-center justify-center shadow-lg border border-[#D4AF37]/30 animate-pulse p-3">
            <span className="text-3xl">🐔</span>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#FF9F0A] uppercase font-mono tracking-widest">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>Đang tải bộ sưu tập thẻ bài...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return <LoginScreen />;
  }

  return (
    <div className="min-h-screen bg-[#141412] text-[#F3E5AB] p-4 md:p-8 font-sans selection:bg-[#ff9f0a] selection:text-black relative">
      {/* Background neon grid effect */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1c1c18_1px,transparent_1px),linear-gradient(to_bottom,#1c1c18_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-5 pointer-events-none" />

      <div className="max-w-7xl mx-auto space-y-6 relative z-10">
        
        {/* HEADER TRANG BẢO TÀNG THẺ BÀI */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center border-b border-[#D4AF37]/20 pb-5 gap-4">
          <div>
            <div className="flex items-center gap-3">
              <span className="text-3xl">🎴</span>
              <div>
                <h1 className="text-xl md:text-2xl font-black uppercase tracking-wider text-white flex items-center gap-2">
                  {lang === "vi" ? "Bộ Sưu Tập Thẻ Bài Gà Chiến" : "Gà Chiến Cards Collection"}
                  <Sparkles className="w-5 h-5 text-[#D4AF37] animate-pulse" />
                </h1>
                <p className="text-xs text-[#F3E5AB]/70 mt-0.5">
                  {lang === "vi"
                    ? "Chiêm ngưỡng toàn bộ các loại thẻ Gà Chiến, Phép Thuật, Vũ Khí, Trang Bị và Bẫy với giao diện TCG chuẩn mực."
                    : "Inspect all Chicken, Spell, Weapon, Equipment, and Trap cards in authentic TCG style."}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 self-stretch md:self-auto">
            {/* Tag thông báo đã ẩn lá bài chặn sát thương */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-950/30 border border-red-500/30 text-red-300 text-[10px] font-mono shadow-sm">
              <EyeOff className="w-3.5 h-3.5 text-red-400" />
              <span>Đã ẩn thẻ Gà Hộ Mệnh (Kháng toàn sát thương)</span>
            </div>

            <button
              onClick={() => router.push("/")}
              className="py-2 px-4 text-xs font-bold uppercase bg-[#1C1C18] hover:bg-[#232319] text-[#D4AF37] border border-[#D4AF37]/30 rounded-lg transition hover:scale-105 active:scale-95 cursor-pointer flex items-center gap-1.5 shadow-lg"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{lang === "vi" ? "Sảnh Đấu" : "Lobby"}</span>
            </button>
          </div>
        </div>

        {/* THANH ĐIỀU HƯỚNG TÌM KIẾM & BỘ LỌC */}
        <div className="bg-[#1C1C18] border border-[#D4AF37]/20 p-3.5 rounded-xl space-y-3 shadow-lg">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={lang === "vi" ? "Tìm theo tên bài, mã bài hoặc hiệu ứng..." : "Search by name, ID or effect..."}
                className="w-full bg-[#141412] border border-white/10 rounded-lg pl-9 pr-3 py-1.5 text-xs text-white placeholder-white/35 focus:outline-none focus:border-[#D4AF37]/60 font-sans"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white text-xs"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Thống kê số lượng thẻ hiển thị */}
            <div className="flex items-center gap-2 text-xs font-mono text-[#F3E5AB]/70 self-end sm:self-auto">
              <Layers className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Hiển thị: <strong className="text-white">{visibleCards.length}</strong> / 41 thẻ bài</span>
            </div>
          </div>

          {/* Bộ lọc Loại bài & Không gian */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5 text-xs">
            {/* Bộ lọc Loại Thẻ */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] text-white/40 uppercase font-semibold mr-1 flex items-center gap-1">
                <Filter className="w-3 h-3" /> Loại:
              </span>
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
                  onClick={() => setSelectedTypeFilter(tab.id as any)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition cursor-pointer flex items-center gap-1 ${
                    selectedTypeFilter === tab.id
                      ? "bg-[#D4AF37] text-black shadow-md"
                      : "bg-[#141412] text-[#F3E5AB]/70 hover:text-white border border-white/5"
                  }`}
                >
                  <span>{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {/* Bộ lọc Không Gian */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[10px] text-white/40 uppercase font-semibold mr-1">
                Không gian:
              </span>
              {[
                { id: "ALL", label: "Tất cả" },
                { id: "GRASSLAND", label: "🌳 Đồng Cỏ" },
                { id: "DUNGEON", label: "🕳️ Hầm Ngục" },
                { id: "HEAVEN", label: "☁️ Thiên Đường" },
              ].map((sp) => (
                <button
                  key={sp.id}
                  onClick={() => setSelectedSpaceFilter(sp.id as any)}
                  className={`px-2 py-0.5 rounded text-[10px] font-mono transition cursor-pointer ${
                    selectedSpaceFilter === sp.id
                      ? "bg-amber-600/30 text-amber-300 border border-amber-500/40"
                      : "text-white/40 hover:text-white/80"
                  }`}
                >
                  {sp.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* KHÔNG GIAN BỐ TRÍ: CỘT BỘ SƯU TẬP (TRÁI) & BẢNG THÔNG TIN CHI TIẾT (PHẢI) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          {/* CỘT DANH SÁCH BỘ BÀI (CHIẾM 7/12 CỘT) */}
          <div className="lg:col-span-7 space-y-6 max-h-[780px] overflow-y-auto pr-2 scrollbar-thin">
            {groupedSections.length === 0 ? (
              <div className="p-12 text-center text-white/40 bg-[#1C1C18] rounded-xl border border-white/5">
                <p className="text-sm font-semibold">Không tìm thấy lá bài phù hợp với bộ lọc hiện tại.</p>
                <button
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedTypeFilter("ALL");
                    setSelectedSpaceFilter("ALL");
                  }}
                  className="mt-3 text-xs text-[#D4AF37] hover:underline cursor-pointer"
                >
                  Đặt lại toàn bộ bộ lọc
                </button>
              </div>
            ) : (
              groupedSections.map((sec) => (
                <div key={sec.id} className="space-y-3">
                  <div className="flex items-center justify-between border-b border-white/10 pb-1.5">
                    <h3 className="text-xs font-black uppercase tracking-wider text-[#D4AF37] flex items-center gap-1.5">
                      {sec.title}
                    </h3>
                    <span className="text-[10px] font-mono text-white/40 bg-[#1C1C18] px-2 py-0.5 rounded border border-white/5">
                      {sec.cards.length} thẻ
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-3 gap-3">
                    {sec.cards.map(([cardId, cardDef]) => (
                      <BaiGaCard
                        key={cardId}
                        card={cardDef}
                        size="md"
                        isSelected={selectedDeckCardId === cardId}
                        onClick={() => setSelectedDeckCardId(cardId)}
                        className="w-full h-auto aspect-[3/4.4]"
                      />
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          {/* CỘT THÔNG TIN CHI TIẾT THẺ BÀI ĐANG CHỌN (CHIẾM 5/12 CỘT) */}
          <div className="lg:col-span-5 sticky top-6">
            <div className="bg-[#1C1C18] border border-[#D4AF37]/35 rounded-2xl p-5 space-y-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-[#D4AF37]/15 pb-2">
                <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#D4AF37] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> CHI TIẾT THẺ BÀI SƯU TẬP
                </span>
                <span className="text-[9px] font-mono text-white/50 bg-[#141412] px-2 py-0.5 rounded border border-white/10">
                  TCG EDITION
                </span>
              </div>

              {currentCard ? (
                <div className="space-y-4">
                  {/* Trưng bày Card Lớn Đẳng Cấp TCG */}
                  <div className="flex flex-col sm:flex-row items-center gap-5 bg-[#141412] p-4 rounded-xl border border-white/5">
                    <BaiGaCard
                      card={currentCard}
                      size="lg"
                      isSelected={false}
                      className="shrink-0 shadow-2xl"
                    />

                    <div className="space-y-2.5 text-left flex-1 min-w-0">
                      <div>
                        <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-[#D4AF37]/15 text-[#D4AF37] font-bold border border-[#D4AF37]/30">
                          {currentCard.cardId} • {currentCard.type}
                        </span>
                        <h2 className="text-base font-black text-white uppercase tracking-wider mt-1.5 truncate">
                          {currentCard.name}
                        </h2>
                      </div>

                      {/* Thuộc tính cơ bản */}
                      {currentCard.type === "CHICKEN" ? (
                        <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                          <div className="bg-[#1C1C18] p-2 rounded-lg border border-orange-500/20">
                            <span className="text-white/40 block text-[9px]">Sát thương</span>
                            <strong className="text-[#FF9F0A] text-sm flex items-center gap-1">
                              <Sword className="w-3.5 h-3.5" /> {currentCard.damage}
                            </strong>
                          </div>
                          <div className="bg-[#1C1C18] p-2 rounded-lg border border-emerald-500/20">
                            <span className="text-white/40 block text-[9px]">Máu tối đa</span>
                            <strong className="text-emerald-400 text-sm flex items-center gap-1">
                              <Heart className="w-3.5 h-3.5" /> {currentCard.maxHp}
                            </strong>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-[#1C1C18] p-2 rounded-lg border border-white/10 text-xs font-mono">
                          <span className="text-white/40 block text-[9px]">Hành vi lượt</span>
                          <span className="text-emerald-400 font-bold">
                            {currentCard.afterAction === "CONTINUE" ? "🟢 Có thể tiếp tục lượt đi" : "🔴 Kết thúc lượt sau khi dùng"}
                          </span>
                        </div>
                      )}

                      {/* Nhãn Không gian */}
                      <div className="text-[10px] font-mono text-white/70">
                        <span className="text-white/40">Không gian: </span>
                        <span className="text-[#D4AF37] font-bold">
                          {currentCard.space === "GRASSLAND"
                            ? "Đồng Cỏ (Grassland)"
                            : currentCard.space === "DUNGEON"
                            ? "Hầm Ngục (Dungeon)"
                            : currentCard.space === "HEAVEN"
                            ? "Thiên Đường (Heaven)"
                            : "Tất Cả Không Gian (Thích Nghi)"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Chi tiết nội dung năng lực */}
                  <div className="space-y-3 text-xs">
                    <div>
                      <span className="text-cyan-400 font-bold uppercase text-[9px] tracking-wider block mb-1">
                        ⚡ Hiệu ứng năng lực:
                      </span>
                      <p className="text-cyan-200 bg-cyan-950/25 p-3 rounded-lg border border-cyan-500/20 leading-relaxed font-sans shadow-inner">
                        {currentCard.effectText || currentCard.special}
                      </p>
                    </div>

                    <div>
                      <span className="text-white/40 font-semibold uppercase text-[9px] tracking-wider block mb-1">
                        📜 Cốt truyện & Mô tả:
                      </span>
                      <p className="text-[#F3E5AB]/80 italic bg-[#141412] p-2.5 rounded-lg border border-white/5 leading-relaxed text-[11px]">
                        "{currentCard.description}"
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[10px] text-white/70 pt-1">
                      <div className="bg-[#141412] p-2 rounded border border-white/5">
                        <span className="text-white/40 block uppercase text-[8px] font-mono">Điều kiện:</span>
                        <span>{currentCard.condition}</span>
                      </div>
                      <div className="bg-[#141412] p-2 rounded border border-white/5">
                        <span className="text-white/40 block uppercase text-[8px] font-mono">Cách sử dụng:</span>
                        <span>{currentCard.usageText}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-20 text-center text-white/30 text-xs">
                  Chọn một thẻ từ bộ sưu tập để xem hồ sơ chi tiết.
                </div>
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
