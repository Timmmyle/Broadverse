"use client";

import React, { useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import LoginScreen from "@/components/LoginScreen";
import { BAI_GA_CARD_POOL } from "@/lib/baiGaEngine";
import { useLanguage } from "@/lib/i18n";
import { useRouter } from "next/navigation";
import { 
  ChevronLeft, 
  RefreshCw, 
  Sparkles 
} from "lucide-react";

export default function BaoTangPage() {
  const { profile, loading } = useAuth();
  const { lang } = useLanguage();
  const router = useRouter();

  // Thư viện bộ lọc & lá bài được chọn
  const [selectedDeckCardId, setSelectedDeckCardId] = useState<string | null>("G01");
  const [deckFilter, setDeckFilter] = useState<"ALL" | "CHICKEN" | "SPELL" | "WEAPON" | "EQUIPMENT" | "TRAP">("ALL");

  // 1. Tải phiên đăng nhập ban đầu
  if (loading) {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#0a0a0c] relative overflow-hidden select-none">
        {/* Neon grid background */}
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
              <span>Đang vào bảo tàng...</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Nếu chưa đăng nhập, hiển thị màn hình đăng nhập
  if (!profile) {
    return <LoginScreen />;
  }

  // Vẽ thẻ bài mini trong thư viện
  const renderLibraryCard = (id: string, def: any) => {
    const isSelected = selectedDeckCardId === id;
    
    // Xây dựng viền và hiệu ứng màu giống trong game
    let cardColor = "border-white/10 hover:border-white/30 text-white/80";
    let cardGlow = "";
    
    if (def.type === "CHICKEN") {
      if (def.space === "GRASSLAND") {
        cardColor = "border-emerald-500/40 hover:border-emerald-500 bg-emerald-950/10 text-emerald-200";
      } else if (def.space === "DUNGEON") {
        cardColor = "border-[#FF9F0A]/40 hover:border-[#FF9F0A] bg-[#FF9F0A]/5 text-white";
      } else if (def.space === "HEAVEN") {
        cardColor = "border-cyan-500/40 hover:border-cyan-500 bg-cyan-950/10 text-cyan-200";
      } else {
        cardColor = "border-orange-500/30 hover:border-orange-500/60 bg-orange-950/5 text-orange-200";
      }
    } else if (def.type === "SPELL") {
      cardColor = "border-purple-500/30 hover:border-purple-500/60 bg-purple-950/5 text-purple-200";
    } else if (def.type === "WEAPON") {
      cardColor = "border-red-500/30 hover:border-red-500/60 bg-red-950/5 text-red-200";
    } else if (def.type === "EQUIPMENT") {
      cardColor = "border-blue-500/30 hover:border-blue-500/60 bg-blue-950/5 text-blue-200";
    } else if (def.type === "TRAP") {
      cardColor = "border-yellow-600/30 hover:border-yellow-600/60 bg-yellow-950/5 text-yellow-200";
    }

    if (isSelected) {
      cardColor = "border-[#D4AF37] bg-[#232319]/80 text-white";
      cardGlow = "shadow-[0_0_12px_rgba(212,175,55,0.25)] scale-[1.03]";
    }

    const typeIcons: Record<string, string> = {
      CHICKEN: "🐔",
      SPELL: "✨",
      WEAPON: "🔪",
      EQUIPMENT: "🛡️",
      TRAP: "🪤",
    };

    return (
      <button
        key={id}
        onClick={() => setSelectedDeckCardId(id)}
        className={`w-full aspect-[3/4.2] rounded-xl border flex flex-col justify-between p-2 md:p-2.5 relative overflow-hidden transition-all duration-200 cursor-pointer select-none ${cardColor} ${cardGlow}`}
      >
        {/* Header */}
        <div className="flex justify-between items-center w-full">
          <span className="text-[9px] font-extrabold truncate flex-1 text-left pr-1 text-white">
            {def.name}
          </span>
          <span className="text-[10px]">{typeIcons[def.type]}</span>
        </div>

        {/* Center Artwork Box */}
        <div className="w-12 h-12 md:w-14 md:h-14 rounded-lg bg-[#0c0c0b] border border-white/5 flex items-center justify-center relative mx-auto my-auto transition-transform">
          <span className="text-xl md:text-2xl">{typeIcons[def.type]}</span>
          <div className="absolute -inset-0.5 border border-dashed border-white/10 rounded-lg"></div>
        </div>

        {/* Stats / Spacing label at bottom */}
        <div className="w-full border-t border-white/5 pt-1 flex justify-between items-center text-[8px] font-mono leading-none">
          {def.type === "CHICKEN" ? (
            <>
              <span className="text-[#FF9F0A] font-bold">⚔️{def.damage}</span>
              <span className="text-emerald-400 font-bold">❤️{def.maxHp}</span>
            </>
          ) : (
            <span className="text-white/45 truncate w-full text-center">
              {def.afterAction === "CONTINUE" ? "FREE" : "END"}
            </span>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[#141412] text-[#F3E5AB] p-4 md:p-8 font-sans selection:bg-[#ff9f0a] selection:text-black relative">
      {/* Background neon grid effect */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#1c1c18_1px,transparent_1px),linear-gradient(to_bottom,#1c1c18_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-5 pointer-events-none"></div>

      <div className="max-w-7xl mx-auto space-y-6 relative z-10">
        
        {/* Header Trang Thư Viện */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-[#D4AF37]/15 pb-4 gap-3">
          <div>
            <h1 className="text-xl md:text-2xl font-black uppercase tracking-wider text-white flex items-center gap-2">
              🐔 {lang === "vi" ? "Bảo Tàng Gà Chiến Cổ Đại" : "Ancient Chicken Cards Archive"}
              <Sparkles className="w-5 h-5 text-[#D4AF37] animate-pulse" />
            </h1>
            <p className="text-xs text-[#F3E5AB]/65 mt-0.5">
              {lang === "vi" 
                ? "Khám phá tất cả 42 thẻ bài, thuộc tính cốt lõi, công thức tăng giảm sát thương và thuộc tính lượt đi." 
                : "Explore all 42 cards, core attributes, damage variations, and turn actions."}
            </p>
          </div>
          <button
            onClick={() => {
              router.push("/");
            }}
            className="py-2 px-5 text-[11px] font-black uppercase bg-[#1C1C18] hover:bg-[#232319] text-[#D4AF37] border border-[#D4AF37]/30 rounded-lg transition hover:scale-105 active:scale-95 cursor-pointer flex items-center gap-1.5 shadow-lg shadow-black/40"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{lang === "vi" ? "Quay lại Sảnh Đấu" : "Back to Lobby"}</span>
          </button>
        </div>

        {/* Bố cục 2 cột: Danh sách bên trái, Chi tiết bên phải */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
          
          {/* CỘT TRÁI: DANH SÁCH BỘ BÀI (CHIẾM 3/5 CHIỀU RỘNG) */}
          <div className="lg:col-span-3 space-y-4">
            {/* Bộ lọc giống Cửa hàng */}
            <div className="flex justify-between items-center border-b border-white/5 pb-2">
              <span className="text-[11px] text-[#F3E5AB]/60 font-semibold uppercase tracking-wider">
                {lang === "vi" ? "Bộ sưu tập thẻ bài" : "Cards Collection"}
              </span>
              <div className="flex gap-1 flex-wrap font-mono">
                {[
                  { id: "ALL", label: lang === "vi" ? "Tất cả" : "All" },
                  { id: "CHICKEN", label: "🐔 Gà" },
                  { id: "SPELL", label: "✨ Phép" },
                  { id: "WEAPON", label: "🔪 Vũ khí" },
                  { id: "EQUIPMENT", label: "🛡️ Giáp" },
                  { id: "TRAP", label: "🪤 Bẫy" },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => {
                      setDeckFilter(cat.id as any);
                      setSelectedDeckCardId(null);
                    }}
                    className={`text-[8.5px] uppercase px-2.5 py-1 rounded transition cursor-pointer ${
                      deckFilter === cat.id 
                        ? "bg-[#D4AF37] text-[#141412] font-bold" 
                        : "bg-[#1C1C18] text-[#F3E5AB]/60 hover:text-white"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Miniature Card List grouped by categories */}
            <div className="max-h-[620px] overflow-y-auto p-2 pr-3 scrollbar-thin space-y-5">
              {(() => {
                const allCards = Object.entries(BAI_GA_CARD_POOL);
                const sections = [
                  {
                    id: "GRASSLAND",
                    title: lang === "vi" ? "🌳 Gà Đồng Bằng" : "🌳 Grassland Chicken",
                    cards: allCards.filter(([id, def]) => def.type === "CHICKEN" && def.space === "GRASSLAND"),
                  },
                  {
                    id: "DUNGEON",
                    title: lang === "vi" ? "🕳️ Gà Hầm Ngục" : "🕳️ Dungeon Chicken",
                    cards: allCards.filter(([id, def]) => def.type === "CHICKEN" && def.space === "DUNGEON"),
                  },
                  {
                    id: "HEAVEN",
                    title: lang === "vi" ? "☁️ Gà Thiên Đường" : "☁️ Heaven Chicken",
                    cards: allCards.filter(([id, def]) => def.type === "CHICKEN" && def.space === "HEAVEN"),
                  },
                  {
                    id: "WANDERING",
                    title: lang === "vi" ? "🧗 Gà Lang Thang" : "🧗 Wandering Chicken",
                    cards: allCards.filter(([id, def]) => def.type === "CHICKEN" && id === "G04"),
                  },
                  {
                    id: "SPELL",
                    title: lang === "vi" ? "✨ Bài Phép (Phép)" : "✨ Spell Cards",
                    cards: allCards.filter(([id, def]) => def.type === "SPELL"),
                  },
                  {
                    id: "WEAPON",
                    title: lang === "vi" ? "🔪 Vũ Khí Tấn Công (Tấn Công)" : "🔪 Attack Weapons",
                    cards: allCards.filter(([id, def]) => def.type === "WEAPON"),
                  },
                  {
                    id: "EQUIPMENT",
                    title: lang === "vi" ? "🛡️ Trang Bị Giáp (Giáp)" : "🛡️ Defense Armor",
                    cards: allCards.filter(([id, def]) => def.type === "EQUIPMENT"),
                  },
                  {
                    id: "TRAP",
                    title: lang === "vi" ? "🪤 Bẫy Đặc Biệt (Đặc Biệt)" : "🪤 Special Traps",
                    cards: allCards.filter(([_, def]) => def.type === "TRAP"),
                  },
                ];

                return sections.map((section) => {
                  const filteredCards = section.cards.filter(([_, def]) => {
                    if (deckFilter === "ALL") return true;
                    if (deckFilter === "EQUIPMENT") return def.type === "EQUIPMENT";
                    return def.type === deckFilter;
                  });

                  if (filteredCards.length === 0) return null;

                  return (
                    <div key={section.id} className="space-y-2">
                      <div className="flex items-center gap-2 border-b border-white/5 pb-1">
                        <span className="text-[10px] font-extrabold uppercase text-[#D4AF37] tracking-wider">
                          {section.title}
                        </span>
                        <span className="text-[9px] text-gray-500 font-mono font-semibold">
                          ({filteredCards.length})
                        </span>
                      </div>
                      <div className="grid grid-cols-[repeat(auto-fill,minmax(105px,1fr))] gap-3">
                        {filteredCards.map(([cardId, cardDef]) => renderLibraryCard(cardId, cardDef))}
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>

          {/* CỘT PHẢI: CHI TIẾT TÍNH NĂNG & QUY TẮC (CHIẾM 2/5 CHIỀU RỘNG) */}
          <div className="lg:col-span-2">
            <div className="bg-[#1C1C18] border border-[#D4AF37]/25 p-5 rounded-xl flex flex-col space-y-4 shadow-lg hover:border-[#D4AF37]/45 transition min-h-[520px]">
              {selectedDeckCardId ? (() => {
                const def = BAI_GA_CARD_POOL[selectedDeckCardId];
                const typeLabels: Record<string, string> = {
                  CHICKEN: lang === "vi" ? "GÀ CHIẾN BÌNH" : "CHICKEN WARRIOR",
                  SPELL: lang === "vi" ? "PHÉP THUẬT" : "SPELL MAGIC",
                  WEAPON: lang === "vi" ? "VŨ KHÍ GẮN KÈM" : "WEAPON ATTACHMENT",
                  EQUIPMENT: lang === "vi" ? "TRANG BỊ BẢO HỘ" : "ARMOR EQUIPMENT",
                  TRAP: lang === "vi" ? "BẪY ÚP SÂN" : "FIELD TRAP",
                };
                
                // Emoji tương ứng
                const typeIcons: Record<string, string> = {
                  CHICKEN: "🐔",
                  SPELL: "✨",
                  WEAPON: "🔪",
                  EQUIPMENT: "🛡️",
                  TRAP: "🪤",
                };

                let previewBorder = "border-2 border-[#D4AF37]/40 bg-[#141412]";
                if (def.type === "CHICKEN") {
                  if (def.space === "GRASSLAND") previewBorder = "border-2 border-emerald-500/50 bg-emerald-950/20 text-emerald-100";
                  else if (def.space === "DUNGEON") previewBorder = "border-2 border-[#FF9F0A]/50 bg-orange-950/20 text-white";
                  else if (def.space === "HEAVEN") previewBorder = "border-2 border-cyan-500/50 bg-cyan-950/20 text-cyan-100";
                } else if (def.type === "SPELL") {
                  previewBorder = "border-2 border-purple-500/40 bg-purple-950/20 text-purple-100";
                } else if (def.type === "WEAPON") {
                  previewBorder = "border-2 border-red-500/40 bg-red-950/20 text-red-100";
                } else if (def.type === "EQUIPMENT") {
                  previewBorder = "border-2 border-blue-500/40 bg-blue-950/20 text-blue-100";
                } else if (def.type === "TRAP") {
                  previewBorder = "border-2 border-yellow-500/40 bg-yellow-950/20 text-yellow-100";
                }

                return (
                  <div className="space-y-4 text-left">
                    {/* Preview Card Lớn */}
                    <div className="flex gap-4 items-center">
                      {/* Thẻ bài giả lập */}
                      <div className={`w-[110px] h-[155px] shrink-0 rounded-xl flex flex-col justify-between p-2.5 relative shadow-xl ${previewBorder}`}>
                        <div className="flex justify-between items-center w-full text-[9px] font-extrabold text-white">
                          <span className="truncate max-w-[70px]">{def.name}</span>
                          <span>{typeIcons[def.type]}</span>
                        </div>
                        
                        <div className="w-14 h-14 rounded-lg bg-[#0c0c0b] border border-white/10 flex items-center justify-center relative mx-auto my-auto">
                          <span className="text-3xl">{typeIcons[def.type]}</span>
                          <div className="absolute -inset-0.5 border border-dashed border-[#D4AF37]/20 rounded-lg"></div>
                        </div>

                        <div className="w-full border-t border-white/10 pt-1 flex justify-between items-center text-[9px] font-mono">
                          {def.type === "CHICKEN" ? (
                            <>
                              <span className="text-[#FF9F0A] font-bold">⚔️{def.damage}</span>
                              <span className="text-emerald-400 font-bold">❤️{def.maxHp}</span>
                            </>
                          ) : (
                            <span className="text-white/40 text-center w-full">
                              {def.afterAction === "CONTINUE" ? "CONTINUE" : "END TURN"}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Thông tin tiêu đề */}
                      <div className="space-y-1.5 flex-1">
                        <span className="text-[9px] bg-[#D4AF37]/15 text-[#D4AF37] px-2 py-0.5 rounded font-bold font-mono tracking-wider">
                          {typeLabels[def.type]}
                        </span>
                        <h3 className="text-md font-black text-white uppercase tracking-wider mt-1">{def.name}</h3>
                        <span className="text-[10px] text-gray-500 font-mono block">ID: {selectedDeckCardId}</span>
                        
                        {def.type === "CHICKEN" && (
                          <div className="grid grid-cols-2 gap-2 text-[10px] font-mono pt-1">
                            <div className="bg-[#141412] p-1 rounded border border-white/5">
                              <span className="text-white/40 block">Công gốc</span>
                              <strong className="text-[#FF9F0A] text-xs">⚔️ {def.damage}</strong>
                            </div>
                            <div className="bg-[#141412] p-1 rounded border border-white/5">
                              <span className="text-white/40 block">Máu gốc</span>
                              <strong className="text-emerald-400 text-xs">❤️ {def.maxHp}</strong>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Chi tiết hiệu ứng */}
                    <div className="space-y-3.5 pt-2 text-[11px] md:text-xs">
                      <div>
                        <span className="text-white/40 block text-[9px] uppercase tracking-wider font-semibold mb-0.5">Mô tả:</span>
                        <p className="text-[#F3E5AB]/85 italic leading-relaxed bg-[#141412]/40 p-2 rounded border border-white/5">{def.description}</p>
                      </div>

                      <div>
                        <span className="text-cyan-400 block text-[9px] uppercase tracking-wider font-bold mb-0.5">Tác dụng & Hiệu ứng cốt lõi:</span>
                        <p className="text-cyan-300 font-semibold bg-cyan-950/20 p-2.5 rounded border border-cyan-800/15 leading-relaxed shadow-inner">{def.effectText}</p>
                      </div>

                      <div>
                        <span className="text-white/45 block text-[9px] uppercase tracking-wider font-semibold mb-0.5">Điều kiện kích hoạt:</span>
                        <p className="text-white/80 leading-relaxed">{def.condition}</p>
                      </div>

                      {def.type === "CHICKEN" && (
                        <div className="border-t border-white/5 pt-3 space-y-1">
                          <span className="text-[#FF9F0A] block text-[9px] uppercase tracking-wider font-bold">Quy tắc & Quy tắc Không Gian:</span>
                          <p className="text-white/80 bg-[#141412]/60 p-2 rounded border border-white/5 leading-relaxed font-sans font-medium">{def.spaceBehavior === "SPACE_EXCLUSIVE" ? `🕳️ Độc quyền: Chỉ được triệu hồi tại Không Gian [${def.space === "GRASSLAND" ? "Đồng Cỏ" : def.space === "DUNGEON" ? "Hầm Ngục" : "Thiên Đường"}].` : def.spaceBehavior === "SPACE_DEPENDENT" ? `🌳 Phụ thuộc Không Gian: Nhận thêm sát thương/tính năng đặc biệt khi chiến đấu tại [${def.space === "GRASSLAND" ? "Đồng Cỏ" : def.space === "DUNGEON" ? "Hầm Ngục" : "Thiên Đường"}].` : "🌱 Thích nghi: Hoạt động bình thường ở mọi Không Gian."}</p>
                        </div>
                      )}

                      <div className="pt-2 border-t border-white/5 flex justify-between text-[9px] text-gray-500 font-mono">
                        <span>Hành động lượt: {def.afterAction === "CONTINUE" ? "🟢 Tiếp tục lượt" : "🔴 Kết thúc lượt"}</span>
                        <span>Deck size: 1x</span>
                      </div>
                    </div>
                  </div>
                );
              })() : (
                <div className="text-center text-[#F3E5AB]/40 py-20 text-[12px] space-y-2 flex flex-col items-center justify-center h-full">
                  <span className="text-3xl">🐔</span>
                  <p className="font-bold">BẢO TÀNG GÀ CHIẾN</p>
                  <p className="text-[10px] text-gray-500 max-w-xs leading-normal">Vui lòng chọn một lá bài ở danh sách bên trái để mở rộng hồ sơ chi tiết và thông số Không Gian chiến đấu.</p>
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
