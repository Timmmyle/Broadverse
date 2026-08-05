import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";

export async function POST() {
  try {
    const supabase = await createClient();
    
    // Đăng ký/đăng nhập ẩn danh qua Supabase
    const { data, error: authError } = await supabase.auth.signInAnonymously();

    if (authError || !data.user || !data.session) {
      console.error("Lỗi đăng nhập ẩn danh từ Supabase:", authError);
      return NextResponse.json(
        { error: authError?.message || "Không thể tạo tài khoản ẩn danh từ Supabase" },
        { status: 401 }
      );
    }

    const user = data.user;
    const isGuest = user.app_metadata.provider === "anonymous" || !user.email;

    // Tìm kiếm profile của user trong Prisma DB
    let profile = await prisma.user.findUnique({
      where: { id: user.id },
    });

    // Nếu chưa tồn tại trong Prisma DB, tạo mới
    if (!profile) {
      const defaultUsername = `Guest_${user.id.substring(0, 5).toUpperCase()}`;

      profile = await prisma.user.create({
        data: {
          id: user.id,
          email: user.email || null,
          username: defaultUsername,
          isGuest,
          eggs: 100, // Tặng 100 quả trứng khởi nghiệp
          level: 1,
          exp: 0,
          avatarFrame: "frame_default",
          selectedSymbolX: "sym_classic",
          selectedSymbolO: "sym_classic",
          equippedChickenSkin: "skin_default",
          equippedDiceSkin: "dice_wood",
          equippedCardBack: "banner_classic",
          equippedBanner: "banner_classic",
          purchasedItems: ["sym_classic", "frame_default", "theme_classic", "skin_default", "dice_wood", "banner_classic"],
        },
      });
    }

    return NextResponse.json({
      session: data.session,
      user: profile,
    });
  } catch (error: any) {
    console.error("Lỗi khi tạo tài khoản khách:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
