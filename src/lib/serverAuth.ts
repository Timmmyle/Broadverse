import { timingSafeEqual } from "node:crypto";
import { createClient } from "@/lib/supabase/server";

function safeEqual(a: string, b: string) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

/** Chỉ các tài khoản có ID nằm trong biến ADMIN_USER_IDS (cách nhau bằng dấu phẩy) là admin. */
export async function isAdminRequest(): Promise<boolean> {
  const adminIds = (process.env.ADMIN_USER_IDS || "").split(",").map((id) => id.trim()).filter(Boolean);
  if (adminIds.length === 0) return false;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return !!user && adminIds.includes(user.id);
}

/** Thiếu CRON_SECRET thì luôn từ chối, không mở cửa cho tất cả như trước. */
export function isCronRequest(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  return !!secret && safeEqual(req.headers.get("authorization") || "", `Bearer ${secret}`);
}

/** Webhook SePay: chấp nhận Authorization (Apikey/Bearer) hoặc X-Secret-Key. */
export function isSepayRequest(req: Request): boolean {
  const token = process.env.SEPAY_WEBHOOK_TOKEN;
  if (!token) return false;
  const auth = req.headers.get("authorization") || "";
  return (
    safeEqual(auth, `Apikey ${token}`) ||
    safeEqual(auth, `Bearer ${token}`) ||
    safeEqual(req.headers.get("x-secret-key") || "", token)
  );
}
