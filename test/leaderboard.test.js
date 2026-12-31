import test from "node:test";
import assert from "node:assert/strict";
import { rankWeekly, weekWindow, WEEKLY_REWARDS } from "../src/leaderboard.js";

test("weekly ranking by net value", () => {
  const ranked = rankWeekly([
    { user_id: "a", item_id: "cookie", delta: 5 },
    { user_id: "b", item_id: "milk", delta: 1 },
    { user_id: "a", item_id: "cookie", delta: -2 },
    { user_id: "c", item_id: "cookie", delta: -1 },
  ]);
  assert.deepEqual(ranked, [{ userId: "b", value: 10 }, { userId: "a", value: 3 }]);
});

test("week window is Thursday 21:00 Cairo", () => {
  // 2026-12-31 Thu 12:00 Cairo (10:00 UTC): week started Thu 2026-12-24 21:00 Cairo
  const w = weekWindow(new Date("2026-12-31T10:00:00Z"));
  assert.equal(new Date(w.start).toISOString(), "2026-12-24T19:00:00.000Z");
  assert.equal(w.end - w.start, 7 * 86400000);
  assert.equal(WEEKLY_REWARDS.length, 10);
});
