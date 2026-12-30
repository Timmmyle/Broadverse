import { prisma } from "@/lib/prisma";

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** Khóa dòng phòng chơi đến hết transaction, để hai yêu cầu cùng lúc không trả thưởng hai lần. */
export async function lockRoom(tx: Tx, roomId: string) {
  await tx.$queryRaw`SELECT id FROM "GameRoom" WHERE id = ${roomId} FOR UPDATE`;
}

/** Khóa dòng người chơi đến hết transaction, dùng trước khi đọc số dư hoặc trạng thái nhận thưởng. */
export async function lockUser(tx: Tx, userId: string) {
  await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
}
