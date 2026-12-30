import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { PUBLIC_ROOM_INCLUDE, toClientRoom } from "@/lib/roomView";

export async function GET(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const roomId = new URL(req.url).searchParams.get("roomId");
    if (!roomId) {
      return NextResponse.json({ error: "Thiếu roomId" }, { status: 400 });
    }

    const room = await prisma.gameRoom.findUnique({
      where: { id: roomId },
      include: PUBLIC_ROOM_INCLUDE,
    });
    if (!room) {
      return NextResponse.json({ error: "Không tìm thấy phòng" }, { status: 404 });
    }

    return NextResponse.json({ room: toClientRoom(room, user.id) });
  } catch (error) {
    console.error("Lỗi lấy phòng:", error);
    return NextResponse.json({ error: "Không thể tải phòng" }, { status: 500 });
  }
}
