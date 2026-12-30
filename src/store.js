// Inventory stored in a Durable Object (SQLite-backed, free plan).
export class Inventory {
  constructor(state) {
    this.sql = state.storage.sql;
    this.sql.exec(
      "CREATE TABLE IF NOT EXISTS inventory (user_id TEXT, item_id TEXT, count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, item_id))"
    );
  }
  async getCount(userId, itemId) {
    const rows = [...this.sql.exec("SELECT count FROM inventory WHERE user_id=? AND item_id=?", userId, itemId)];
    return rows[0]?.count ?? 0;
  }
  async add(userId, itemId, delta) {
    this.sql.exec(
      "INSERT INTO inventory (user_id,item_id,count) VALUES (?,?,?) ON CONFLICT(user_id,item_id) DO UPDATE SET count=count+excluded.count",
      userId, itemId, delta
    );
  }
  async all(userId) {
    return [...this.sql.exec("SELECT item_id, count FROM inventory WHERE user_id=? AND count>0", userId)];
  }
}

export function storeFromEnv(env) {
  const stub = env.INVENTORY.get(env.INVENTORY.idFromName("global"));
  return {
    getCount: (u, i) => stub.getCount(u, i),
    add: (u, i, d) => stub.add(u, i, d),
    all: (u) => stub.all(u),
  };
}
