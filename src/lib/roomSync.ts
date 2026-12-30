/**
 * Theo dõi phòng chơi qua API server thay cho Supabase postgres_changes,
 * để trình duyệt không cần quyền đọc trực tiếp bảng GameRoom.
 * getCurrent trả về phòng đang hiển thị, để bỏ qua dữ liệu không mới hơn.
 * Trả về hàm dừng theo dõi.
 */
export function watchRoom(
  roomId: string,
  onUpdate: (payload: { new: any }) => void,
  getCurrent?: () => any,
  intervalMs = 2000
) {
  let stopped = false;
  let inFlight = false;
  let lastSeen = "";

  const poll = async () => {
    if (stopped || inFlight) return;
    inFlight = true;
    try {
      const room = await fetchRoomById(roomId);
      if (stopped || !room || room.updatedAt === lastSeen) return;
      lastSeen = room.updatedAt;
      const currentUpdatedAt = getCurrent?.()?.updatedAt;
      if (currentUpdatedAt && room.updatedAt <= currentUpdatedAt) return;
      onUpdate({ new: room });
    } catch (err) {
      console.error("Lỗi đồng bộ phòng:", err);
    } finally {
      inFlight = false;
    }
  };

  const timer = setInterval(poll, intervalMs);
  return () => {
    stopped = true;
    clearInterval(timer);
  };
}

export async function fetchRoomById(roomId: string): Promise<any | null> {
  const res = await fetch(`/api/match/room?roomId=${encodeURIComponent(roomId)}`, { cache: "no-store" });
  if (!res.ok) return null;
  return (await res.json()).room;
}
