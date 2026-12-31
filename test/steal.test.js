import test from "node:test";
import assert from "node:assert/strict";
import { successChance, rankFor, steal } from "../src/steal.js";

test("chance by wealth gap", () => {
  assert.equal(successChance(300, 300), 50);
  assert.equal(successChance(3000, 300), 25);
  assert.equal(successChance(300, 3000), 25);
  assert.ok(Math.abs(successChance(10000, 100) - 10) < 0.01);
});

test("ranks and attempts", () => {
  assert.equal(rankFor(0).attempts, 1);
  assert.equal(rankFor(5000).title, "إله الرامن");
  assert.equal(rankFor(5000).attempts, 20);
});

function fakeStore(inv) {
  return {
    all: async (u) => Object.entries(inv[u] ?? {}).map(([item_id, count]) => ({ item_id, count })),
    add: async (u, i, d) => { inv[u] ??= {}; inv[u][i] = (inv[u][i] ?? 0) + d; },
    stealAttemptsToday: async () => 0,
    recordStealAttempt: async () => {},
    protectedUntil: async () => 0,
    setProtection: async () => {},
  };
}

test("successful steal moves item", async () => {
  const inv = { a: { cookie: 300 }, b: { tea: 1, cookie: 250 } };
  const r = await steal({ store: fakeStore(inv), fromId: "a", toId: "b", itemId: "tea", today: "2026-12-31", random: () => 0 });
  assert.equal(r.success, true);
  assert.equal(inv.a.tea, 1);
  assert.equal(inv.b.tea, 0);
});

test("failed steal pays fine equal to price", async () => {
  const inv = { a: { cookie: 300 }, b: { tea: 1, cookie: 250 } };
  const r = await steal({ store: fakeStore(inv), fromId: "a", toId: "b", itemId: "tea", today: "2026-12-31", random: () => 0.99 });
  assert.equal(r.success, false);
  assert.equal(inv.a.cookie, 250);
  assert.equal(inv.b.cookie, 300);
});

test("cannot steal item pricier than own value", async () => {
  const inv = { a: { cookie: 60 }, b: { pretzel: 1 } };
  const r = await steal({ store: fakeStore(inv), fromId: "a", toId: "b", itemId: "pretzel", today: "2026-12-31" });
  assert.equal(r.ok, false);
});
