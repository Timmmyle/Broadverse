import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { lockRoom } from "@/lib/dbLock";
import { closeRoomWithRefund } from "@/lib/roomRefund";

/**
 * Rời phòng chờ và nhận lại tiền cược. Trận đã bắt đầu thì không làm gì (dùng đầu hàng).
 * Bầu Cua có hành động LEAVE riêng.
 */
export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { roomId } = await req.json();
    if (typeof roomId !== "string") return NextResponse.json({ error: "Thiếu mã phòng" }, { status: 400 });

    const left = await prisma.$transaction(async (tx) => {
      await lockRoom(tx, roomId, "REFUND");
      const room = await tx.gameRoom.findUnique({ where: { id: roomId } });
      if (!room || room.status !== "WAITING" || room.gameType === "BAU_CUA") return false;

      if (room.gameType !== "WEREWOLF") {
        if (room.playerXId !== user.id || room.playerOId) return false;
        await closeRoomWithRefund(tx, room);
        return true;
      }

      // Ma Sói: chỉ người này rời đi, những người còn lại vẫn ở phòng chờ
      const rest = [room.playerXId, room.playerOId, room.player3Id, room.player4Id].filter((id): id is string => !!id && id !== user.id);
      const inRoom = [room.playerXId, room.playerOId, room.player3Id, room.player4Id].includes(user.id);
      if (!inRoom) return false;
      if (rest.length === 0) {
        await closeRoomWithRefund(tx, room);
        return true;
      }
      const board = JSON.parse(room.board);
      board.players = (board.players ?? []).filter((p: { id: string }) => p.id !== user.id);
      if (room.wager > 0) {
        await tx.user.update({ where: { id: user.id }, data: { eggs: { increment: room.wager } } });
      }
      await tx.gameRoom.update({
        where: { id: roomId },
        data: {
          playerXId: rest[0], // chủ phòng rời thì người kế tiếp làm chủ
          playerOId: rest[1] ?? null,
          player3Id: rest[2] ?? null,
          player4Id: null,
          board: JSON.stringify(board),
        },
      });
      return true;
    });

    return NextResponse.json({ left });
  } catch (error) {
    console.error("Lỗi rời phòng chờ:", error);
    return NextResponse.json({ error: "Không thể rời phòng lúc này" }, { status: 500 });
  }
}
