import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { isSepayRequest } from "@/lib/serverAuth";
import { lockUser } from "@/lib/dbLock";

const INVOICE_PATTERN = /BG([0-9A-F]{8})P(1|6)(?![0-9])/;
const PRICES = { 1: 69000, 6: 349000 } as const;
const DAY_MS = 24 * 60 * 60 * 1000;

export async function GET() {
  return NextResponse.json({ success: true, message: "SePay Webhook is active" });
}

export async function POST(req: Request) {
  if (!isSepayRequest(req)) {
    console.warn("[SePay] Từ chối webhook: sai token hoặc chưa cấu hình SEPAY_WEBHOOK_TOKEN.");
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();

    // Hai dạng payload: cổng thanh toán (IPN) và biến động số dư ngân hàng
    const isGateway = body.notification_type === "ORDER_PAID" && body.order;
    if (!isGateway && body.transferType && body.transferType !== "in") {
      return NextResponse.json({ success: true, message: "Ignored: not an incoming transfer" });
    }

    const rawCode = String(isGateway ? body.order.order_invoice_number || "" : body.content || "");
    const amount = Number(isGateway ? body.order.order_amount : body.transferAmount) || 0;
    const rawEventId = isGateway ? body.order.id || body.order.order_id : body.id;

    const match = rawCode.toUpperCase().replace(/\s+/g, "").match(INVOICE_PATTERN);
    if (!match) {
      return NextResponse.json({ success: true, message: "Ignored: Invoice code pattern not matched" });
    }
    if (!rawEventId) {
      console.error("[SePay] Thiếu mã giao dịch, không thể chống xử lý trùng.");
      return NextResponse.json({ error: "Missing transaction id" }, { status: 400 });
    }

    const eventId = `${isGateway ? "order" : "bank"}:${rawEventId}`;
    const duration = match[2] === "6" ? 6 : 1;

    // Trả 200 để SePay không gửi lại, nhưng ghi log để đối soát thủ công
    if (amount < PRICES[duration]) {
      console.warn(`[SePay] ${eventId}: nhận ${amount}đ, thiếu so với gói ${PRICES[duration]}đ. Không cấp Premium.`);
      return NextResponse.json({ success: true, message: "Ignored: insufficient amount" });
    }

    const users = await prisma.user.findMany({
      where: { id: { startsWith: match[1].toLowerCase() } },
      select: { id: true },
      take: 2,
    });
    if (users.length !== 1) {
      console.error(`[SePay] ${eventId}: tìm thấy ${users.length} người chơi khớp mã, cần đối soát thủ công.`);
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    const userId = users[0].id;

    const applied = await prisma.$transaction(async (tx) => {
      // Khóa chính trùng thì bỏ qua: mỗi giao dịch chỉ được cấp Premium một lần
      const created = await tx.paymentEvent.createMany({
        data: [{ id: eventId, userId, invoiceCode: match[0], amount }],
        skipDuplicates: true,
      });
      if (created.count === 0) return false;

      await lockUser(tx, userId);
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });

      // premiumUntil = null khi đang Premium nghĩa là vĩnh viễn
      const isLifetime = user.isPremium && user.premiumUntil === null;
      const startsAt = user.isPremium && user.premiumUntil ? Math.max(Date.now(), user.premiumUntil.getTime()) : Date.now();
      await tx.user.update({
        where: { id: userId },
        data: {
          isPremium: true,
          premiumUntil: isLifetime ? null : new Date(startsAt + (duration === 6 ? 180 : 30) * DAY_MS),
        },
      });
      return true;
    });

    return NextResponse.json({ success: true, duplicate: !applied });
  } catch (error) {
    console.error("[SePay] Lỗi xử lý webhook:", error);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
