import { itemById } from "./items.js";

// Board grants (agreed 2026-12-31): not from personal balance, daily caps
// by role, exclusive items above Pretzel only from Head/Founder.
export const GRANT_ROLES = [
  { roleId: "1373661363552915486", name: "Founder", dailyCap: Infinity, maxItemValue: Infinity },
  { roleId: "1440100178412437647", name: "Head", dailyCap: 1000, maxItemValue: 1000 },
  { roleId: "1440100711949140030", name: "Vice Head", dailyCap: 250, maxItemValue: 250 },
  { roleId: "1440100877263441951", name: "Leader", dailyCap: 100, maxItemValue: 100 },
];

export async function grant({ store, fromId, memberRoles, toId, itemId, quantity = 1, reason, today }) {
  const tier = GRANT_ROLES.find((r) => memberRoles.includes(r.roleId));
  if (!tier) return { ok: false, error: "⚠️ Only board members can grant rewards." };
  const item = itemById(itemId);
  if (!item || item.birthday) return { ok: false, error: "⚠️ That item can't be granted." };
  if (!reason?.trim()) return { ok: false, error: "⚠️ A reason is required." };
  if (item.value > tier.maxItemValue) return { ok: false, error: `⚠️ ${tier.name} can grant up to ${tier.maxItemValue} value items.` };
  const total = item.value * quantity;
  const used = await store.grantUsedToday(fromId, today);
  if (used + total > tier.dailyCap) return { ok: false, error: `⚠️ Daily cap reached (${used}/${tier.dailyCap}).` };
  await store.recordGrant(fromId, today, total);
  await store.add(toId, itemId, quantity, true);
  return { ok: true, item, quantity, tier, reason };
}

export async function deduct({ store, memberRoles, toId, itemId, quantity = 1, reason }) {
  const tier = GRANT_ROLES.find((r) => memberRoles.includes(r.roleId));
  if (!tier) return { ok: false, error: "⚠️ Only board members can deduct." };
  const item = itemById(itemId);
  if (!item) return { ok: false, error: "⚠️ Unknown item." };
  if (!reason?.trim()) return { ok: false, error: "⚠️ A reason is required." };
  const have = await store.getCount(toId, itemId);
  const take = Math.min(have, quantity);
  if (take <= 0) return { ok: false, error: "⚠️ They don't have that item." };
  await store.add(toId, itemId, -take, false);
  return { ok: true, item, quantity: take, tier, reason };
}
