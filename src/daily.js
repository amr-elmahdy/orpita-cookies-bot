// Daily streak spec (agreed 2026-12-31): cookies only, Cairo calendar day,
// streak halves (floor) per missed day, max 6/day.
export function rewardForStreak(streak) {
  if (streak >= 80) return 6;
  if (streak >= 40) return 5;
  if (streak >= 20) return 4;
  if (streak >= 10) return 3;
  if (streak >= 5) return 2;
  return 1;
}

export function cairoDate(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(now);
}

const dayMs = 86400000;
export function daysBetween(a, b) {
  return Math.round((Date.parse(b) - Date.parse(a)) / dayMs);
}

// prev: { streak, lastClaim } | null. Returns result or { ok:false }.
export function claimDaily(prev, today) {
  if (prev?.lastClaim === today) return { ok: false, error: "⚠️ You already claimed today." };
  let streak = prev?.streak ?? 0;
  if (prev?.lastClaim) {
    const gap = daysBetween(prev.lastClaim, today);
    for (let missed = 1; missed < gap; missed++) streak = Math.floor(streak / 2);
  }
  streak += 1;
  return { ok: true, streak, cookies: rewardForStreak(streak), lastClaim: today };
}
