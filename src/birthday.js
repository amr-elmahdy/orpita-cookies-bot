import { payCookies } from "./steal.js";

// Birthday collection (agreed 2026-12-31): day before the birthday, members
// buy Cupcakes (50) or Cake Slices (100) toward 1000. Complete = Birthday
// Cake. Incomplete = celebrant gets 10% of collected, squid eats the rest.
// Eligibility (300 msgs/30d + active last 2 weeks) needs message counting
// via the persistent gateway; until then it is not enforced.
export const GOAL = 1000;
export const CONTRIBUTIONS = { cupcake: 50, cake_slice: 100 };

export function isCollectionDay(birthday, today) {
  // birthday: "MM-DD", today: "YYYY-MM-DD" Cairo. Collection opens day before.
  const [m, d] = birthday.split("-").map(Number);
  const year = Number(today.slice(0, 4));
  const bday = Date.UTC(year, m - 1, d);
  const t = Date.parse(today);
  return t === bday - 86400000 || t === bday;
}

export async function contribute({ store, fromId, toId, itemId, today }) {
  const amount = CONTRIBUTIONS[itemId];
  if (!amount) return { ok: false, error: "⚠️ Choose Cupcake or Cake Slice." };
  if (fromId === toId) return { ok: false, error: "⚠️ You can't contribute to your own cake." };
  const birthday = await store.getBirthday(toId);
  if (!birthday) return { ok: false, error: "⚠️ They haven't set their birthday." };
  if (!isCollectionDay(birthday, today)) return { ok: false, error: "⚠️ Collection opens the day before their birthday." };
  const paid = await payCookies(store, fromId, amount);
  if (!paid) return { ok: false, error: `⚠️ You need ${amount} value to contribute.` };
  const total = await store.addCollection(toId, today.slice(0, 4), amount);
  return { ok: true, amount, total, goal: GOAL, complete: total >= GOAL };
}

export async function settleCollection({ store, userId, year }) {
  const total = await store.getCollection(userId, year);
  if (!total) return null;
  await store.clearCollection(userId, year);
  if (total >= GOAL) {
    await store.add(userId, "birthday_cake", 1, false);
    return { cake: true, total };
  }
  const payout = Math.floor(total * 0.1);
  if (payout > 0) await store.add(userId, "cookie", payout, false);
  return { cake: false, total, payout, eaten: total - payout };
}

export function collectionEmbed(userId, total) {
  const filled = Math.min(10, Math.floor(total / 100));
  const bar = "█".repeat(filled) + "░".repeat(10 - filled);
  return {
    title: "🎂 Birthday Cake Collection",
    description: `Collecting for <@${userId}>\n${bar} **${total}/${GOAL}**${total >= GOAL ? "\n🎉 COMPLETE!" : ""}`,
    color: 0xec4899,
  };
}
export function collectionButtons(userId) {
  return [{ type: 1, components: [
    { type: 2, style: 1, label: "🧁 Cupcake — 50", custom_id: `birthday:cupcake:${userId}` },
    { type: 2, style: 3, label: "🍰 Cake Slice — 100", custom_id: `birthday:cake_slice:${userId}` },
  ]}];
}
