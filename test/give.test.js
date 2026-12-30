import test from "node:test";
import assert from "node:assert/strict";
import { give } from "../src/give.js";

const memStore = (init = {}) => {
  const m = new Map(Object.entries(init));
  const k = (u, i) => `${u}:${i}`;
  return {
    getCount: async (u, i) => m.get(k(u, i)) ?? 0,
    add: async (u, i, d) => m.set(k(u, i), (m.get(k(u, i)) ?? 0) + d),
    m,
  };
};

test("give defaults to one cookie", async () => {
  const s = memStore({ "a:cookie": 3 });
  const r = await give({ store: s, fromId: "a", toId: "b" });
  assert.equal(r.ok, true);
  assert.equal(await s.getCount("a", "cookie"), 2);
  assert.equal(await s.getCount("b", "cookie"), 1);
});

test("give quantity of an item", async () => {
  const s = memStore({ "a:cake_slice": 5 });
  const r = await give({ store: s, fromId: "a", toId: "b", itemId: "cake_slice", quantity: 4 });
  assert.equal(r.ok, true);
  assert.equal(await s.getCount("b", "cake_slice"), 4);
});

test("warnings: no target, self, not enough", async () => {
  const s = memStore({ "a:cookie": 1 });
  assert.equal((await give({ store: s, fromId: "a" })).ok, false);
  assert.equal((await give({ store: s, fromId: "a", toId: "a" })).ok, false);
  assert.equal((await give({ store: s, fromId: "a", toId: "b", quantity: 4 })).ok, false);
});
