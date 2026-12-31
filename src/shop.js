import { itemById } from "./items.js";

// Crafting recipes (agreed 2026-12-31): craftable up to Pretzel,
// 10% tax paid in cookies. Selling returns full value in cookies, no tax.
export const RECIPES = {
  milk: { ingredients: { cookie: 10 }, tax: 1 },
  tea: { ingredients: { milk: 5 }, tax: 5 },
  coffee: { ingredients: { tea: 2 }, tax: 10 },
  pretzel: { ingredients: { coffee: 2, milk: 1 }, tax: 25 },
};

export async function craft({ store, userId, itemId, quantity = 1 }) {
  const recipe = RECIPES[itemId];
  if (!recipe) return { ok: false, error: "⚠️ That item can't be crafted." };
  const need = { ...recipe.ingredients };
  need.cookie = (need.cookie ?? 0) + recipe.tax;
  for (const [id, n] of Object.entries(need)) {
    const have = await store.getCount(userId, id);
    if (have < n * quantity) {
      const it = itemById(id);
      return { ok: false, error: `⚠️ You need ${n * quantity} ${it.emoji} ${it.name}, you have ${have}.` };
    }
  }
  for (const [id, n] of Object.entries(need)) await store.add(userId, id, -n * quantity, false);
  await store.add(userId, itemId, quantity, false);
  return { ok: true, item: itemById(itemId), quantity };
}

export async function sell({ store, userId, itemId, quantity = 1 }) {
  const item = itemById(itemId);
  if (!item || item.birthday) return { ok: false, error: "⚠️ That item can't be sold." };
  if (itemId === "cookie") return { ok: false, error: "⚠️ Cookies are already cookies." };
  const have = await store.getCount(userId, itemId);
  if (have < quantity) return { ok: false, error: `⚠️ You have ${have} ${item.emoji} ${item.name}.` };
  await store.add(userId, itemId, -quantity, false);
  await store.add(userId, "cookie", item.value * quantity, false);
  return { ok: true, item, quantity, cookies: item.value * quantity };
}

export function shopMessage() {
  const lines = Object.entries(RECIPES).map(([id, r]) => {
    const it = itemById(id);
    const ing = Object.entries(r.ingredients).map(([i, n]) => `${n} ${itemById(i).emoji}`).join(" + ");
    return `${it.emoji} ${it.name} = ${ing} + ${r.tax} 🍪 tax`;
  });
  return `🛒 Shop\n${lines.join("\n")}\nSell any item for its full value in 🍪, no tax.`;
}
