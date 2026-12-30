import { prisma } from "@/lib/prisma";
import { setEggReason, type EggReason } from "@/lib/eggLedger";

export type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/**
 * Khóa dòng phòng chơi đến hết transaction, để hai yêu cầu cùng lúc không trả thưởng hai lần.
 * Đồng thời gắn lý do và mã phòng cho sổ Trứng.
 */
export async function lockRoom(tx: Tx, roomId: string, reason: EggReason = "MATCH") {
  await tx.$queryRaw`
    SELECT id, set_config('app.egg_reason', ${reason}, true), set_config('app.egg_ref', id, true)
    FROM "GameRoom" WHERE id = ${roomId} FOR UPDATE`;
}

/** Khóa dòng người chơi đến hết transaction, dùng trước khi đọc số dư hoặc trạng thái nhận thưởng. */
export async function lockUser(tx: Tx, userId: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
}

/** Transaction có gắn lý do cho sổ Trứng. */
export async function eggTx<T>(reason: EggReason, run: (tx: Tx) => Promise<T>): Promise<T> {
  return prisma.$transaction(async (tx) => {
    await setEggReason(tx, reason);
    return run(tx);
  });
}

/** Trừ tiền cược, trả về false nếu không đủ Trứng (không bao giờ làm số dư âm). */
export async function payStake(tx: Tx, userId: string, wager: number): Promise<boolean> {
  if (wager <= 0) return true;
  const paid = await tx.user.updateMany({
    where: { id: userId, eggs: { gte: wager } },
    data: { eggs: { decrement: wager } },
  });
  return paid.count === 1;
}
