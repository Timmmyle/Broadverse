import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";

// Giới hạn để không thể tạo nhiều tài khoản phụ nhằm lấy Trứng không giới hạn
const MAX_REWARDED_REFERRALS = 10;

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

    if (!referrerUsername) {
      return NextResponse.json({ error: "Thiếu tên người giới thiệu" }, { status: 400 });
    }

    // Find current user profile
    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
    });

    if (!dbUser) {
      return NextResponse.json({ error: "Không tìm thấy người dùng" }, { status: 404 });
    }

    if (dbUser.referredBy) {
      return NextResponse.json({ error: "Bạn đã từng nhập mã giới thiệu rồi!" }, { status: 400 });
    }

    // Find referrer
    const referrer = await prisma.user.findFirst({
      where: { username: referrerUsername },
    });

    if (!referrer) {
      return NextResponse.json({ error: "Người giới thiệu không tồn tại" }, { status: 404 });
    }

    if (referrer.id === dbUser.id) {
      return NextResponse.json({ error: "Không thể tự giới thiệu chính mình" }, { status: 400 });
    }

    // Update referredBy field & reward both users with 200 Eggs!
    await prisma.$transaction([
      prisma.user.update({
        where: { id: dbUser.id, referredBy: null },
        data: {
          referredBy: referrer.username,
          eggs: { increment: 200 },
        },
      }),
      prisma.user.updateMany({
        where: { id: referrer.id, claimedReferralsCount: { lt: MAX_REWARDED_REFERRALS } },
        data: {
          eggs: { increment: 200 },
          claimedReferralsCount: { increment: 1 },
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      message: `Nhập mã giới thiệu thành công! Bạn nhận 200 Trứng gà! 🥚`,
    });
  } catch (error: any) {
    console.error("Referral API Error:", error);
    return NextResponse.json({ error: error.message || "Lỗi xử lý mã giới thiệu" }, { status: 500 });
  }
}
