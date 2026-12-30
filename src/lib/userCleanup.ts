import { prisma } from "@/lib/prisma";
import { refundOpenRoomsOf } from "@/lib/roomRefund";
import { createAdminClient } from "@/lib/supabase/admin";

export interface CleanupResult {
  deletedCount: number;
  guestIds: string[];
  usernames: string[];
}

/**
 * Xóa tự động các tài khoản Guest không hoạt động (EXP không tăng, không login/tương tác) sau một số ngày tùy chọn (mặc định 7 ngày).
 * Hàm này tự động dọn dẹp các bản ghi liên quan (MatchmakingQueue, Party, Guild, Friendship, Chat, Matches) trước khi xóa User.
 */
export async function cleanupInactiveGuestUsers(daysThreshold: number = 7): Promise<CleanupResult> {
  const cutoffDate = new Date(Date.now() - daysThreshold * 24 * 60 * 60 * 1000);

  // Tìm danh sách tài khoản Guest không hoạt động trong 7 ngày
  const inactiveGuests = await prisma.user.findMany({
    where: {
      isGuest: true,
      OR: [
        { lastActiveAt: { lt: cutoffDate } },
        {
          createdAt: { lt: cutoffDate },
          exp: 0,
          updatedAt: { lt: cutoffDate },
        },
      ],
    },
    select: {
      id: true,
      username: true,
    },
  });

  if (inactiveGuests.length === 0) {
    return { deletedCount: 0, guestIds: [], usernames: [] };
  }

  const guestIds = inactiveGuests.map((user) => user.id);

  console.log(`[UserCleanup] Bắt đầu xóa ${guestIds.length} tài khoản guest không hoạt động (> ${daysThreshold} ngày)...`);

  // Xóa sạch các dữ liệu quan hệ trước để tránh vi phạm Ràng buộc Khóa Ngoại (Foreign Key Constraints)
  await prisma.matchmakingQueue.deleteMany({
    where: { playerId: { in: guestIds } },
  });

  await prisma.partyMember.deleteMany({
    where: { userId: { in: guestIds } },
  });

  await prisma.party.deleteMany({
    where: { leaderId: { in: guestIds } },
  });

  await prisma.guildMember.deleteMany({
    where: { userId: { in: guestIds } },
  });

  await prisma.friendship.deleteMany({
    where: {
      OR: [
        { userId: { in: guestIds } },
        { friendId: { in: guestIds } },
      ],
    },
  });

  await prisma.chatMessage.deleteMany({
    where: {
      OR: [
        { senderId: { in: guestIds } },
        { receiverId: { in: guestIds } },
      ],
    },
  });

  await refundOpenRoomsOf(guestIds);
  await prisma.gameRoom.deleteMany({
    where: {
      OR: [
        { playerXId: { in: guestIds } },
        { playerOId: { in: guestIds } },
        { player3Id: { in: guestIds } },
        { player4Id: { in: guestIds } },
      ],
    },
  });

  await prisma.matchHistory.deleteMany({
    where: {
      OR: [
        { playerXId: { in: guestIds } },
        { playerOId: { in: guestIds } },
      ],
    },
  });

  // Xóa tài khoản Guest khỏi Prisma DB
  const deleteResult = await prisma.user.deleteMany({
    where: { id: { in: guestIds } },
  });

  // Xóa tài khoản Guest khỏi Supabase Auth (nếu có service key)
  if (process.env.SUPABASE_SERVICE_ROLE_KEY && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    try {
      const adminClient = createAdminClient();
      for (const id of guestIds) {
        await adminClient.auth.admin.deleteUser(id).catch((err) => {
          console.warn(`[UserCleanup] Không thể xóa user Supabase auth ${id}:`, err);
        });
      }
    } catch (err) {
      console.warn("[UserCleanup] Không thể khởi tạo Supabase admin client:", err);
    }
  }

  console.log(`[UserCleanup] Đã dọn dẹp thành công ${deleteResult.count} tài khoản Guest không hoạt động.`);

  return {
    deletedCount: deleteResult.count,
    guestIds,
    usernames: inactiveGuests.map((u) => u.username),
  };
}
