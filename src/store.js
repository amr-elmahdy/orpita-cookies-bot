import { DurableObject } from "cloudflare:workers";
// Inventory stored in a Durable Object (SQLite-backed, free plan).
export class Inventory extends DurableObject {
  constructor(ctx, env) { super(ctx, env); const state = ctx;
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
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS birthdays (user_id TEXT PRIMARY KEY, month_day TEXT NOT NULL)"
    );
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS collections (user_id TEXT, year TEXT, total INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, year))"
    );
  }
  async getActivity(userId) {
    try {
      const rows = [...this.sql.exec("SELECT messages, last_at FROM activity WHERE user_id=?", userId)];
      return rows[0] ?? { messages: 0, last_at: 0 };
    } catch { return { messages: 0, last_at: 0 }; }
  }
  async resetUser(userId) {
    for (const t of ["inventory","daily","ledger","stats","steal_attempts","protection","collections","grants"]) {
      try { this.sql.exec(`DELETE FROM ${t} WHERE user_id=?`, userId); } catch {}
    }
  }
  async wipeAll() {
    for (const t of ["inventory","daily","ledger","payouts","stats","steal_attempts","protection","birthdays","collections","pinned_birthdays","activity","claims","reaction_counts","drop_state","grants"]) {
      try { this.sql.exec(`DELETE FROM ${t}`); } catch {}
    }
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
  async setBirthday(userId, monthDay) {
    this.sql.exec("INSERT INTO birthdays (user_id,month_day) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET month_day=excluded.month_day", userId, monthDay);
  }
  async getBirthday(userId) {
    const rows = [...this.sql.exec("SELECT month_day FROM birthdays WHERE user_id=?", userId)];
    return rows[0]?.month_day ?? null;
  }
  async addCollection(userId, year, amount) {
    this.sql.exec("INSERT INTO collections (user_id,year,total) VALUES (?,?,?) ON CONFLICT(user_id,year) DO UPDATE SET total=total+excluded.total", userId, year, amount);
    return this.getCollection(userId, year);
  }
  async getCollection(userId, year) {
    const rows = [...this.sql.exec("SELECT total FROM collections WHERE user_id=? AND year=?", userId, year)];
    return rows[0]?.total ?? 0;
  }
  async clearCollection(userId, year) {
    this.sql.exec("DELETE FROM collections WHERE user_id=? AND year=?", userId, year);
  }
  async allCollections() {
    return [...this.sql.exec("SELECT c.user_id, c.year, c.total, b.month_day FROM collections c JOIN birthdays b ON b.user_id=c.user_id")];
  }
  async allBirthdays() {
    return [...this.sql.exec("SELECT user_id, month_day FROM birthdays")];
  }
  async setPinnedBirthday(userId, messageId) {
    this.sql.exec("CREATE TABLE IF NOT EXISTS pinned_birthdays (user_id TEXT PRIMARY KEY, message_id TEXT)");
    this.sql.exec("INSERT INTO pinned_birthdays (user_id,message_id) VALUES (?,?) ON CONFLICT(user_id) DO UPDATE SET message_id=excluded.message_id", userId, messageId);
  }
  async countMessage(userId) {
    this.sql.exec("CREATE TABLE IF NOT EXISTS activity (user_id TEXT PRIMARY KEY, messages INTEGER NOT NULL DEFAULT 0, last_at INTEGER)");
    this.sql.exec("INSERT INTO activity (user_id,messages,last_at) VALUES (?,1,?) ON CONFLICT(user_id) DO UPDATE SET messages=messages+1,last_at=excluded.last_at", userId, Date.now());
    return [...this.sql.exec("SELECT messages FROM activity WHERE user_id=?", userId)][0].messages;
  }
  async claimOnce(userId, key) {
    this.sql.exec("CREATE TABLE IF NOT EXISTS claims (user_id TEXT, key TEXT, PRIMARY KEY (user_id,key))");
    const before = [...this.sql.exec("SELECT 1 FROM claims WHERE user_id=? AND key=?", userId, key)].length;
    if (before) return false;
    this.sql.exec("INSERT INTO claims (user_id,key) VALUES (?,?)", userId, key);
    return true;
  }
  async claimDaily(userId, key) {
    const day = new Date().toISOString().slice(0, 10);
    return this.claimOnce(userId, `${key}:${day}`);
  }
  async countReaction(messageId) {
    this.sql.exec("CREATE TABLE IF NOT EXISTS reaction_counts (message_id TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0)");
    this.sql.exec("INSERT INTO reaction_counts (message_id,count) VALUES (?,1) ON CONFLICT(message_id) DO UPDATE SET count=count+1", messageId);
    return [...this.sql.exec("SELECT count FROM reaction_counts WHERE message_id=?", messageId)][0].count;
  }
  async dropTick() {
    this.sql.exec("CREATE TABLE IF NOT EXISTS drop_state (id INTEGER PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0, next_at INTEGER NOT NULL DEFAULT 300)");
    this.sql.exec("INSERT OR IGNORE INTO drop_state (id,count,next_at) VALUES (1,0,?)", 200 + Math.floor(Math.random() * 301));
    this.sql.exec("UPDATE drop_state SET count=count+1 WHERE id=1");
    const row = [...this.sql.exec("SELECT count,next_at FROM drop_state WHERE id=1")][0];
    if (row.count >= row.next_at) {
      this.sql.exec("UPDATE drop_state SET count=0,next_at=? WHERE id=1", 200 + Math.floor(Math.random() * 301));
      return true;
    }
    return false;
  }
  async grantUsedToday(userId, day) {
    this.sql.exec("CREATE TABLE IF NOT EXISTS grants (user_id TEXT, day TEXT, total INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id,day))");
    return [...this.sql.exec("SELECT total FROM grants WHERE user_id=? AND day=?", userId, day)][0]?.total ?? 0;
  }
  async recordGrant(userId, day, amount) {
    this.sql.exec("INSERT INTO grants (user_id,day,total) VALUES (?,?,?) ON CONFLICT(user_id,day) DO UPDATE SET total=total+excluded.total", userId, day, amount);
  }
  async all(userId) {
    return [...this.sql.exec("SELECT item_id, count FROM inventory WHERE user_id=? AND count>0", userId)];
  }
}

export function storeFromEnv(env) {
  const stub = env.INVENTORY.get(env.INVENTORY.idFromName("global"));
  return {
    getCount: (u, i) => stub.getCount(u, i),
    wipeAll: () => stub.wipeAll(),
    getActivity: (u) => stub.getActivity(u),
    resetUser: (u) => stub.resetUser(u),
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
    setBirthday: (u, m) => stub.setBirthday(u, m),
    getBirthday: (u) => stub.getBirthday(u),
    addCollection: (u, y, a) => stub.addCollection(u, y, a),
    getCollection: (u, y) => stub.getCollection(u, y),
    clearCollection: (u, y) => stub.clearCollection(u, y),
    allCollections: () => stub.allCollections(),
    allBirthdays: () => stub.allBirthdays(),
    dropTick: () => stub.dropTick(),
    claimOnce: (u, k) => stub.claimOnce(u, k),
    grantUsedToday: (u, d) => stub.grantUsedToday(u, d),
    recordGrant: (u, d, a) => stub.recordGrant(u, d, a),
    setPinnedBirthday: (u, m) => stub.setPinnedBirthday(u, m),
    all: (u) => stub.all(u),
    getDaily: (u) => stub.getDaily(u),
    setDaily: (u, s, d) => stub.setDaily(u, s, d),
  };
}
