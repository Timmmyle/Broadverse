import { cleanupInactiveGuestUsers } from "@/lib/userCleanup";
import { NextResponse } from "next/server";
import { isCronRequest } from "@/lib/serverAuth";

export async function GET(req: Request) {
  // Bắt buộc có CRON_SECRET, vì API này xóa dữ liệu
  if (!isCronRequest(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const url = new URL(req.url);
    const daysParam = url.searchParams.get("days");
    const daysThreshold = Math.max(7, parseInt(daysParam || "7", 10) || 7);

    const result = await cleanupInactiveGuestUsers(daysThreshold);

    return NextResponse.json({
      success: true,
      message: `Đã dọn dẹp ${result.deletedCount} tài khoản Guest không hoạt động (>${daysThreshold} ngày).`,
      deletedCount: result.deletedCount,
      usernames: result.usernames,
    });
  } catch (error: any) {
    console.error("Lỗi khi dọn dẹp tài khoản guest không hoạt động:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  return GET(req);
}
