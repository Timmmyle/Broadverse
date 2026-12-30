-- Chạy trong Supabase SQL Editor TRƯỚC khi deploy code Đợt 1.
-- Chỉ thêm một bảng mới, không đụng dữ liệu cũ.
CREATE TABLE IF NOT EXISTS "PaymentEvent" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "invoiceCode" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PaymentEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PaymentEvent_userId_idx" ON "PaymentEvent"("userId");
ALTER TABLE "PaymentEvent" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "PaymentEvent" FROM anon, authenticated;
