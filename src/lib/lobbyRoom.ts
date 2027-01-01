/**
 * Nhớ phòng chờ Ma Sói đang ở, để tải lại trang (hay gặp trên điện thoại khi vừa sang
 * ứng dụng khác gửi link mời) vẫn quay về đúng phòng. Chỉ lưu trong tab này.
 */
const KEY = "vuiga_werewolf_lobby";

export function rememberLobby(roomId: string | null) {
  try {
    if (roomId) sessionStorage.setItem(KEY, roomId);
    else sessionStorage.removeItem(KEY);
  } catch { /* trình duyệt chặn lưu trữ */ }
}

type RestoredRoom = { id: string; gameType: string; wager: number; board: string };

/** Phòng chờ đang ở hoặc trận đang đánh dở, kèm chế độ để mở lại. */
export async function findRoomToRestore(): Promise<{ room: RestoredRoom; mode: "FRIEND" | "RANDOM" } | null> {
  let lobbyId: string | null = null;
  try { lobbyId = sessionStorage.getItem(KEY); } catch { /* như trên */ }
  if (lobbyId) {
    const res = await fetch(`/api/match/room?roomId=${encodeURIComponent(lobbyId)}`, { cache: "no-store" });
    const room = res.ok ? (await res.json()).room : null;
    if (room?.status === "WAITING") return { room, mode: "FRIEND" };
    rememberLobby(null);
  }

  const res = await fetch("/api/match/active");
  const room: RestoredRoom | null = res.ok ? (await res.json()).room : null;
  if (!room) return null;
  if (room.gameType === "WEREWOLF") {
    return { room, mode: JSON.parse(room.board).settings?.mode === "RANDOM" ? "RANDOM" : "FRIEND" };
  }
  return { room, mode: room.gameType === "BAI_GA" || room.wager > 0 ? "FRIEND" : "RANDOM" };
}
