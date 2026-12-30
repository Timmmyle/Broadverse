import { prisma } from "@/lib/prisma";
import { eggTx } from "@/lib/dbLock";

export const REFERRAL_REWARD = 50;
export const REFERRAL_MATCHES = 3;
/** Giới hạn để không thể tạo nhiều tài khoản phụ nhằm lấy Trứng không giới hạn */
const MAX_REWARDED_REFERRALS = 10;

/** Số trận online đã chơi xong kể từ lúc nhập mã. Phòng bị hủy hoặc hoàn cược không được tính. */
async function finishedMatchesSince(userId: string, since: Date): Promise<number> {
  const [duels, werewolf] = await Promise.all([
    prisma.matchHistory.count({
      where: { gameType: { not: "WEREWOLF" }, endedAt: { gte: since }, OR: [{ playerXId: userId }, { playerOId: userId }] },
    }),
    // Ma Sói có bot không được ghi vào MatchHistory, nên đếm theo phòng đã chơi đến hết
    prisma.gameRoom.count({
      where: {
        gameType: "WEREWOLF", status: "FINISHED", createdAt: { gte: since }, board: { contains: '"status":"FINISHED"' },
        OR: [{ playerXId: userId }, { playerOId: userId }, { player3Id: userId }, { player4Id: userId }],
      },
    }),
  ]);
  return duels + werewolf;
}

/** Trả thưởng giới thiệu cho cả hai bên khi người được mời đã chơi đủ trận. Chỉ trả một lần. */
export async function payReferralIfReady(userId: string): Promise<boolean> {
  const referral = await prisma.referral.findUnique({ where: { userId } });
  if (!referral || referral.rewardedAt) return false;
  if ((await finishedMatchesSince(userId, referral.createdAt)) < REFERRAL_MATCHES) return false;

  return eggTx("REFERRAL", async (tx) => {
    const claimed = await tx.referral.updateMany({
      where: { userId, rewardedAt: null },
      data: { rewardedAt: new Date() },
    });
    if (claimed.count === 0) return false;
    await tx.user.update({ where: { id: userId }, data: { eggs: { increment: REFERRAL_REWARD } } });
    await tx.user.updateMany({
      where: { id: referral.referrerId, claimedReferralsCount: { lt: MAX_REWARDED_REFERRALS } },
      data: { eggs: { increment: REFERRAL_REWARD }, claimedReferralsCount: { increment: 1 } },
    });
    return true;
  });
}
