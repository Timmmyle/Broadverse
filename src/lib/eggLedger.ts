/** Lý do hiện trong bảng EggLedger. Bảng do trigger của database ghi (xem prisma/sql/03). */
export type EggReason =
  | "MATCH" | "BAU_CUA" | "REFUND" | "DAILY" | "MISSION" | "PARTY_MISSION" | "ACHIEVEMENT"
  | "SIGNUP_BONUS" | "DISCORD" | "REFERRAL" | "RENJU" | "BOX" | "SHOP" | "GIFT" | "PREMIUM" | "STREAK_FREEZE";

/**
 * Gắn lý do cho mọi thay đổi Trứng trong transaction này. Chỉ có tác dụng đến hết transaction.
 * Quên gọi thì sổ vẫn ghi đủ số lượng, chỉ là lý do hiện "UNKNOWN".
 */
export async function setEggReason(
  tx: { $queryRaw: (query: TemplateStringsArray, ...values: unknown[]) => PromiseLike<unknown> },
  reason: EggReason,
  ref = ""
) {
  await tx.$queryRaw`SELECT set_config('app.egg_reason', ${reason}, true), set_config('app.egg_ref', ${ref}, true)`;
}
