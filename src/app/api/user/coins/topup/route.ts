import { NextResponse } from "next/server";

/** Đã đóng: bản cũ cộng Trứng mà không xác minh thanh toán. Chỉ mở lại khi có webhook xác nhận tiền. */
export async function POST() {
  return NextResponse.json({ error: "Tính năng nạp Trứng đang tạm đóng" }, { status: 410 });
}
