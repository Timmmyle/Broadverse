import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { lockRoom } from "@/lib/dbLock";
import { toClientRoom } from "@/lib/roomView";

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const playerId = user.id;
    const { roomId } = await req.json();

    const room = await prisma.gameRoom.findUnique({
      where: { id: roomId },
    });

    if (!room) {
      return NextResponse.json({ error: "Không tìm thấy phòng game này" }, { status: 404 });
    }

    // Nếu người chơi chính là người tạo phòng, trả về phòng luôn
    if (room.playerXId === playerId) {
      return NextResponse.json(toClientRoom(room, playerId));
    }

    // Nếu người chơi chính là người đã tham gia, trả về phòng luôn
    if (room.playerOId === playerId) {
      return NextResponse.json(toClientRoom(room, playerId));
    }

    const isMultiplayerRoom = room.gameType === "BAU_CUA" || room.gameType === "WEREWOLF";

    // Kiểm tra xem đã có trong phòng chưa
    if (isMultiplayerRoom) {
      if (room.playerOId === playerId || room.player3Id === playerId || room.player4Id === playerId) {
        return NextResponse.json(toClientRoom(room, playerId));
      }
      // Nếu phòng đã đầy hoặc không ở trạng thái WAITING
      const isFull = room.playerOId && room.player3Id && room.player4Id;
      if (room.status !== "WAITING" || isFull) {
        return NextResponse.json({ error: "Phòng game này đã đầy hoặc không còn khả dụng" }, { status: 400 });
      }
    } else {
      // Nếu phòng đã đầy hoặc đã kết thúc
      if (room.status !== "WAITING" || room.playerOId) {
        return NextResponse.json({ error: "Phòng game này đã đầy hoặc không còn khả dụng" }, { status: 400 });
      }
    }

    // Kiểm tra số dư coin của người tham gia
    const profile = await prisma.user.findUnique({
      where: { id: playerId },
    });

    if (!profile) {
      return NextResponse.json({ error: "Không tìm thấy hồ sơ người chơi" }, { status: 404 });
    }

    if (room.gameType !== "BAU_CUA" && profile.eggs < room.wager) {
      return NextResponse.json({ error: "Bạn không đủ Trứng để tham gia mức cược của phòng này" }, { status: 400 });
    }
    if (room.gameType === "BAU_CUA" && profile.eggs < 1) {
      return NextResponse.json({ error: "Bạn cần ít nhất 1 Coin để tham gia phòng Bầu Cua" }, { status: 400 });
    }

    // Thực hiện transaction: Khóa eggs người tham gia, gán vào playerO, đổi status thành PLAYING và random lượt đi đầu (nếu không phải Bầu Cua)
    const updatedRoom = await prisma.$transaction(async (tx) => {
      // Đọc lại sau khi khóa, để hai người vào cùng lúc không chiếm chung một chỗ
      await lockRoom(tx, roomId);
      const room = await tx.gameRoom.findUniqueOrThrow({ where: { id: roomId } });
      const alreadyIn = [room.playerXId, room.playerOId, room.player3Id, room.player4Id].includes(playerId);
      if (alreadyIn) return room;
      if (room.status !== "WAITING" || (!isMultiplayerRoom && room.playerOId)) {
        throw new Error("Phòng game này đã đầy hoặc không còn khả dụng");
      }

      if (room.gameType !== "BAU_CUA" && room.wager > 0) {
        const paid = await tx.user.updateMany({
          where: { id: playerId, eggs: { gte: room.wager } },
          data: { eggs: { decrement: room.wager } },
        });
        if (paid.count === 0) throw new Error("Bạn không đủ Trứng để tham gia mức cược của phòng này");
      }

      if (isMultiplayerRoom) {
        let joinField: "playerOId" | "player3Id" | "player4Id" | null = null;
        if (!room.playerOId) joinField = "playerOId";
        else if (!room.player3Id) joinField = "player3Id";
        else if (!room.player4Id) joinField = "player4Id";

        if (!joinField) {
          throw new Error("ROOM_FULL");
        }

        let boardObj: any = {};
        try {
          boardObj = JSON.parse(room.board);
        } catch (e) {}

        if (room.gameType === "WEREWOLF") {
          if (!boardObj.players) boardObj.players = [];
          if (!boardObj.players.some((p: any) => p.id === playerId)) {
            boardObj.players.push({
              id: playerId,
              username: profile.username,
              avatar: profile.avatarUrl || "avatar_chicken.png",
              isBot: false,
              alive: true,
              ready: false,
              marked: false
            });
          }
        } else {
          // Bầu cua
          if (!boardObj.players) boardObj.players = [];
          if (!boardObj.players.some((p: any) => p.id === playerId)) {
            boardObj.players.push({
              id: playerId,
              username: profile.username,
              avatarUrl: profile.avatarUrl,
              ready: false
            });
          }
        }

        return await tx.gameRoom.update({
          where: { id: roomId },
          data: {
            [joinField]: playerId,
            board: JSON.stringify(boardObj)
          },
        });
      } else {
        const isXFirst = Math.random() > 0.5;
        const startingPlayerId = isXFirst ? room.playerXId : playerId;

        return await tx.gameRoom.update({
          where: { id: roomId },
          data: {
            playerOId: playerId,
            status: "PLAYING",
            turnPlayerId: startingPlayerId,
          },
        });
      }
    });

    return NextResponse.json(toClientRoom(updatedRoom, playerId));
  } catch (error: any) {
    console.error("Lỗi tham gia phòng bạn bè:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
