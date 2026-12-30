import { itemById } from "./items.js";

// Pure gift logic. store: { getCount(userId,itemId), add(userId,itemId,delta) }
export async function give({ store, fromId, toId, itemId = "cookie", quantity = 1 }) {
  if (!toId) return { ok: false, error: "⚠️ Mention who to give to." };
  if (toId === fromId) return { ok: false, error: "⚠️ You can't give to yourself." };
  const item = itemById(itemId);
  if (!item) return { ok: false, error: "⚠️ Unknown item." };
  if (!Number.isInteger(quantity) || quantity < 1)
    return { ok: false, error: "⚠️ Quantity must be a whole number of 1 or more." };
  const have = await store.getCount(fromId, itemId);
  if (have < quantity)
    return { ok: false, error: `⚠️ You only have ${have} ${item.emoji} ${item.name}.` };
  await store.add(fromId, itemId, -quantity);
  await store.add(toId, itemId, quantity);
  return { ok: true, item, quantity };
}

export function giveMessage(fromId, toId, item, quantity) {
  return `<@${fromId}> gave <@${toId}> ${quantity} ${item.emoji} ${item.name}!`;
}
