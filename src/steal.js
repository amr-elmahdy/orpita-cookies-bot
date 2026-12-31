import { itemById } from "./items.js";

// Steal design (agreed 2026-12-31): choose the item, success by log wealth
// gap (exponent 2), fine equals item price, attempts/day by rank,
// victim protected 48h after a successful steal, stealable up to Pretzel.
export const RANKS = [
  { min: 5000, title: "إله الرامن", attempts: 20 },
  { min: 2500, title: "أسطورة العسل", attempts: 17 },
  { min: 1000, title: "سلطان الدونات", attempts: 14 },
  { min: 500, title: "ملك البريتزل", attempts: 11 },
  { min: 250, title: "صاحب القهوة", attempts: 8 },
  { min: 100, title: "تاجر الشاي", attempts: 6 },
  { min: 50, title: "بائع الشاي", attempts: 4 },
  { min: 25, title: "صياد كوكيز", attempts: 3 },
  { min: 10, title: "متسول كوكيز", attempts: 2 },
  { min: 0, title: "جعان", attempts: 1 },
];
export const rankFor = (value) => RANKS.find((r) => value >= r.min);

export function successChance(myValue, victimValue) {
  const ratio = Math.max(myValue, 1) / Math.max(victimValue, 1);
  return 50 / (1 + Math.abs(Math.log10(ratio)) ** 2);
}

export function inventoryValue(rows) {
  return rows.reduce((s, r) => s + (itemById(r.item_id)?.value ?? 0) * r.count, 0);
}

// Pay `amount` cookies from inventory, breaking larger items if needed.
export async function payCookies(store, userId, amount) {
  let remaining = amount;
  const rows = (await store.all(userId))
    .map((r) => ({ item: itemById(r.item_id), count: r.count }))
    .filter((r) => r.item && !r.item.birthday)
    .sort((a, b) => a.item.value - b.item.value);
  for (const { item, count } of rows) {
    if (remaining <= 0) break;
    const use = Math.min(count, Math.ceil(remaining / item.value));
    await store.add(userId, item.id, -use, false);
    const paid = use * item.value;
    if (paid > remaining) await store.add(userId, "cookie", paid - remaining, false);
    remaining -= paid;
  }
  return remaining <= 0;
}

export async function steal({ store, fromId, toId, itemId, today, now = Date.now(), random = Math.random }) {
  const item = itemById(itemId);
  if (fromId === toId) return { ok: false, error: "⚠️ You can't steal from yourself." };
  if (!item || item.birthday || item.value > 250) return { ok: false, error: "⚠️ That item can't be stolen." };
  const [myInv, vicInv] = await Promise.all([store.all(fromId), store.all(toId)]);
  const myValue = inventoryValue(myInv);
  const vicValue = inventoryValue(vicInv);
  if (vicValue <= 0) return { ok: false, error: "⚠️ They have nothing to steal." };
  if (myValue < item.value) return { ok: false, error: `⚠️ Your value (${myValue}) is less than the item price (${item.value}).` };
  const vicCount = vicInv.find((r) => r.item_id === itemId)?.count ?? 0;
  if (vicCount < 1) return { ok: false, error: `⚠️ They don't have ${item.emoji} ${item.name}.` };
  const rank = rankFor(myValue);
  const used = await store.stealAttemptsToday(fromId, today);
  if (used >= rank.attempts) return { ok: false, error: `⚠️ No attempts left today (${rank.attempts}/${rank.attempts}).` };
  const protectedUntil = await store.protectedUntil(toId);
  if (protectedUntil > now) return { ok: false, error: "⚠️ They're protected after a recent steal." };
  await store.recordStealAttempt(fromId, today);
  const chance = successChance(myValue, vicValue);
  if (random() * 100 < chance) {
    await store.add(toId, itemId, -1, false);
    await store.add(fromId, itemId, 1, false);
    await store.setProtection(toId, now + 48 * 3600000);
    return { ok: true, success: true, item, chance };
  }
  await payCookies(store, fromId, item.value);
  await store.add(toId, "cookie", item.value, false);
  return { ok: true, success: false, item, chance, fine: item.value };
}
