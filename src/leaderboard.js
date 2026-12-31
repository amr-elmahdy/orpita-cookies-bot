import { itemById } from "./items.js";

// Weekly leaderboard: net value gained this week.
// Week runs Thursday 21:00 Cairo to Thursday 21:00 Cairo; rewards then.
export const WEEKLY_REWARDS = [
  { item: "tea", count: 1 }, { item: "milk", count: 3 }, { item: "milk", count: 1 },
  { item: "cookie", count: 5 }, { item: "cookie", count: 5 },
  { item: "cookie", count: 3 }, { item: "cookie", count: 3 }, { item: "cookie", count: 3 },
  { item: "cookie", count: 3 }, { item: "cookie", count: 3 },
];

function cairoParts(now) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit",
    weekday: "short", hour: "2-digit", hourCycle: "h23",
  }).formatToParts(now);
  return Object.fromEntries(parts.map((p) => [p.type, p.value]));
}

// Returns { start, end } as epoch ms for the current week window.
export function weekWindow(now = new Date()) {
  const p = cairoParts(now);
  const dow = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[p.weekday];
  let daysBack = (dow - 4 + 7) % 7;
  if (daysBack === 0 && Number(p.hour) < 21) daysBack = 7;
  const startDate = new Date(Date.parse(`${p.year}-${p.month}-${p.day}`) - daysBack * 86400000);
  // 21:00 Cairo is 19:00 UTC in winter, 18:00 UTC in summer; use offset from now.
  const offsetMs = Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:00:00Z`) - now.getTime();
  const start = startDate.getTime() + 21 * 3600000 - offsetMs;
  return { start, end: start + 7 * 86400000 };
}

export function isPayoutTime(now = new Date()) {
  const p = cairoParts(now);
  return p.weekday === "Thu" && Number(p.hour) === 21;
}

export function rankWeekly(rows) {
  // rows: { user_id, item_id, delta }
  const totals = new Map();
  for (const r of rows) {
    const v = (itemById(r.item_id)?.value ?? 0) * r.delta;
    totals.set(r.user_id, (totals.get(r.user_id) ?? 0) + v);
  }
  return [...totals.entries()]
    .map(([userId, value]) => ({ userId, value }))
    .filter((e) => e.value > 0)
    .sort((a, b) => b.value - a.value);
}

export function leaderboardMessage(ranked, meId) {
  if (!ranked.length) return "🏆 Weekly Leaderboard\nNobody earned anything this week yet.";
  const medals = ["🥇", "🥈", "🥉"];
  const lines = ranked.slice(0, 10).map((e, i) => `${medals[i] ?? `${i + 1}.`} <@${e.userId}> — ${e.value}`);
  const myIdx = ranked.findIndex((e) => e.userId === meId);
  if (myIdx >= 10) lines.push(`…\n${myIdx + 1}. <@${meId}> — ${ranked[myIdx].value}`);
  return `🏆 Weekly Leaderboard\n${lines.join("\n")}`;
}
