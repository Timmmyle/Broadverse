-- Chạy trong Supabase SQL Editor TRƯỚC khi đưa code Đợt 2 lên web.
-- Chỉ thêm 2 bảng mới và 1 trigger, không sửa số dư của ai. Chạy lại nhiều lần được.
BEGIN;

CREATE TABLE IF NOT EXISTS "EggLedger" (
  "id" BIGSERIAL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "delta" INTEGER NOT NULL,
  "balanceAfter" INTEGER NOT NULL,
  "reason" TEXT NOT NULL DEFAULT 'UNKNOWN',
  "ref" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "EggLedger_userId_createdAt_idx" ON "EggLedger"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "EggLedger_createdAt_idx" ON "EggLedger"("createdAt");

CREATE TABLE IF NOT EXISTS "Referral" (
  "userId" TEXT PRIMARY KEY,
  "referrerId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "rewardedAt" TIMESTAMP(3)
);
CREATE INDEX IF NOT EXISTS "Referral_referrerId_idx" ON "Referral"("referrerId");

ALTER TABLE "EggLedger" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Referral" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON "EggLedger", "Referral" FROM anon, authenticated;
REVOKE ALL ON SEQUENCE "EggLedger_id_seq" FROM anon, authenticated;

-- Ghi lại mọi thay đổi số Trứng, kể cả khi sửa tay trong Supabase (lý do sẽ là UNKNOWN).
CREATE OR REPLACE FUNCTION public.log_egg_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO "EggLedger" ("userId", "delta", "balanceAfter", "reason", "ref", "createdAt")
  VALUES (
    NEW."id",
    NEW."coins" - CASE WHEN TG_OP = 'INSERT' THEN 0 ELSE OLD."coins" END,
    NEW."coins",
    CASE WHEN TG_OP = 'INSERT' THEN 'NEW_ACCOUNT'
         ELSE COALESCE(NULLIF(current_setting('app.egg_reason', true), ''), 'UNKNOWN') END,
    NULLIF(current_setting('app.egg_ref', true), ''),
    timezone('utc', now())
  );
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.log_egg_change() FROM PUBLIC, anon, authenticated;

-- Dòng mở sổ: số dư hiện tại của từng người, chỉ ghi ở lần chạy đầu.
INSERT INTO "EggLedger" ("userId", "delta", "balanceAfter", "reason", "createdAt")
SELECT "id", 0, "coins", 'OPENING', timezone('utc', now()) FROM "User"
WHERE NOT EXISTS (SELECT 1 FROM "EggLedger");

DROP TRIGGER IF EXISTS egg_ledger_insert ON "User";
CREATE TRIGGER egg_ledger_insert AFTER INSERT ON "User"
  FOR EACH ROW EXECUTE FUNCTION public.log_egg_change();
DROP TRIGGER IF EXISTS egg_ledger_update ON "User";
CREATE TRIGGER egg_ledger_update AFTER UPDATE ON "User"
  FOR EACH ROW WHEN (OLD."coins" IS DISTINCT FROM NEW."coins") EXECUTE FUNCTION public.log_egg_change();

COMMIT;

-- Kiểm tra: phải thấy 2 trigger egg_ledger_insert và egg_ledger_update.
SELECT tgname FROM pg_trigger WHERE tgname LIKE 'egg_ledger%';

-- Hoàn tác khẩn cấp (giữ lại dữ liệu sổ):
--   DROP TRIGGER egg_ledger_insert ON "User"; DROP TRIGGER egg_ledger_update ON "User";
