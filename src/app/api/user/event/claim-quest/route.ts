import { NextResponse } from "next/server";

/** Đã đóng: nhiệm vụ sự kiện không kiểm tra người chơi có hoàn thành thật hay không. */
export async function POST() {
  return NextResponse.json({ error: "Sự kiện đang tạm đóng" }, { status: 410 });
}
