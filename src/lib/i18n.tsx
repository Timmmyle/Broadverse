"use client";

import React, { createContext, useContext, useState, useEffect } from "react";

export type Language = "vi" | "en";

interface LanguageContextType {
  lang: Language;
  setLang: (lang: Language) => void;
  toggleLang: () => void;
  t: (key: string) => string;
}

const translations: Record<Language, Record<string, string>> = {
  vi: {
    // Header & Common
    "online_players": "Gà online",
    "level": "Cấp độ",
    "eggs": "Trứng Gà",
    "upgrade": "Nâng Cấp",
    "logout": "Đăng xuất",
    "slogan": "Board Game Online Vui Nhì Việt Nam",
    "expires": "Hạn dùng",
    "permanent": "Vĩnh viễn",

    // Tabs
    "tab_play": "Đấu trường",
    "tab_shop": "Cửa hàng",
    "tab_bp": "Battle Pass",
    "tab_social": "Hồ sơ & chuồng gà",
    "tab_settings": "Cài đặt",

    // Game Selector
    "select_game_label": "1. Chọn trò chơi:",
    "select_mode_label": "2. Chế độ chơi:",
    "mode_bot": "Đấu với Bot (Offline)",
    "mode_friend": "Đấu với bạn (Mã phòng)",
    "mode_random": "Xếp hạng (Online)",
    "wager_label": "Mức cược trận đấu (Coin):",
    "bot_difficulty": "Độ khó của Bot:",
    "difficulty_random": "Ngẫu nhiên",
    "difficulty_easy": "Dễ",
    "difficulty_hard": "Khó",

    // Games
    "game_caro": "Gomoku (Caro 5)",
    "game_tic_tac_toe": "Caro 3x3",
    "game_battleship": "Battleship (Bắn Tàu)",
    "game_bau_cua": "Bầu Cua Tôm Cá",
    "game_o_an_quan": "Ô Ăn Quan",

    // Rank & Matchmaking
    "players_matchmaking": "cao thủ đang ghép trận",
    "start_matchmaking": "TÌM TRẬN XẾP HẠNG ⚔️",
    "create_room": "TẠO PHÒNG BẠN BÈ 👥",
    "play_bot": "BẮT ĐẦU ĐẤU BOT 🤖",
    "spectate": "XEM TRẬN ĐẤU 👁️",

    // Guest & Referral
    "guest_account": "Tài khoản Khách",
    "register_to_claim": "Đăng ký ngay để nhận",
    "starter_frame": "Khung Avatar 'Tân Thủ Hoàng Kim'",
    "claim_200_eggs": "Nhận 200 Trứng",
    "referral_code": "Mã Giới Thiệu",
    "share_victory": "Chia Sẻ Chiến Thắng",
  },
  en: {
    // Header & Common
    "online_players": "Players Online",
    "level": "Level",
    "eggs": "Eggs",
    "upgrade": "Upgrade",
    "logout": "Logout",
    "slogan": "Fun Chicken Boardgame Arena",
    "expires": "Expires",
    "permanent": "Permanent",

    // Tabs
    "tab_play": "Battle Arena",
    "tab_shop": "Shop",
    "tab_bp": "Battle Pass",
    "tab_social": "Profile & Guild",
    "tab_settings": "Settings",

    // Game Selector
    "select_game_label": "1. Select Game:",
    "select_mode_label": "2. Game Mode:",
    "mode_bot": "Vs Bot (Offline)",
    "mode_friend": "Vs Friend (Room Code)",
    "mode_random": "Ranked Match (Online)",
    "wager_label": "Match Wager (Coins):",
    "bot_difficulty": "Bot Difficulty:",
    "difficulty_random": "Random",
    "difficulty_easy": "Easy",
    "difficulty_hard": "Hard",

    // Games
    "game_caro": "Gomoku (Caro 5)",
    "game_tic_tac_toe": "Tic-Tac-Toe 3x3",
    "game_battleship": "Battleship",
    "game_bau_cua": "Bau Cua (Dice)",
    "game_o_an_quan": "O An Quan (Mancala)",

    // Rank & Matchmaking
    "players_matchmaking": "players matchmaking",
    "start_matchmaking": "FIND RANKED MATCH ⚔️",
    "create_room": "CREATE FRIEND ROOM 👥",
    "play_bot": "START BOT MATCH 🤖",
    "spectate": "SPECTATE MATCH 👁️",

    // Guest & Referral
    "guest_account": "Guest Account",
    "register_to_claim": "Sign up now to claim",
    "starter_frame": "Golden Pioneer Avatar Frame",
    "claim_200_eggs": "Claim 200 Eggs",
    "referral_code": "Referral Code",
    "share_victory": "Share Victory",
  }
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>("vi");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("vuiga_lang") as Language;
      if (saved === "vi" || saved === "en") {
        setLangState(saved);
      }
    }
  }, []);

  const setLang = (newLang: Language) => {
    setLangState(newLang);
    if (typeof window !== "undefined") {
      localStorage.setItem("vuiga_lang", newLang);
    }
  };

  const toggleLang = () => {
    setLang(lang === "vi" ? "en" : "vi");
  };

  const t = (key: string): string => {
    return translations[lang]?.[key] || translations["vi"]?.[key] || key;
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
