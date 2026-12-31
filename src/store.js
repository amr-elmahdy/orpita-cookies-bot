// Inventory stored in a Durable Object (SQLite-backed, free plan).
export class Inventory {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS inventory (user_id TEXT, item_id TEXT, count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, item_id))"
    );
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS daily (user_id TEXT PRIMARY KEY, streak INTEGER NOT NULL, last_claim TEXT NOT NULL)"
    );
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS ledger (user_id TEXT, item_id TEXT, delta INTEGER, at INTEGER)"
    );
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS payouts (week_start INTEGER PRIMARY KEY, done_at INTEGER)"
    );
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS stats (user_id TEXT PRIMARY KEY, gifts_given INTEGER NOT NULL DEFAULT 0, best_streak INTEGER NOT NULL DEFAULT 0)"
    );
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS steal_attempts (user_id TEXT, day TEXT, count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, day))"
    );
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS protection (user_id TEXT PRIMARY KEY, until INTEGER NOT NULL)"
    );
  }
  async getCount(userId, itemId) {
    const rows = [...this.sql.exec("SELECT count FROM inventory WHERE user_id=? AND item_id=?", userId, itemId)];
    return rows[0]?.count ?? 0;
  }
  async add(userId, itemId, delta, countWeekly = true) {
    this.sql.exec(
      "INSERT INTO inventory (user_id,item_id,count) VALUES (?,?,?) ON CONFLICT(user_id,item_id) DO UPDATE SET count=count+excluded.count",
      userId, itemId, delta
    );
    if (countWeekly) {
      this.sql.exec("INSERT INTO ledger (user_id,item_id,delta,at) VALUES (?,?,?,?)", userId, itemId, delta, Date.now());
    }
  }
  async ledgerBetween(start, end) {
    return [...this.sql.exec("SELECT user_id, item_id, delta FROM ledger WHERE at>=? AND at<?", start, end)];
  }
  async markPayout(weekStart) {
    const rows = [...this.sql.exec("SELECT week_start FROM payouts WHERE week_start=?", weekStart)];
    if (rows.length) return false;
    this.sql.exec("INSERT INTO payouts (week_start,done_at) VALUES (?,?)", weekStart, Date.now());
    return true;
  }
  async getDaily(userId) {
    const rows = [...this.sql.exec("SELECT streak, last_claim FROM daily WHERE user_id=?", userId)];
    return rows[0] ? { streak: rows[0].streak, lastClaim: rows[0].last_claim } : null;
  }
  async setDaily(userId, streak, lastClaim) {
    this.sql.exec(
      "INSERT INTO daily (user_id,streak,last_claim) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET streak=excluded.streak, last_claim=excluded.last_claim",
      userId, streak, lastClaim
    );
  }
  async bumpGift(userId) {
    this.sql.exec("INSERT INTO stats (user_id,gifts_given) VALUES (?,1) ON CONFLICT(user_id) DO UPDATE SET gifts_given=gifts_given+1", userId);
  }
  async bumpBestStreak(userId, streak) {
    this.sql.exec("INSERT INTO stats (user_id,best_streak) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET best_streak=MAX(best_streak,excluded.best_streak)", userId, streak);
  }
  async getStats(userId) {
    const rows = [...this.sql.exec("SELECT gifts_given, best_streak FROM stats WHERE user_id=?", userId)];
    return rows[0] ? { giftsGiven: rows[0].gifts_given, bestStreak: rows[0].best_streak } : { giftsGiven: 0, bestStreak: 0 };
  }
  async stealAttemptsToday(userId, day) {
    const rows = [...this.sql.exec("SELECT count FROM steal_attempts WHERE user_id=? AND day=?", userId, day)];
    return rows[0]?.count ?? 0;
  }
  async recordStealAttempt(userId, day) {
    this.sql.exec("INSERT INTO steal_attempts (user_id,day,count) VALUES (?,?,1) ON CONFLICT(user_id,day) DO UPDATE SET count=count+1", userId, day);
  }
  async protectedUntil(userId) {
    const rows = [...this.sql.exec("SELECT until FROM protection WHERE user_id=?", userId)];
    return rows[0]?.until ?? 0;
  }
  async setProtection(userId, until) {
    this.sql.exec("INSERT INTO protection (user_id,until) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET until=excluded.until", userId, until);
  }
  async all(userId) {
    return [...this.sql.exec("SELECT item_id, count FROM inventory WHERE user_id=? AND count>0", userId)];
  }
}

export function storeFromEnv(env) {
  const stub = env.INVENTORY.get(env.INVENTORY.idFromName("global"));
  return {
    getCount: (u, i) => stub.getCount(u, i),
    add: (u, i, d, w) => stub.add(u, i, d, w),
    ledgerBetween: (a, b) => stub.ledgerBetween(a, b),
    markPayout: (w) => stub.markPayout(w),
    bumpGift: (u) => stub.bumpGift(u),
    bumpBestStreak: (u, s) => stub.bumpBestStreak(u, s),
    getStats: (u) => stub.getStats(u),
    stealAttemptsToday: (u, d) => stub.stealAttemptsToday(u, d),
    recordStealAttempt: (u, d) => stub.recordStealAttempt(u, d),
    protectedUntil: (u) => stub.protectedUntil(u),
    setProtection: (u, t) => stub.setProtection(u, t),
    all: (u) => stub.all(u),
    getDaily: (u) => stub.getDaily(u),
    setDaily: (u, s, d) => stub.setDaily(u, s, d),
  };
}
