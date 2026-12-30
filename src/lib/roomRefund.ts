import { prisma } from "@/lib/prisma";
import { lockRoom, type Tx } from "@/lib/dbLock";
import { stakesToRefund } from "@/lib/economy";

const STALE_MS = 30 * 60 * 1000;

type OpenRoom = NonNullable<Awaited<ReturnType<Tx["gameRoom"]["findUnique"]>>>;

/** Hoàn cược cho mọi người rồi đóng phòng. Gọi sau khi đã lockRoom và chắc chắn phòng chưa FINISHED. */
export async function closeRoomWithRefund(tx: Tx, room: OpenRoom) {
  for (const [userId, amount] of Object.entries(stakesToRefund(room))) {
    await tx.user.updateMany({ where: { id: userId }, data: { eggs: { increment: amount } } });
  }
  // Bầu Cua chạy theo trạng thái trong board, nên phải xóa cược ở đó, nếu không vẫn lắc được để nhận thưởng
  let board = room.board;
  if (room.gameType === "BAU_CUA") {
    try { board = JSON.stringify({ ...JSON.parse(room.board), status: "WAITING", bets: {} }); } catch { /* board hỏng: giữ nguyên */ }
  }
  // updateMany để không kích hoạt việc ghi lịch sử trận và thưởng tổ đội trong lib/prisma
  await tx.gameRoom.updateMany({
    where: { id: room.id },
    data: { status: "FINISHED", draw: true, turnPlayerId: null, board },
  });
}

async function refundRoom(roomId: string, stillEligible: (room: OpenRoom) => boolean): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    await lockRoom(tx, roomId, "REFUND");
    const room = await tx.gameRoom.findUnique({ where: { id: roomId } });
    if (!room || !["WAITING", "PLAYING"].includes(room.status) || !stillEligible(room)) return false;
    await closeRoomWithRefund(tx, room);
    return true;
  });
}

/** Tìm phòng của những người này (bỏ trống = tất cả). */
function ofPlayers(userIds?: string[]) {
  if (!userIds) return {};
  const id = { in: userIds };
  return { OR: [{ playerXId: id }, { playerOId: id }, { player3Id: id }, { player4Id: id }] };
}

/** Đóng và hoàn cược các phòng không có hoạt động nào trong 30 phút. Trả về mã các phòng đã đóng. */
export async function refundStaleRooms(userId?: string): Promise<string[]> {
  const before = new Date(Date.now() - STALE_MS);
  const rooms = await prisma.gameRoom.findMany({
    where: { status: { in: ["WAITING", "PLAYING"] }, updatedAt: { lt: before }, ...ofPlayers(userId ? [userId] : undefined) },
    select: { id: true },
    orderBy: { updatedAt: "asc" },
    take: userId ? 10 : 200,
  });
  const closed: string[] = [];
  for (const { id } of rooms) {
    if (await refundRoom(id, (room) => room.updatedAt < before)) closed.push(id);
  }
  return closed;
}

/** Hoàn cược mọi phòng đang mở của các tài khoản sắp bị xóa, để đối thủ không mất Trứng. */
export async function refundOpenRoomsOf(userIds: string[]) {
  const rooms = await prisma.gameRoom.findMany({
    where: { status: { in: ["WAITING", "PLAYING"] }, ...ofPlayers(userIds) },
    select: { id: true },
  });
  for (const { id } of rooms) await refundRoom(id, () => true);
}
