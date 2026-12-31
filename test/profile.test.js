import test from "node:test";
import assert from "node:assert/strict";
import { titleFor, profileEmbed } from "../src/profile.js";

test("titles by value", () => {
  assert.equal(titleFor(0), "جعان");
  assert.equal(titleFor(50), "صياد كوكيز");
  assert.equal(titleFor(1250), "ملك البريتزل");
  assert.equal(titleFor(10000), "إله الرامن");
});

test("embed value and rarest", () => {
  const e = profileEmbed({ userId: "1", username: "Amr", inventory: [
    { item_id: "cookie", count: 40 }, { item_id: "coffee", count: 2 },
  ], streak: 23, bestStreak: 41, giftsGiven: 37, weeklyRank: 3, weeklyValue: 85 });
  assert.match(e.description, /240/);
  assert.match(e.fields[3].value, /Coffee/);
});
