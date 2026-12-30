import { serializeStateForPlayer } from "@/lib/werewolf/serializer";

/** Các cột hồ sơ được phép gửi cho người chơi khác. Không bao giờ gồm email hay số dư. */
export const PUBLIC_PLAYER_SELECT = {
  id: true,
  username: true,
  level: true,
  avatarUrl: true,
  avatarFrame: true,
  isPremium: true,
  selectedSymbolX: true,
  selectedSymbolO: true,
  equippedChickenSkin: true,
  equippedDiceSkin: true,
  equippedCardBack: true,
  equippedBanner: true,
  rankTier: true,
  rankDivision: true,
} as const;

export const PUBLIC_ROOM_INCLUDE = {
  playerX: { select: PUBLIC_PLAYER_SELECT },
  playerO: { select: PUBLIC_PLAYER_SELECT },
  player3: { select: PUBLIC_PLAYER_SELECT },
  player4: { select: PUBLIC_PLAYER_SELECT },
} as const;

/** Bỏ thông tin bí mật (vai Ma Sói, vị trí tàu) khỏi phòng trước khi gửi về trình duyệt. */
export function toClientRoom<T extends { gameType: string; board: string }>(room: T, userId: string): T {
  if (room.gameType !== "WEREWOLF" && room.gameType !== "BATTLESHIP") return room;
  try {
    const board = JSON.parse(room.board);
    if (room.gameType === "WEREWOLF") {
      return { ...room, board: JSON.stringify(serializeStateForPlayer(board, userId)) };
    }
    return { ...room, board: JSON.stringify({ ...board, shipsX: "", shipsO: "" }) };
  } catch {
    return { ...room, board: "{}" };
  }
}
