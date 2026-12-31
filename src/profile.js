import { ITEMS, itemById } from "./items.js";

import { rankFor } from "./steal.js";
export const titleFor = (value) => rankFor(value).title;

export function profileEmbed({ userId, username, avatarUrl, inventory, streak, bestStreak, giftsGiven, weeklyRank, weeklyValue }) {
  const rows = inventory.filter((r) => r.count > 0)
    .map((r) => ({ item: itemById(r.item_id), count: r.count }))
    .filter((r) => r.item)
    .sort((a, b) => a.item.value - b.item.value);
  const value = rows.reduce((s, r) => s + r.item.value * r.count, 0);
  const rarest = rows.length ? rows[rows.length - 1].item : null;
  return {
    title: `🦑 ${username} — ${titleFor(value)}`,
    description: `القيمة الكلية: **${value.toLocaleString("en-US")}**`,
    color: 0x8b5cf6,
    thumbnail: avatarUrl ? { url: avatarUrl } : undefined,
    fields: [
      { name: "الستريك", value: `${streak} يوم (الأحسن ${bestStreak})`, inline: true },
      { name: "الترتيب الأسبوعي", value: weeklyRank ? `#${weeklyRank} — ${weeklyValue} الأسبوع ده` : "لسه ما دخلش الترتيب", inline: true },
      { name: "الهدايا اللي اداها", value: `${giftsGiven} هدية`, inline: true },
      { name: "أندر أيتم", value: rarest ? `${rarest.emoji} ${rarest.name}` : "لسه فاضي", inline: true },
      { name: "المخزون", value: rows.length ? rows.map((r) => `${r.item.emoji}×${r.count}`).join(" · ") : "لسه فاضي" },
    ],
  };
}
