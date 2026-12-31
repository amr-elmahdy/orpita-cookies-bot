import test from "node:test";
import assert from "node:assert/strict";
import { pong } from "../src/pong.js";

test("pong format", () => {
  assert.equal(pong(1000, 1042.34), "🏓 Pong! : 42.3ms");
});
