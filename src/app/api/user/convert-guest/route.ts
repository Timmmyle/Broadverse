import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { eggTx } from "@/lib/dbLock";
import { createClient } from "@/lib/supabase/server";

export async function POST(req: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Chưa đăng nhập" }, { status: 401 });
    }

    // Khách ẩn danh phải liên kết email thật trước, nếu không ai cũng nhận được quà đăng ký
    if (!user.email) {
      return NextResponse.json({ error: "Hãy liên kết email hoặc Google để nhận thưởng" }, { status: 403 });
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
    });

    if (!dbUser) {
      return NextResponse.json({ error: "Không tìm thấy người dùng" }, { status: 404 });
    }

    // user/sync cũng tặng quà này khi liên kết tài khoản, nên chỉ người còn là khách mới được nhận ở đây
    if (!dbUser.isGuest || dbUser.purchasedItems.includes("frame_gold_pioneer")) {
      return NextResponse.json({ error: "Bạn đã nhận thưởng đăng ký tài khoản rồi" }, { status: 400 });
    }

    // Convert guest to real user & grant bonus: 200 Eggs + Limited "Tân Thủ Hoàng Kim" Avatar Frame!
    const updatedUser = await eggTx("SIGNUP_BONUS", (tx) => tx.user.update({
      where: { id: dbUser.id, isGuest: true, NOT: { purchasedItems: { has: "frame_gold_pioneer" } } },
      data: {
        isGuest: false,
        eggs: { increment: 200 },
        avatarFrame: dbUser.avatarFrame === "default" ? "frame_gold_pioneer" : dbUser.avatarFrame,
        purchasedItems: {
          push: "frame_gold_pioneer",
        },
      },
    }));

    return NextResponse.json({
      success: true,
      message: "Chúc mừng! Bạn đã nhận 200 Trứng Gà + Khung Avatar giới hạn 'Tân Thủ Hoàng Kim'! 🎉",
      user: updatedUser,
    });
  } catch (error: any) {
    console.error("Convert Guest API Error:", error);
    return NextResponse.json({ error: error.message || "Lỗi nhận thưởng chuyển đổi tài khoản" }, { status: 500 });
  }
}
