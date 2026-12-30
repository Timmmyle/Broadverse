import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { lockRoom } from "@/lib/dbLock";

const SPACES = ["GRASSLAND", "DUNGEON", "HEAVEN"];

/** Chọn không gian hoặc hủy phòng Gà Chiến khi đang chờ (trước đây trình duyệt ghi thẳng vào database). */
export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { roomId, action, spaces } = await req.json();
    const validSpaces = Array.isArray(spaces) && spaces.length <= 2 && spaces.every((s) => SPACES.includes(s));
    if (typeof roomId !== "string" || (action !== "CANCEL" && !(action === "SPACES" && validSpaces))) {
      return NextResponse.json({ error: "Dữ liệu không hợp lệ" }, { status: 400 });
    }

    const ok = await prisma.$transaction(async (tx) => {
      await lockRoom(tx, roomId);
      const room = await tx.gameRoom.findUnique({ where: { id: roomId } });
      if (!room || room.gameType !== "BAI_GA" || room.status !== "WAITING") return false;

      const isP1 = room.playerXId === user.id;
      if (!isP1 && room.playerOId !== user.id) return false;

      if (action === "CANCEL") {
        if (!isP1) return false;
        // updateMany để không ghi lịch sử trận cho phòng chưa chơi
        await tx.gameRoom.updateMany({ where: { id: roomId }, data: { status: "FINISHED" } });
        return true;
      }

      let board: Record<string, unknown> = {};
      try {
        board = JSON.parse(room.board) || {};
      } catch {}
      board[isP1 ? "p1Spaces" : "p2Spaces"] = spaces;
      await tx.gameRoom.update({ where: { id: roomId }, data: { board: JSON.stringify(board) } });
      return true;
    });

    return ok
      ? NextResponse.json({ success: true })
      : NextResponse.json({ error: "Không thể cập nhật phòng này" }, { status: 403 });
  } catch (error) {
    console.error("Lỗi thiết lập phòng Gà Chiến:", error);
    return NextResponse.json({ error: "Không thể cập nhật phòng" }, { status: 500 });
  }
}
