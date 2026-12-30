/** Bật lại thanh toán bằng NEXT_PUBLIC_PAYMENTS_ENABLED="true". Mặc định là tắt. */
export const PAYMENTS_ENABLED = process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === "true";

/** Game tạm ẩn khỏi sảnh và các danh sách. Link cũ và link mời vẫn chơi được. Xóa khỏi đây để hiện lại. */
const HIDDEN_GAMES: readonly string[] = ["TIC_TAC_TOE", "BATTLESHIP", "BAI_GA"];

export function isGameHidden(gameType: string): boolean {
  return HIDDEN_GAMES.includes(gameType);
}
