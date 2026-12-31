import test from "node:test";
import assert from "node:assert/strict";
import { grant } from "../src/grant.js";

function fakeStore() {
  let used = 0; const inv = {};
  return {
    grantUsedToday: async () => used,
    recordGrant: async (u, d, amt) => { used += amt; },
    add: async (u, i, n) => { inv[u] = (inv[u] ?? 0) + n; },
    inv,
  };
}
const HEAD = ["1440100178412437647"], LEADER = ["1440100877263441951"];

test("head can grant donut, leader cannot", async () => {
  const s = fakeStore();
  assert.equal((await grant({ store: s, fromId: "h", memberRoles: HEAD, toId: "x", itemId: "donut", reason: "great work", today: "2026-12-31" })).ok, true);
  assert.equal((await grant({ store: s, fromId: "l", memberRoles: LEADER, toId: "x", itemId: "donut", reason: "great", today: "2026-12-31" })).ok, false);
});

test("daily cap enforced", async () => {
  const s = fakeStore();
  await grant({ store: s, fromId: "h", memberRoles: HEAD, toId: "x", itemId: "pudding", reason: "win", today: "2026-12-31" });
  assert.equal((await grant({ store: s, fromId: "h", memberRoles: HEAD, toId: "x", itemId: "cookie", reason: "more", today: "2026-12-31" })).ok, false);
});
