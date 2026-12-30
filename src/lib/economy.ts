/**
 * Quy tắc cược Trứng dùng chung cho mọi API.
 * Nguyên tắc: trận đấu chỉ chuyển Trứng giữa người chơi, không bao giờ tạo thêm Trứng.
 */
export const ALLOWED_WAGERS = [0, 10, 50, 100] as const;

// Bầu Cua: wager là GIỚI HẠN cược của phòng (0 = không giới hạn), không phải tiền đã khóa.
const MAX_BAU_CUA_LIMIT = 999999;

// Ô Ăn Quan và Gà Chiến tính kết quả ở trình duyệt, server không xác minh được nên không cho cược.
const NO_WAGER_GAMES = ["O_AN_QUAN", "BAI_GA"];

/** Các mức cược hiển thị cho người chơi. */
export function wagerOptions(gameType: string): readonly number[] {
  return NO_WAGER_GAMES.includes(gameType) ? [0] : ALLOWED_WAGERS;
}

/** Trả về mức cược hợp lệ, hoặc null nếu client gửi giá trị không được phép. */
export function parseWager(gameType: string, raw: unknown): number | null {
  const wager = raw === undefined || raw === null ? 0 : Number(raw);
  if (!Number.isInteger(wager) || wager < 0) return null;
  if (gameType === "BAU_CUA") return wager <= MAX_BAU_CUA_LIMIT ? wager : null;
  if (!(ALLOWED_WAGERS as readonly number[]).includes(wager)) return null;
  return NO_WAGER_GAMES.includes(gameType) ? 0 : wager;
}

/** Trứng trả cho người thắng trận 2 người. Bot không góp cược nên chỉ hoàn lại phần của người chơi. */
export function winnerPayout(room: { wager: number; playerOId: string | null }): number {
  const stake = Math.max(0, room.wager);
  return room.playerOId === "bot" ? stake : stake * 2;
}

/** Hoàn cược khi hòa. */
export function drawPayout(room: { wager: number }): number {
  return Math.max(0, room.wager);
}

/**
 * Chia hũ cược Ma Sói đều cho người thật bên thắng.
 * Phần lẻ không chia hết bị bỏ, nên tổng trả ra không bao giờ vượt tổng cược.
 * Nếu chỉ bot thắng thì không ai nhận.
 */
export function splitWerewolfPot(wager: number, humanCount: number, humanWinnerIds: string[]): Record<string, number> {
  if (wager <= 0 || humanWinnerIds.length === 0) return {};
  const share = Math.floor((wager * humanCount) / humanWinnerIds.length);
  return Object.fromEntries(humanWinnerIds.map((id) => [id, share]));
}

/** Trứng đang bị giữ trong một phòng chưa kết thúc, theo từng người chơi thật. */
export function stakesToRefund(room: {
  gameType: string; wager: number; board: string;
  playerXId: string; playerOId: string | null; player3Id: string | null; player4Id: string | null;
}): Record<string, number> {
  const isHuman = (id: string | null): id is string => !!id && id !== "bot" && !id.startsWith("bot_");

  if (room.gameType === "BAU_CUA") {
    // Bầu Cua trừ Trứng lúc đặt cửa, và chỉ còn giữ khi chưa lắc
    let board: { status?: string; bets?: Record<string, Record<string, unknown>> };
    try { board = JSON.parse(room.board); } catch { return {}; }
    if (board?.status !== "BETTING") return {};
    return Object.fromEntries(
      Object.entries(board.bets ?? {})
        .filter(([id]) => isHuman(id))
        .map(([id, bets]) => [id, Object.values(bets ?? {}).reduce<number>((sum, bet) => sum + Math.max(0, Number(bet) || 0), 0)] as const)
        .filter(([, total]) => total > 0)
    );
  }

  if (room.wager <= 0) return {};
  const ids = [room.playerXId, room.playerOId, room.player3Id, room.player4Id].filter(isHuman);
  return Object.fromEntries(ids.map((id) => [id, room.wager]));
}
