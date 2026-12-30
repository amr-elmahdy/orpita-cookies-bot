import test from "node:test";
import assert from "node:assert/strict";
import { pong } from "../src/index.js";

test("pong format", () => {
  assert.equal(pong(1000, 1042), "🏓 Pong! : 42ms");
});
