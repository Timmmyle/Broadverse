import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { calculateElo, calculateRankUpdate, addExp, addBattlePassExp } from "@/lib/progression";

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { roomId, outcome } = await req.json(); // outcome: "WIN" | "LOSE"

    if (!roomId || !["WIN", "LOSE"].includes(outcome)) {
      return NextResponse.json({ error: "Invalid parameters" }, { status: 400 });
    }

    // Lấy room
    const room = await prisma.gameRoom.findUnique({
      where: { id: roomId },
    });

    if (!room || room.gameType !== "BAI_GA") {
      return NextResponse.json({ error: "Room not found or invalid" }, { status: 404 });
    }

    // Kiểm tra xem user có ở trong room này không
    const isPlayerX = room.playerXId === user.id;
    const isPlayerO = room.playerOId === user.id;

    if (!isPlayerX && !isPlayerO) {
      return NextResponse.json({ error: "User is not a participant in this room" }, { status: 403 });
    }

    // Nếu game đã over thì không cho update lại để chống spam
    if (room.status === "FINISHED") {
      return NextResponse.json({ error: "Room already finished" }, { status: 400 });
    }

    const isOpponentBot = room.playerOId === "bot" || room.playerXId === "bot";
    const opponentId = isPlayerX ? room.playerOId : room.playerXId;

    // Kết quả do client tự báo nên chỉ chấp nhận với bot, không dùng để xử thắng người thật
    if (!isOpponentBot) {
      return NextResponse.json({ error: "Trận với người chơi khác không tính hạng" }, { status: 400 });
    }

    // Giành quyền kết thúc phòng trước khi cộng điểm, để gọi trùng không được cộng hai lần
    const claimed = await prisma.gameRoom.updateMany({
      where: { id: roomId, status: { not: "FINISHED" } },
      data: { status: "FINISHED" },
    });
    if (claimed.count === 0) {
      return NextResponse.json({ error: "Room already finished" }, { status: 400 });
    }

    // Lấy thông tin user
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
    });

    if (!dbUser) {
      return NextResponse.json({ error: "User not found in DB" }, { status: 404 });
    }

    // Tính toán ELO
    const currentElo = dbUser.eloBaiGa ?? 100;
    // Nếu đối thủ là bot, coi như ELO đối thủ là 1000. Nếu là người, lấy ELO của người đó.
    let opponentElo = 1000;
    if (!isOpponentBot && opponentId) {
      const oppUser = await prisma.user.findUnique({
        where: { id: opponentId },
      });
      if (oppUser) {
        opponentElo = oppUser.eloBaiGa ?? 100;
      }
    }

    const targetOutcome = outcome === "WIN" ? 1 : 0;
    const calculatedNewElo = calculateElo(currentElo, opponentElo, targetOutcome);
    
    let eloChange = calculatedNewElo - currentElo;
    if (outcome === "WIN" && isOpponentBot) {
      // Giảm 50% elo tăng khi thắng bot, mức trừ giữ nguyên
      eloChange = Math.round(eloChange * 0.5);
    }
    const newElo = Math.max(100, currentElo + eloChange);

    // Tính toán Rank Update
    let pointsChange = outcome === "WIN" ? 25 : -15;
    if (outcome === "WIN" && isOpponentBot) {
      pointsChange = Math.round(pointsChange * 0.5); // 13 điểm
    }
    const rankUpdate = calculateRankUpdate(
      dbUser.rankTierBaiGa,
      dbUser.rankDivisionBaiGa,
      dbUser.rankPointsBaiGa,
      outcome,
      pointsChange
    );

    // Tăng EXP
    const expGained = outcome === "WIN" ? (isOpponentBot ? 15 : 30) : 10;
    const expUpdate = addExp(dbUser.level, dbUser.exp, expGained);

    // BP EXP
    const bpExpGained = outcome === "WIN" ? (dbUser.isPremium ? 172 : 150) : (dbUser.isPremium ? 57 : 50);
    const bpUpdate = addBattlePassExp(dbUser.battlePassLevel, dbUser.battlePassExp, bpExpGained);

    // Cập nhật Database
    await prisma.user.update({
      where: { id: user.id },
      data: {
        eloBaiGa: newElo,
        rankTierBaiGa: rankUpdate.tier,
        rankDivisionBaiGa: rankUpdate.division,
        rankPointsBaiGa: rankUpdate.rankPoints,
        // Cập nhật global rank
        rankTier: rankUpdate.tier,
        rankDivision: rankUpdate.division,
        rankPoints: rankUpdate.rankPoints,
        // Level & Exp
        level: expUpdate.level,
        exp: expUpdate.exp,
        // Battle Pass
        battlePassLevel: bpUpdate.level,
        battlePassExp: bpUpdate.exp,
      },
    });

    // Cập nhật status phòng thành FINISHED
    await prisma.gameRoom.update({
      where: { id: roomId },
      data: {
        status: "FINISHED",
        winnerId: outcome === "WIN" ? user.id : (opponentId || "bot"),
      },
    });

    return NextResponse.json({
      success: true,
      oldElo: currentElo,
      newElo,
      eloChange,
      oldRank: {
        tier: dbUser.rankTierBaiGa,
        division: dbUser.rankDivisionBaiGa,
        points: dbUser.rankPointsBaiGa,
      },
      newRank: {
        tier: rankUpdate.tier,
        division: rankUpdate.division,
        points: rankUpdate.rankPoints,
      },
      promoted: rankUpdate.promoted,
      demoted: rankUpdate.demoted,
    });
  } catch (err: any) {
    console.error("Lỗi cập nhật kết quả trận BaiGa:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
