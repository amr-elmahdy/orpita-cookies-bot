import test from "node:test";
import assert from "node:assert/strict";
import { craft, sell } from "../src/shop.js";

function fakeStore(inv) {
  return {
    getCount: async (u, i) => inv[i] ?? 0,
    add: async (u, i, d) => { inv[i] = (inv[i] ?? 0) + d; },
  };
}

test("craft milk costs 11 cookies", async () => {
  const inv = { cookie: 20 };
  const r = await craft({ store: fakeStore(inv), userId: "a", itemId: "milk" });
  assert.equal(r.ok, true);
  assert.deepEqual(inv, { cookie: 9, milk: 1 });
});

test("craft pretzel needs coffee, milk, tax", async () => {
  const inv = { coffee: 2, milk: 1, cookie: 25 };
  const r = await craft({ store: fakeStore(inv), userId: "a", itemId: "pretzel" });
  assert.equal(r.ok, true);
  assert.equal(inv.pretzel, 1);
});

test("cannot craft donut, cannot sell birthday", async () => {
  assert.equal((await craft({ store: fakeStore({}), userId: "a", itemId: "donut" })).ok, false);
  assert.equal((await sell({ store: fakeStore({ cupcake: 1 }), userId: "a", itemId: "cupcake" })).ok, false);
});

test("sell returns full value in cookies", async () => {
  const inv = { tea: 2, cookie: 0 };
  const r = await sell({ store: fakeStore(inv), userId: "a", itemId: "tea", quantity: 2 });
  assert.equal(r.cookies, 100);
  assert.equal(inv.cookie, 100);
});
