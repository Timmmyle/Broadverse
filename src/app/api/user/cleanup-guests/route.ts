import { cleanupInactiveGuestUsers } from "@/lib/userCleanup";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  // Bảo mật API dọn dẹp bằng CRON_SECRET nếu được cấu hình
  const authHeader = req.headers.get("authorization");
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const url = new URL(req.url);
    const daysParam = url.searchParams.get("days");
    const daysThreshold = daysParam ? parseInt(daysParam, 10) : 7;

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
