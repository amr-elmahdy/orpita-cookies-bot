import test from "node:test";
import assert from "node:assert/strict";
import { isCollectionDay, contribute, settleCollection } from "../src/birthday.js";

test("collection day is day before and birthday", () => {
  assert.equal(isCollectionDay("07-15", "2026-07-14"), true);
  assert.equal(isCollectionDay("07-15", "2026-07-15"), true);
  assert.equal(isCollectionDay("07-15", "2026-07-13"), false);
});

function fakeStore(inv, collections = {}) {
  return {
    all: async (u) => Object.entries(inv[u] ?? {}).map(([item_id, count]) => ({ item_id, count })),
    add: async (u, i, d) => { inv[u] ??= {}; inv[u][i] = (inv[u][i] ?? 0) + d; },
    getBirthday: async () => "07-15",
    addCollection: async (u, y, amt) => { collections[u] = (collections[u] ?? 0) + amt; return collections[u]; },
    getCollection: async (u) => collections[u] ?? 0,
    clearCollection: async (u) => { delete collections[u]; },
  };
}

test("contribute and incomplete settle pays 10%", async () => {
  const inv = { a: { cookie: 200 }, b: {} };
  const collections = {};
  const store = fakeStore(inv, collections);
  const r = await contribute({ store, fromId: "a", toId: "b", itemId: "cake_slice", today: "2026-07-14" });
  assert.equal(r.total, 100);
  const s = await settleCollection({ store, userId: "b", year: "2026" });
  assert.deepEqual(s, { cake: false, total: 100, payout: 10, eaten: 90 });
  assert.equal(inv.b.cookie, 10);
});

test("complete collection gives cake", async () => {
  const inv = { b: {} };
  const store = fakeStore(inv, { b: 1000 });
  const s = await settleCollection({ store, userId: "b", year: "2026" });
  assert.equal(s.cake, true);
  assert.equal(inv.b.birthday_cake, 1);
});
