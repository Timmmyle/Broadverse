import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const GAME_NAMES: Record<string, string> = {
  WEREWOLF: "Ma Sói",
  CARO: "Gomoku (Caro 5)",
  TIC_TAC_TOE: "Caro 3x3",
  BATTLESHIP: "Battleship (Bắn Tàu)",
  O_AN_QUAN: "Ô Ăn Quan",
  BAU_CUA: "Bầu Cua Tôm Cá"
};

// Explicitly format a Date in Asia/Ho_Chi_Minh timezone as "DD/MM"
function getLocalDateString(date: Date): string {
  return date.toLocaleDateString("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit"
  }); // e.g. "11/08"
}

// Helper to get active user IDs within a range using optimized distinct queries
async function getActiveUserIds(start: Date, end: Date): Promise<Set<string>> {
  const activeIds = new Set<string>();

  // 1. Registered users
  const registered = await prisma.user.findMany({
    where: { createdAt: { gte: start, lte: end } },
    select: { id: true }
  });
  registered.forEach(u => activeIds.add(u.id));

  // 2. Match players (Player X)
  const matchPlayersX = await prisma.matchHistory.findMany({
    where: { createdAt: { gte: start, lte: end } },
    distinct: ["playerXId"],
    select: { playerXId: true }
  });
  matchPlayersX.forEach(m => activeIds.add(m.playerXId));

  // 3. Match players (Player O)
  const matchPlayersO = await prisma.matchHistory.findMany({
    where: { createdAt: { gte: start, lte: end } },
    distinct: ["playerOId"],
    select: { playerOId: true }
  });
  matchPlayersO.forEach(m => activeIds.add(m.playerOId));

  // 4. Chat message senders
  const messageSenders = await prisma.chatMessage.findMany({
    where: { createdAt: { gte: start, lte: end } },
    distinct: ["senderId"],
    select: { senderId: true }
  });
  messageSenders.forEach(m => activeIds.add(m.senderId));

  return activeIds;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const range = searchParams.get("range") || "7days";
    const startDateParam = searchParams.get("startDate");
    const endDateParam = searchParams.get("endDate");

    let startDate: Date;
    let endDate: Date;
    let prevStartDate: Date;
    let prevEndDate: Date;

    const now = new Date();

    if (range === "today") {
      // Today (00:00:00 to 23:59:59)
      startDate = new Date(now);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(now);
      endDate.setHours(23, 59, 59, 999);

      // Yesterday
      prevStartDate = new Date(startDate);
      prevStartDate.setDate(prevStartDate.getDate() - 1);
      prevEndDate = new Date(endDate);
      prevEndDate.setDate(prevEndDate.getDate() - 1);
    } else if (range === "7days") {
      // 7 Days (6 days ago to today)
      startDate = new Date(now);
      startDate.setDate(startDate.getDate() - 6);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(now);
      endDate.setHours(23, 59, 59, 999);

      // Previous 7 Days
      prevStartDate = new Date(startDate);
      prevStartDate.setDate(prevStartDate.getDate() - 7);
      prevEndDate = new Date(endDate);
      prevEndDate.setDate(prevEndDate.getDate() - 7);
    } else if (range === "30days") {
      // 30 Days (29 days ago to today)
      startDate = new Date(now);
      startDate.setDate(startDate.getDate() - 29);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(now);
      endDate.setHours(23, 59, 59, 999);

      // Previous 30 Days
      prevStartDate = new Date(startDate);
      prevStartDate.setDate(prevStartDate.getDate() - 30);
      prevEndDate = new Date(endDate);
      prevEndDate.setDate(prevEndDate.getDate() - 30);
    } else if (range === "custom" && startDateParam && endDateParam) {
      startDate = new Date(startDateParam);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(endDateParam);
      endDate.setHours(23, 59, 59, 999);

      const durationMs = endDate.getTime() - startDate.getTime();
      prevStartDate = new Date(startDate.getTime() - durationMs - 1);
      prevEndDate = new Date(startDate.getTime() - 1);
    } else {
      // Fallback 7 days
      startDate = new Date(now);
      startDate.setDate(startDate.getDate() - 6);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(now);
      endDate.setHours(23, 59, 59, 999);

      prevStartDate = new Date(startDate);
      prevStartDate.setDate(prevStartDate.getDate() - 7);
      prevEndDate = new Date(endDate);
      prevEndDate.setDate(prevEndDate.getDate() - 7);
    }

    // --- OVERVIEW METRICS ---
    // 1. Total Users (never limited by range)
    const totalUsers = await prisma.user.count();

    // Check if comparison data is available based on the oldest record in the system
    const oldestUser = await prisma.user.findFirst({
      orderBy: { createdAt: "asc" },
      select: { createdAt: true }
    });
    const oldestDate = oldestUser ? oldestUser.createdAt : now;
    const isComparisonAvailable = prevStartDate >= oldestDate;

    // 2. New Users (current and previous)
    const newUsers = await prisma.user.count({
      where: { createdAt: { gte: startDate, lte: endDate } }
    });
    const prevNewUsers = await prisma.user.count({
      where: { createdAt: { gte: prevStartDate, lte: prevEndDate } }
    });

    // 3. Active Users (current and previous)
    const activeIds = await getActiveUserIds(startDate, endDate);
    const activeUsers = activeIds.size;

    const prevActiveIds = await getActiveUserIds(prevStartDate, prevEndDate);
    const prevActiveUsers = prevActiveIds.size;

    // 4. Completed Games (current and previous)
    const completedGames = await prisma.matchHistory.count({
      where: { createdAt: { gte: startDate, lte: endDate } }
    });
    const prevCompletedGames = await prisma.matchHistory.count({
      where: { createdAt: { gte: prevStartDate, lte: prevEndDate } }
    });

    // 5. Total Games (current and previous)
    // Defined as Completed Games + Active/Waiting Game Rooms in that period
    const activeRooms = await prisma.gameRoom.count({
      where: { createdAt: { gte: startDate, lte: endDate } }
    });
    const totalGames = completedGames + activeRooms;

    const prevActiveRooms = await prisma.gameRoom.count({
      where: { createdAt: { gte: prevStartDate, lte: prevEndDate } }
    });
    const prevTotalGames = prevCompletedGames + prevActiveRooms;

    // --- DAILY TIME-SERIES STATS ---
    // Fetch all records inside the current range to group in memory
    const usersInPeriod = await prisma.user.findMany({
      where: { createdAt: { gte: startDate, lte: endDate } },
      select: { id: true, createdAt: true }
    });

    const matchesInPeriod = await prisma.matchHistory.findMany({
      where: { createdAt: { gte: startDate, lte: endDate } },
      select: { playerXId: true, playerOId: true, createdAt: true }
    });

    const messagesInPeriod = await prisma.chatMessage.findMany({
      where: { createdAt: { gte: startDate, lte: endDate } },
      select: { senderId: true, createdAt: true }
    });

    // Generate date sequence in local time string "DD/MM"
    const dailyDataMap = new Map<string, { newUsers: Set<string>; activeUsers: Set<string>; games: number }>();
    const datesList: string[] = [];
    let tempDate = new Date(startDate);
    while (tempDate <= endDate) {
      const dateStr = getLocalDateString(tempDate);
      if (!dailyDataMap.has(dateStr)) {
        dailyDataMap.set(dateStr, {
          newUsers: new Set(),
          activeUsers: new Set(),
          games: 0
        });
        datesList.push(dateStr);
      }
      tempDate.setDate(tempDate.getDate() + 1);
    }

    // Group new users by day
    usersInPeriod.forEach(u => {
      const dateStr = getLocalDateString(u.createdAt);
      const data = dailyDataMap.get(dateStr);
      if (data) {
        data.newUsers.add(u.id);
        data.activeUsers.add(u.id);
      }
    });

    // Group match players and plays by day
    matchesInPeriod.forEach(m => {
      const dateStr = getLocalDateString(m.createdAt);
      const data = dailyDataMap.get(dateStr);
      if (data) {
        data.games++;
        if (m.playerXId) data.activeUsers.add(m.playerXId);
        if (m.playerOId) data.activeUsers.add(m.playerOId);
      }
    });

    // Group chat activities by day
    messagesInPeriod.forEach(msg => {
      const dateStr = getLocalDateString(msg.createdAt);
      const data = dailyDataMap.get(dateStr);
      if (data) {
        if (msg.senderId) data.activeUsers.add(msg.senderId);
      }
    });

    // Build the daily stats array
    const dailyStats = datesList.map(dateStr => {
      const data = dailyDataMap.get(dateStr) || { newUsers: new Set(), activeUsers: new Set(), games: 0 };
      return {
        date: dateStr,
        newUsers: data.newUsers.size,
        activeUsers: data.activeUsers.size,
        games: data.games
      };
    });

    // --- USER COMPOSITION (NEW VS RETURNING) ---
    // Union of all active users in this period
    const activeUserIdsInPeriod = new Set<string>();
    usersInPeriod.forEach(u => activeUserIdsInPeriod.add(u.id));
    matchesInPeriod.forEach(m => {
      if (m.playerXId) activeUserIdsInPeriod.add(m.playerXId);
      if (m.playerOId) activeUserIdsInPeriod.add(m.playerOId);
    });
    messagesInPeriod.forEach(msg => {
      if (msg.senderId) activeUserIdsInPeriod.add(msg.senderId);
    });

    const newUserIds = new Set(usersInPeriod.map(u => u.id));
    let returningUsersCount = 0;
    activeUserIdsInPeriod.forEach(id => {
      if (!newUserIds.has(id)) {
        returningUsersCount++;
      }
    });

    const userComposition = {
      newUsers: newUserIds.size,
      returningUsers: returningUsersCount
    };

    // --- GAME POPULARITY ---
    const gamesByTypeRaw = await prisma.matchHistory.groupBy({
      by: ["gameType"],
      where: { createdAt: { gte: startDate, lte: endDate } },
      _count: { id: true }
    });

    const gameCounts: Record<string, number> = {
      WEREWOLF: 0,
      CARO: 0,
      TIC_TAC_TOE: 0,
      BATTLESHIP: 0,
      O_AN_QUAN: 0,
      BAU_CUA: 0
    };

    gamesByTypeRaw.forEach(item => {
      if (item.gameType && item.gameType in gameCounts) {
        gameCounts[item.gameType] = item._count.id;
      }
    });

    const gamesByType = Object.entries(GAME_NAMES)
      .map(([type, name]) => ({
        gameType: type,
        name,
        count: gameCounts[type] || 0
      }))
      .sort((a, b) => b.count - a.count);

    const gmailAccounts = await prisma.user.findMany({
      where: {
        email: {
          contains: "gmail.com",
          mode: "insensitive"
        }
      },
      select: {
        username: true,
        email: true
      },
      orderBy: {
        createdAt: "desc"
      }
    });

    return NextResponse.json({
      overview: {
        totalUsers,
        newUsers,
        activeUsers,
        totalGames,
        completedGames,
        prevNewUsers,
        prevActiveUsers,
        prevTotalGames,
        prevCompletedGames,
        isComparisonAvailable
      },
      dailyStats,
      userComposition,
      gamesByType,
      gmailAccounts
    });
  } catch (error: any) {
    console.error("Lỗi API Analytics:", error);
    return NextResponse.json(
      { error: error.message || "Lỗi truy vấn cơ sở dữ liệu" },
      { status: 500 }
    );
  }
}
