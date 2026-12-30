import { NextResponse } from "next/server";

/** Đã đóng: bản cũ cấp Premium mà không thu tiền. Premium trả phí chỉ được cấp qua webhook SePay. */
export async function POST() {
  return NextResponse.json({ error: "Tính năng này đã ngừng hoạt động" }, { status: 410 });
}
