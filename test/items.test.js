import test from "node:test";
import assert from "node:assert/strict";
import { ITEMS, itemById } from "../src/items.js";

test("ladder values are ascending by tier", () => {
  const values = [...new Set(ITEMS.map((i) => i.value))];
  assert.deepEqual(values, [1, 10, 50, 100, 250, 500, 1000, 2500, 5000, 10000]);
});

test("birthday items keep their agreed values", () => {
  assert.equal(itemById("cupcake").value, 50);
  assert.equal(itemById("cake_slice").value, 100);
});
