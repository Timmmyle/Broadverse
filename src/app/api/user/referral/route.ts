import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { REFERRAL_MATCHES, REFERRAL_REWARD } from "@/lib/referral";

/** Ghi nhận người giới thiệu. Trứng chỉ được trả sau khi chơi đủ trận (xem lib/referral). */
export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    if (!user.email) {
      return NextResponse.json({ error: "Hãy liên kết tài khoản trước khi nhập mã giới thiệu" }, { status: 403 });
    }

    const { referrerUsername } = await req.json();
    if (!referrerUsername || typeof referrerUsername !== "string") {
      return NextResponse.json({ error: "Thiếu tên người giới thiệu" }, { status: 400 });
    }

    const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
    if (!dbUser) {
      return NextResponse.json({ error: "Không tìm thấy người dùng" }, { status: 404 });
    }
    if (dbUser.referredBy) {
      return NextResponse.json({ error: "Bạn đã từng nhập mã giới thiệu rồi!" }, { status: 400 });
    }

    const referrer = await prisma.user.findFirst({ where: { username: referrerUsername } });
    if (!referrer || referrer.id === "bot") {
      return NextResponse.json({ error: "Người giới thiệu không tồn tại" }, { status: 404 });
    }
    if (referrer.id === dbUser.id) {
      return NextResponse.json({ error: "Không thể tự giới thiệu chính mình" }, { status: 400 });
    }

    await prisma.$transaction([
      prisma.referral.create({ data: { userId: dbUser.id, referrerId: referrer.id } }),
      prisma.user.update({ where: { id: dbUser.id, referredBy: null }, data: { referredBy: referrer.username } }),
    ]);

    return NextResponse.json({
      success: true,
      message: `Đã ghi nhận! Chơi xong ${REFERRAL_MATCHES} trận online, bạn và người giới thiệu mỗi người nhận ${REFERRAL_REWARD} Trứng. 🥚`,
    });
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (code === "P2002" || code === "P2025") {
      return NextResponse.json({ error: "Bạn đã từng nhập mã giới thiệu rồi!" }, { status: 400 });
    }
    console.error("Referral API Error:", error);
    return NextResponse.json({ error: "Lỗi xử lý mã giới thiệu" }, { status: 500 });
  }
}
