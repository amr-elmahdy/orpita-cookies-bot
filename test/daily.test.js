import test from "node:test";
import assert from "node:assert/strict";
import { claimDaily, rewardForStreak } from "../src/daily.js";

test("reward table", () => {
  assert.equal(rewardForStreak(1), 1);
  assert.equal(rewardForStreak(5), 2);
  assert.equal(rewardForStreak(10), 3);
  assert.equal(rewardForStreak(20), 4);
  assert.equal(rewardForStreak(40), 5);
  assert.equal(rewardForStreak(80), 6);
  assert.equal(rewardForStreak(500), 6);
});

test("first claim and duplicate", () => {
  const r = claimDaily(null, "2026-12-31");
  assert.deepEqual(r, { ok: true, streak: 1, cookies: 1, lastClaim: "2026-12-31" });
  assert.equal(claimDaily(r, "2026-12-31").ok, false);
});

test("consecutive day increments", () => {
  const r = claimDaily({ streak: 4, lastClaim: "2026-12-30" }, "2026-12-31");
  assert.equal(r.streak, 5);
  assert.equal(r.cookies, 2);
});

test("missed days halve streak each", () => {
  const one = claimDaily({ streak: 70, lastClaim: "2026-12-29" }, "2026-12-31");
  assert.equal(one.streak, 36); // 70 -> 35, +1 claim
  const two = claimDaily({ streak: 70, lastClaim: "2026-12-28" }, "2026-12-31");
  assert.equal(two.streak, 18); // 70 -> 35 -> 17, +1
});
