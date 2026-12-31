import { squid } from "./personality.js";
import { DurableObject } from "cloudflare:workers";
// Persistent Discord gateway in a Durable Object (approved architecture).
// Rewards: 50 msgs = 1 cookie (DM), showcase attachment = Milk once/day,
// reactions on a message: 10 = Milk, 25 = Tea (once per message),
// first introduce-yourself = 50 cookies + public encouragement,
// welcome on join. Message counts feed birthday eligibility.
export const CHANNELS = {
  welcome: "1399849245644947589",
  introduce: "1587673250576728144",
  announcements: "1588057293155598460",
};
const INTENTS = 1 | 2 | 512 | 1024 | 32768;

export class Gateway extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.ctx = ctx; this.env = env; this.ws = null; this.seq = null; this.hb = null; }
  async fetch() { await this.connect(); return new Response("gateway"); }
  async alarm() { if (!this.ws) await this.connect(); }
  store() {
    const stub = this.env.INVENTORY.get(this.env.INVENTORY.idFromName("global"));
    return stub;
  }
  async api(path, body) {
    return fetch(`https://discord.com/api/v10${path}`, {
      method: "POST",
      headers: { Authorization: `Bot ${this.env.DISCORD_BOT_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => r.json()).catch(() => null);
  }
  async dm(userId, content) {
    const ch = await this.api("/users/@me/channels", { recipient_id: userId });
    if (ch?.id) await this.api(`/channels/${ch.id}/messages`, { content });
  }
  async connect() {
    if (this.ws || !this.env.DISCORD_BOT_TOKEN) return;
    const resp = await fetch("https://gateway.discord.gg/?v=10&encoding=json", {
      headers: { Upgrade: "websocket" },
    });
    this.ws = resp.webSocket;
    if (!this.ws) return;
    this.ws.accept();
    this.ws.addEventListener("message", (e) => this.onMessage(JSON.parse(e.data)));
    this.ws.addEventListener("close", () => { this.ws = null; clearInterval(this.hb); this.ctx.storage.setAlarm(Date.now() + 5000); });
  }
  send(op, d) { this.ws?.send(JSON.stringify({ op, d })); }
  async onMessage(m) {
    if (m.s) this.seq = m.s;
    if (m.op === 10) {
      this.hb = setInterval(() => this.send(1, this.seq), m.d.heartbeat_interval);
      this.send(2, { token: this.env.DISCORD_BOT_TOKEN, intents: INTENTS,
        properties: { os: "cloudflare", browser: "orpita-cookie-bot", device: "orpita-cookie-bot" } });
    }
    if (m.op === 7) { this.ws?.close(); }
    if (m.op !== 0) return;
    const store = this.store();
    if (m.t === "MESSAGE_CREATE") await this.onChat(store, m.d);
    if (m.t === "MESSAGE_REACTION_ADD") await this.onReaction(store, m.d);
    if (m.t === "GUILD_MEMBER_ADD") {
      await this.api(`/channels/${CHANNELS.welcome}/messages`,
        { content: `👋 Welcome <@${m.d.user.id}> to Orpita! Introduce yourself in <#${CHANNELS.introduce}> and get 50 🍪\n${squid.welcome()}` });
    }
  }
  async onChat(store, msg) {
    if (msg.author.bot) return;
    const uid = msg.author.id;
    const count = await store.countMessage(uid);
    if (count % 50 === 0) {
      await store.add(uid, "cookie", 1, true);
      await this.dm(uid, "🍪 You earned 1 cookie for chatting! Keep going.");
    }
    if (msg.channel_id === CHANNELS.introduce && await store.claimOnce(uid, "introduce")) {
      await store.add(uid, "cookie", 50, true);
      await fetch(`https://discord.com/api/v10/guilds/${msg.guild_id}/members/${uid}/roles/1587677574161506397`, {
        method: "PUT", headers: { Authorization: `Bot ${this.env.DISCORD_BOT_TOKEN}` },
      }).catch(() => {});
      await this.api(`/channels/${CHANNELS.introduce}/messages`,
        { content: `🎉 <@${uid}> introduced themselves and got 50 🍪! New here? Introduce yourself too!` });
    }
    // Random drop every 200-500 messages; steep rarity curve.
    const drop = await store.dropTick();
    if (drop) {
      const roll = Math.random();
      const item = roll < 0.005 ? "tea" : roll < 0.05 ? "milk" : "cookie";
      const emoji = { cookie: "🍪", milk: "🥛", tea: "🍵" }[item];
      await this.api(`/channels/${msg.channel_id}/messages`, {
        content: `${squid.drop()}\n🎁 A wild ${emoji} ${item} dropped! First to grab it wins!`,
        components: [{ type: 1, components: [{ type: 2, style: 3, label: `Grab ${emoji}`, custom_id: `drop:${item}:${Date.now()}` }] }],
      });
    }
    if (msg.attachments?.length && await store.claimDaily(uid, "showcase")) {
      await store.add(uid, "milk", 1, true);
      await this.dm(uid, "🥛 You earned Milk for sharing your work!");
    }
  }
  async onReaction(store, r) {
    if (r.member?.user?.bot) return;
    if (r.emoji?.name === "🍪") {
      const msg = await fetch(`https://discord.com/api/v10/channels/${r.channel_id}/messages/${r.message_id}`,
        { headers: { Authorization: `Bot ${this.env.DISCORD_BOT_TOKEN}` } }).then((x) => x.json()).catch(() => null);
      const author = msg?.author?.id, giver = r.user_id;
      if (author && !msg.author.bot && author !== giver
          && await store.claimOnce(giver, `cookie-gift:${r.message_id}`)
          && (await store.getCount(giver, "cookie")) >= 1) {
        await store.add(giver, "cookie", -1, false);
        await store.add(author, "cookie", 1, true);
        await store.bumpGift(giver);
        await this.dm(author, `🍪 <@${giver}> gifted you a cookie with a reaction!`);
      }
    }
    const total = await store.countReaction(r.message_id);
    if (total !== 10 && total !== 25) return;
    const msg = await fetch(`https://discord.com/api/v10/channels/${r.channel_id}/messages/${r.message_id}`,
      { headers: { Authorization: `Bot ${this.env.DISCORD_BOT_TOKEN}` } }).then((x) => x.json()).catch(() => null);
    const author = msg?.author?.id;
    if (!author || msg.author.bot) return;
    const item = total === 10 ? "milk" : "tea";
    await store.add(author, item, 1, true);
    await this.dm(author, total === 10 ? "🥛 Your post got 10 reactions — Milk earned!" : "🍵 Your post got 25 reactions — Tea earned!");
  }
}
