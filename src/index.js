// Orpita Cookie Bot — /ping, /give, /balance
// Discord Interactions endpoint on Cloudflare Workers (no gateway, no server).
// Secret (Worker secret, never committed): DISCORD_PUBLIC_KEY.
import { give, giveMessage } from "./give.js";
import { ITEMS } from "./items.js";
import { storeFromEnv } from "./store.js";
import { claimDaily, cairoDate } from "./daily.js";
export { Inventory } from "./store.js";

const hex = (s) => Uint8Array.from(s.match(/../g).map((b) => parseInt(b, 16)));

async function verify(request, body, publicKey) {
  const sig = request.headers.get("x-signature-ed25519");
  const ts = request.headers.get("x-signature-timestamp");
  if (!sig || !ts || !publicKey) return false;
  const key = await crypto.subtle.importKey("raw", hex(publicKey), { name: "Ed25519" }, false, ["verify"]);
  return crypto.subtle.verify("Ed25519", key, hex(sig), new TextEncoder().encode(ts + body));
}

export function pong(startedAt, now = performance.now()) {
  return `🏓 Pong! : ${Math.max(0, now - startedAt).toFixed(1)}ms`;
}

export default {
  async fetch(request, env) {
    const startedAt = performance.now();
    if (request.method !== "POST") return new Response("Orpita Cookie Bot");
    const body = await request.text();
    if (!(await verify(request, body, env.DISCORD_PUBLIC_KEY)))
      return new Response("invalid signature", { status: 401 });
    const interaction = JSON.parse(body);
    if (interaction.type === 1) return Response.json({ type: 1 }); // Discord ping
    if (interaction.type === 2 && interaction.data?.name === "ping")
      return Response.json({ type: 4, data: { content: pong(startedAt) } });
    if (interaction.type === 2 && interaction.data?.name === "give") {
      const opts = Object.fromEntries((interaction.data.options ?? []).map((o) => [o.name, o.value]));
      const fromId = interaction.member?.user?.id ?? interaction.user?.id;
      const r = await give({ store: storeFromEnv(env), fromId, toId: opts.user, itemId: opts.item ?? "cookie", quantity: opts.quantity ?? 1 });
      return Response.json({ type: 4, data: r.ok
        ? { content: giveMessage(fromId, opts.user, r.item, r.quantity) }
        : { content: r.error, flags: 64 } });
    }
    if (interaction.type === 2 && interaction.data?.name === "balance") {
      const userId = interaction.member?.user?.id ?? interaction.user?.id;
      const rows = await storeFromEnv(env).all(userId);
      const byId = Object.fromEntries(rows.map((r) => [r.item_id, r.count]));
      const lines = ITEMS.filter((i) => byId[i.id]).map((i) => `${i.emoji} ${i.name}: ${byId[i.id]}`);
      return Response.json({ type: 4, data: { content: lines.length ? lines.join("\n") : "You have nothing yet.", flags: 64 } });
    }
    if (interaction.type === 2 && interaction.data?.name === "daily") {
      const userId = interaction.member?.user?.id ?? interaction.user?.id;
      const store = storeFromEnv(env);
      const r = claimDaily(await store.getDaily(userId), cairoDate());
      if (!r.ok) return Response.json({ type: 4, data: { content: r.error, flags: 64 } });
      await store.setDaily(userId, r.streak, r.lastClaim);
      await store.add(userId, "cookie", r.cookies);
      return Response.json({ type: 4, data: { content: `<@${userId}> claimed ${r.cookies} 🍪 Cookie${r.cookies > 1 ? "s" : ""}! Streak: ${r.streak} day${r.streak > 1 ? "s" : ""} 🔥` } });
    }
    return Response.json({ type: 4, data: { content: "Unknown command.", flags: 64 } });
  },
};
