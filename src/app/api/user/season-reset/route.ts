import { NextResponse } from "next/server";

/** Đã đóng: bản thử nghiệm cho phép người chơi tự nhận quà cuối mùa không giới hạn. */
export async function POST() {
  return NextResponse.json({ error: "Chưa đến thời điểm kết thúc mùa giải" }, { status: 410 });
}
