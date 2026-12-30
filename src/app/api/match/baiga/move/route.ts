import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { roomId, gameState, turnPlayerId } = await req.json();

    if (!roomId || !gameState) {
      return NextResponse.json({ error: "Invalid parameters" }, { status: 400 });
    }

    // Lấy room
    const room = await prisma.gameRoom.findUnique({
      where: { id: roomId },
    });

    if (!room || room.gameType !== "BAI_GA") {
      return NextResponse.json({ error: "Room not found or invalid" }, { status: 404 });
    }

    const playerIds = [room.playerXId, room.playerOId];
    if (!playerIds.includes(user.id)) {
      return NextResponse.json({ error: "Bạn không tham gia phòng này" }, { status: 403 });
    }
    if (room.status === "FINISHED") {
      return NextResponse.json({ error: "Trận đấu đã kết thúc" }, { status: 400 });
    }

    // Cập nhật board state
    const updatedRoom = await prisma.gameRoom.update({
      where: { id: roomId },
      data: {
        board: gameState,
        turnPlayerId: playerIds.includes(turnPlayerId) ? turnPlayerId : null,
      },
    });

    return NextResponse.json({ success: true, room: updatedRoom });
  } catch (err: any) {
    console.error("Lỗi cập nhật move BaiGa:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
