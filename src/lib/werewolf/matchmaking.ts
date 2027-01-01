import type { Tx } from "@/lib/dbLock";
import { setEggReason } from "@/lib/eggLedger";
import { prisma } from "@/lib/prisma";
import { hasPlayer, seatData, seatedIds } from "@/lib/roomSeats";
import { createBot } from "./brain";
import { DEFAULT_SIZE } from "./constants";
import { initializeGame } from "./engine";
import { lobbyPlayer, RoomError } from "./lobby";

/** Người đang chờ hỏi máy chủ mỗi 1,5 giây. Quá mức này coi như đã đóng trang. */
const QUEUE_FRESH_MS = 10_000;
const ELO_RANGE = 300;
/** Khóa chung cho việc xếp ván, để hai lượt cùng lúc không kéo một người vào hai phòng. */
const MATCH_LOCK = 20260805;

const queued = (userId: string, wager: number) => ({
  gameType: "WEREWOLF",
  wager,
  playerId: { not: userId },
  createdAt: { gt: new Date(Date.now() - QUEUE_FRESH_MS) },
});

const playing = (userIds: string[]) => ({ gameType: "WEREWOLF", status: "PLAYING", ...hasPlayer(userIds) });

/** Chọn người trong hàng chờ: còn đủ Trứng, không đang chơi, không chặn nhau. */
async function pickOpponents(tx: Tx, self: { id: string; eloWerewolf: number | null }, wager: number, anyElo: boolean) {
  const queue = await tx.matchmakingQueue.findMany({ where: queued(self.id, wager), orderBy: { createdAt: "asc" }, take: 50 });
  const ids = queue.map((q) => q.playerId);
  if (ids.length === 0) return [];

  const everyone = [self.id, ...ids];
  const profiles = new Map((await tx.user.findMany({ where: { id: { in: ids }, eggs: { gte: wager } } })).map((p) => [p.id, p]));
  const busy = new Set((await tx.gameRoom.findMany({ where: playing(ids) })).flatMap(seatedIds));
  const blocks = await tx.friendship.findMany({
    where: { status: "BLOCKED", userId: { in: everyone }, friendId: { in: everyone } },
    select: { userId: true, friendId: true },
  });
  const blocked = (a: string, b: string) => blocks.some((r) => (r.userId === a && r.friendId === b) || (r.userId === b && r.friendId === a));

  const picked: NonNullable<ReturnType<typeof profiles.get>>[] = [];
  for (const id of ids) {
    const profile = profiles.get(id);
    if (!profile || busy.has(id)) continue;
    if (!anyElo && Math.abs((profile.eloWerewolf ?? 100) - (self.eloWerewolf ?? 100)) > ELO_RANGE) continue;
    if ([self.id, ...picked.map((p) => p.id)].some((other) => blocked(id, other))) continue;
    picked.push(profile);
    if (picked.length === DEFAULT_SIZE - 1) break;
  }
  return picked;
}

/**
 * Ghép ván Ma Sói 8 người. Chưa đủ người thì đứng chờ và trả về null.
 * fillWithBots: gom mọi người đang chờ rồi cho bot vào chỗ trống. Ván có bot không tính cược.
 */
export async function findWerewolfMatch(userId: string, wager: number, fillWithBots: boolean) {
  const current = await prisma.gameRoom.findFirst({ where: playing([userId]) });
  if (current) return current;

  const profile = await prisma.user.findUnique({ where: { id: userId } });
  if (!profile) throw new RoomError(404, "Không tìm thấy hồ sơ người chơi");
  if (profile.eggs < wager) throw new RoomError(400, "Bạn không đủ Trứng để tham gia mức cược này");

  if (!fillWithBots) {
    const entry = { gameType: "WEREWOLF", level: profile.level, wager, createdAt: new Date() };
    await prisma.matchmakingQueue.upsert({ where: { playerId: userId }, update: entry, create: { playerId: userId, ...entry } });
    if ((await prisma.matchmakingQueue.count({ where: queued(userId, wager) })) < DEFAULT_SIZE - 1) return null;
  }

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${MATCH_LOCK}::bigint)`;
    // Trong lúc chờ khóa có thể đã được người khác kéo vào ván
    const joined = await tx.gameRoom.findFirst({ where: playing([userId]) });
    if (joined) return joined;

    const humans = [profile, ...(await pickOpponents(tx, profile, wager, fillWithBots))];
    const full = humans.length === DEFAULT_SIZE;
    if (!full && !fillWithBots) return null;

    const ids = humans.map((p) => p.id);
    const stake = full ? wager : 0;
    await tx.matchmakingQueue.deleteMany({ where: { playerId: { in: ids } } });
    if (stake > 0) {
      await setEggReason(tx, "MATCH");
      const paid = await tx.user.updateMany({ where: { id: { in: ids }, eggs: { gte: stake } }, data: { eggs: { decrement: stake } } });
      if (paid.count !== ids.length) throw new Error("RETRY_MATCHMAKING"); // hủy hết, không ai bị trừ
    }

    const players = humans.map((p) => lobbyPlayer(p, true));
    while (players.length < DEFAULT_SIZE) players.push(createBot(players));

    return tx.gameRoom.create({
      data: {
        gameType: "WEREWOLF",
        status: "PLAYING",
        ...seatData(ids),
        wager: stake,
        board: JSON.stringify(initializeGame(players, { bet: stake, mode: "RANDOM", size: DEFAULT_SIZE })),
      },
    });
  }, { maxWait: 10_000, timeout: 15_000 });
}
