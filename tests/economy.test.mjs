import test from "node:test";
import assert from "node:assert/strict";
import { parseWager, winnerPayout, drawPayout, splitWerewolfPot } from "../src/lib/economy.ts";

test("chỉ nhận các mức cược cho phép", () => {
  for (const wager of [0, 10, 50, 100]) assert.equal(parseWager("CARO", wager), wager);
  for (const wager of [-10, 7, 10.5, 1e9, "abc", NaN, Infinity]) assert.equal(parseWager("CARO", wager), null);
  assert.equal(parseWager("BAU_CUA", 999999), 999999);
  assert.equal(parseWager("O_AN_QUAN", 100), 0);
});

test("trận hai người không tạo thêm Trứng", () => {
  const room = { wager: 50, playerOId: "human" };
  assert.equal(winnerPayout(room), 100);
  assert.equal(drawPayout(room) * 2, 100);
});

test("thắng bot chỉ được hoàn cược", () => {
  assert.equal(winnerPayout({ wager: 100, playerOId: "bot" }), 100);
});

test("hũ Ma Sói không bao giờ trả quá số đã góp", () => {
  for (const winners of [[], ["a"], ["a", "b"], ["a", "b", "c"]]) {
    const total = Object.values(splitWerewolfPot(50, 4, winners)).reduce((sum, share) => sum + share, 0);
    assert.ok(total <= 200);
  }
  assert.deepEqual(splitWerewolfPot(0, 4, ["a"]), {});
});
