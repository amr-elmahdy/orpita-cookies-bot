import { squid } from "./personality.js";
import { ensureIdentity } from "./identity.js";
import { pong } from "./pong.js";
// Orpita Cookie Bot — /ping, /give, /balance
// Discord Interactions endpoint on Cloudflare Workers (no gateway, no server).
// Secret (Worker secret, never committed): DISCORD_PUBLIC_KEY.
import { give, giveMessage } from "./give.js";
import { ITEMS } from "./items.js";
import { storeFromEnv } from "./store.js";
import { claimDaily, cairoDate } from "./daily.js";
import { rankWeekly, leaderboardMessage, weekWindow, isPayoutTime, WEEKLY_REWARDS } from "./leaderboard.js";
import { profileEmbed } from "./profile.js";
import { craft, sell, shopMessage } from "./shop.js";
import { steal } from "./steal.js";
import { contribute, settleCollection, isCollectionDay, collectionEmbed, collectionButtons } from "./birthday.js";
import { grant, deduct, GRANT_ROLES } from "./grant.js";
export { Inventory } from "./store.js";

const hex = (s) => Uint8Array.from(s.match(/../g).map((b) => parseInt(b, 16)));

async function verify(request, body, publicKey) {
  const sig = request.headers.get("x-signature-ed25519");
  const ts = request.headers.get("x-signature-timestamp");
  if (!sig || !ts || !publicKey) return false;
  const key = await crypto.subtle.importKey("raw", hex(publicKey), { name: "Ed25519" }, false, ["verify"]);
  return crypto.subtle.verify("Ed25519", key, hex(sig), new TextEncoder().encode(ts + body));
}


export { Gateway } from "./gateway.js";
export default {
  async scheduled(event, env) {
    const now = new Date(event.scheduledTime);
    // Keep slash commands registered (token lives only in the Worker).
    if (env.DISCORD_BOT_TOKEN) {
      const { commands } = await import("./commands.js");
      await fetch("https://discord.com/api/v10/applications/1587924522160627855/commands", {
        method: "PUT",
        headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify(commands),
      }).catch(() => {});
    }
    // Keep the persistent gateway alive.
    const gw = env.GATEWAY.get(env.GATEWAY.idFromName("global"));
    await gw.fetch("https://gateway/connect").catch(() => {});
    const store0 = storeFromEnv(env);
    if (env.DISCORD_BOT_TOKEN) await ensureIdentity(env, store0).catch(() => {});
    // Post birthday collection interfaces the day before, pinned.
    if (env.DISCORD_BOT_TOKEN && env.BOT_ANNOUNCEMENTS_CHANNEL) {
      const tomorrow = cairoDate(new Date(now.getTime() + 86400000));
      for (const b of await store0.allBirthdays()) {
        const act = await store0.getActivity(b.user_id);
        const eligible = act.messages >= 300 && Date.now() - (act.last_at ?? 0) < 14 * 86400000;
        if (eligible && isCollectionDay(b.month_day, tomorrow) && b.month_day !== tomorrow.slice(5)
            && await store0.claimOnce(b.user_id, `birthday-post:${tomorrow.slice(0, 4)}`)) {
          const msg = await fetch(`https://discord.com/api/v10/channels/${env.BOT_ANNOUNCEMENTS_CHANNEL}/messages`, {
            method: "POST",
            headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, "Content-Type": "application/json" },
            body: JSON.stringify({ embeds: [collectionEmbed(b.user_id, 0)], components: collectionButtons(b.user_id) }),
          }).then((r) => r.json()).catch(() => null);
          if (msg?.id) {
            await fetch(`https://discord.com/api/v10/channels/${env.BOT_ANNOUNCEMENTS_CHANNEL}/pins/${msg.id}`, {
              method: "PUT", headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}` },
            }).catch(() => {});
            await store0.setPinnedBirthday(b.user_id, msg.id);
          }
        }
      }
    }
    // Settle birthday collections the day after the birthday.
    const today = cairoDate(now);
    for (const c of await store0.allCollections()) {
      if (!isCollectionDay(c.month_day, today)) {
        await settleCollection({ store: store0, userId: c.user_id, year: c.year });
      }
    }
    if (!isPayoutTime(now)) return;
    const store = storeFromEnv(env);
    const { start, end } = weekWindow(new Date(now.getTime() - 60000));
    if (!(await store.markPayout(start))) return;
    const ranked = rankWeekly(await store.ledgerBetween(start, end));
    const winners = [];
    for (let i = 0; i < Math.min(10, ranked.length); i++) {
      const r = WEEKLY_REWARDS[i];
      await store.add(ranked[i].userId, r.item, r.count, false);
      winners.push(`${["🥇","🥈","🥉"][i] ?? `#${i + 1}`} <@${ranked[i].userId}> — ${r.count} ${r.item}`);
    }
    if (env.DISCORD_BOT_TOKEN && env.BOT_ANNOUNCEMENTS_CHANNEL && winners.length) {
      await fetch(`https://discord.com/api/v10/channels/${env.BOT_ANNOUNCEMENTS_CHANNEL}/messages`, {
        method: "POST",
        headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ embeds: [{ title: "🏆 Weekly Leaderboard Winners", description: winners.join("\n"), color: 0xf59e0b }] }),
      }).catch(() => {});
    }
  },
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
      const store = storeFromEnv(env);
      const r = await give({ store, fromId, toId: opts.user, itemId: opts.item ?? "cookie", quantity: opts.quantity ?? 1 });
      if (r.ok) await store.bumpGift(fromId);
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
      await store.bumpBestStreak(userId, r.streak);
      await store.add(userId, "cookie", r.cookies);
      return Response.json({ type: 4, data: { content: `<@${userId}> claimed ${r.cookies} 🍪 Cookie${r.cookies > 1 ? "s" : ""}! Streak: ${r.streak} day${r.streak > 1 ? "s" : ""} 🔥\n${squid.daily()}` } });
    }
    if (interaction.type === 2 && interaction.data?.name === "leaderboard") {
      const userId = interaction.member?.user?.id ?? interaction.user?.id;
      const store = storeFromEnv(env);
      const { start, end } = weekWindow();
      const ranked = rankWeekly(await store.ledgerBetween(start, end));
      const lopts = Object.fromEntries((interaction.data.options ?? []).map((o) => [o.name, o.value]));
      const isBoard = GRANT_ROLES.some((r) => (interaction.member?.roles ?? []).includes(r.roleId));
      return Response.json({ type: 4, data: { content: leaderboardMessage(ranked, userId),
        ...(lopts.private && isBoard ? { flags: 64 } : {}) } });
    }
    if (interaction.type === 2 && interaction.data?.name === "profile") {
      const opts = Object.fromEntries((interaction.data.options ?? []).map((o) => [o.name, o.value]));
      const targetId = opts.user ?? interaction.member?.user?.id ?? interaction.user?.id;
      const target = interaction.data.resolved?.users?.[targetId] ?? interaction.member?.user ?? interaction.user;
      const store = storeFromEnv(env);
      const [inventory, daily, stats] = await Promise.all([store.all(targetId), store.getDaily(targetId), store.getStats(targetId)]);
      const { start, end } = weekWindow();
      const ranked = rankWeekly(await store.ledgerBetween(start, end));
      const idx = ranked.findIndex((e) => e.userId === targetId);
      const embed = profileEmbed({
        userId: targetId,
        username: target?.global_name ?? target?.username ?? "Member",
        avatarUrl: target?.avatar ? `https://cdn.discordapp.com/avatars/${targetId}/${target.avatar}.png` : null,
        inventory, streak: daily?.streak ?? 0, bestStreak: Math.max(stats.bestStreak, daily?.streak ?? 0),
        giftsGiven: stats.giftsGiven,
        weeklyRank: idx >= 0 ? idx + 1 : null, weeklyValue: idx >= 0 ? ranked[idx].value : 0,
      });
      return Response.json({ type: 4, data: { embeds: [embed] } });
    }
    if (interaction.type === 2 && interaction.data?.name === "shop") {
      const opts = Object.fromEntries((interaction.data.options ?? []).map((o) => [o.name, o.value]));
      const userId = interaction.member?.user?.id ?? interaction.user?.id;
      if (!opts.action || !opts.item) {
        return Response.json({ type: 4, data: { content: shopMessage(), flags: 64 } });
      }
      const store = storeFromEnv(env);
      const quantity = opts.quantity ?? 1;
      const r = opts.action === "buy"
        ? await craft({ store, userId, itemId: opts.item, quantity })
        : await sell({ store, userId, itemId: opts.item, quantity });
      if (!r.ok) return Response.json({ type: 4, data: { content: r.error, flags: 64 } });
      const content = opts.action === "buy"
        ? `<@${userId}> bought ${quantity} ${r.item.emoji} ${r.item.name}!`
        : `<@${userId}> sold ${quantity} ${r.item.emoji} ${r.item.name} for ${r.cookies} 🍪!`;
      return Response.json({ type: 4, data: { content } });
    }
    if (interaction.type === 2 && interaction.data?.name === "steal") {
      const opts = Object.fromEntries((interaction.data.options ?? []).map((o) => [o.name, o.value]));
      const userId = interaction.member?.user?.id ?? interaction.user?.id;
      const r = await steal({ store: storeFromEnv(env), fromId: userId, toId: opts.user, itemId: opts.item, today: cairoDate() });
      if (!r.ok) return Response.json({ type: 4, data: { content: r.error, flags: 64 } });
      const content = r.success
        ? `🦑 <@${userId}> stole ${r.item.emoji} ${r.item.name} from <@${opts.user}>! (${r.chance.toFixed(0)}% chance)\n${squid.stealWin()}`
        : `🚨 <@${userId}> got caught stealing ${r.item.emoji} ${r.item.name} from <@${opts.user}> and paid ${r.fine} 🍪 fine! (${r.chance.toFixed(0)}% chance)\n${squid.stealFail()}`;
      return Response.json({ type: 4, data: { content } });
    }
    if (interaction.type === 2 && interaction.data?.name === "birthday") {
      const opts = Object.fromEntries((interaction.data.options ?? []).map((o) => [o.name, o.value]));
      const userId = interaction.member?.user?.id ?? interaction.user?.id;
      const store = storeFromEnv(env);
      if (opts.action === "set") {
        if (!opts.day || !opts.month) return Response.json({ type: 4, data: { content: "⚠️ Give day and month.", flags: 64 } });
        const md = `${String(opts.month).padStart(2, "0")}-${String(opts.day).padStart(2, "0")}`;
        await store.setBirthday(userId, md);
        return Response.json({ type: 4, data: { content: `🎂 Birthday set to ${md}. Collection opens the day before!`, flags: 64 } });
      }
      if (!opts.user) return Response.json({ type: 4, data: { content: "⚠️ Choose who.", flags: 64 } });
      const total = await store.getCollection(opts.user, cairoDate().slice(0, 4));
      return Response.json({ type: 4, data: { embeds: [collectionEmbed(opts.user, total)], components: collectionButtons(opts.user) } });
    }
    if (interaction.type === 3 && interaction.data?.custom_id?.startsWith("birthday:")) {
      const [, itemId, toId] = interaction.data.custom_id.split(":");
      const userId = interaction.member?.user?.id ?? interaction.user?.id;
      const store = storeFromEnv(env);
      const r = await contribute({ store, fromId: userId, toId, itemId, today: cairoDate() });
      if (!r.ok) return Response.json({ type: 4, data: { content: r.error, flags: 64 } });
      return Response.json({ type: 7, data: { embeds: [collectionEmbed(toId, r.total)], components: collectionButtons(toId) } });
    }
    if (interaction.type === 3 && interaction.data?.custom_id?.startsWith("drop:")) {
      const [, item, dropId] = interaction.data.custom_id.split(":");
      const userId = interaction.member?.user?.id ?? interaction.user?.id;
      const store = storeFromEnv(env);
      const won = await store.claimOnce("drop", dropId);
      if (!won) return Response.json({ type: 4, data: { content: "⚠️ Too late, someone grabbed it!", flags: 64 } });
      await store.add(userId, item, 1, true);
      return Response.json({ type: 7, data: { content: `🎁 <@${userId}> grabbed the ${item}! 🦑 بالهنا والشفا!`, components: [] } });
    }
    if (interaction.type === 2 && interaction.data?.name === "grant") {
      const opts = Object.fromEntries((interaction.data.options ?? []).map((o) => [o.name, o.value]));
      const userId = interaction.member?.user?.id ?? interaction.user?.id;
      const qty = opts.quantity ?? 1;
      if (qty < 0) {
        const d = await deduct({ store: storeFromEnv(env), memberRoles: interaction.member?.roles ?? [],
          toId: opts.user, itemId: opts.item, quantity: -qty, reason: opts.reason });
        if (!d.ok) return Response.json({ type: 4, data: { content: d.error, flags: 64 } });
        if (env.DISCORD_BOT_TOKEN) await fetch("https://discord.com/api/v10/channels/1587677567748669490/messages", {
          method: "POST",
          headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, "Content-Type": "application/json" },
          body: JSON.stringify({ content: `\`[${new Date().toISOString()}] DEDUCT by=${userId} from=${opts.user} item=${d.item.id} qty=${d.quantity} reason="${d.reason}"\`` }),
        }).catch(() => {});
        return Response.json({ type: 4, data: { content: `🦑 Deducted ${d.quantity} ${d.item.emoji} ${d.item.name} from <@${opts.user}>.`, flags: 64 } });
      }
      const r = await grant({ store: storeFromEnv(env), fromId: userId, memberRoles: interaction.member?.roles ?? [],
        toId: opts.user, itemId: opts.item, quantity: qty, reason: opts.reason, today: cairoDate() });
      if (!r.ok) return Response.json({ type: 4, data: { content: r.error, flags: 64 } });
      const announcement = `${squid.grant()}\n🏆 <@${userId}> granted ${r.quantity} ${r.item.emoji} ${r.item.name} to <@${opts.user}> — ${r.reason}`;
      const logLine = `\`[${new Date().toISOString()}] GRANT by=${userId} to=${opts.user} item=${r.item.id} qty=${r.quantity} silent=${!!opts.silent} reason="${r.reason}"\``;
      if (env.DISCORD_BOT_TOKEN) {
        const targets = opts.silent ? ["1587677567748669490"] : [env.BOT_ANNOUNCEMENTS_CHANNEL];
        for (const channel of targets) {
          if (!channel) continue;
          await fetch(`https://discord.com/api/v10/channels/${channel}/messages`, {
            method: "POST",
            headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, "Content-Type": "application/json" },
            body: JSON.stringify({ content: channel === "1587677567748669490" ? logLine : announcement }),
          }).catch(() => {});
        }
        if (!opts.silent) await fetch("https://discord.com/api/v10/channels/1587677567748669490/messages", {
          method: "POST",
          headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, "Content-Type": "application/json" },
          body: JSON.stringify({ content: logLine }),
        }).catch(() => {});
      }
      const inAnnouncements = interaction.channel_id === env.BOT_ANNOUNCEMENTS_CHANNEL;
      return Response.json({ type: 4, data: inAnnouncements && !opts.silent
        ? { content: announcement }
        : { content: opts.silent ? "🤫 Done silently. Logged in moderation-log." : "🏆 Granted! Announced in bot-announcements.", flags: 64 } });
    }
    if (interaction.type === 2 && interaction.data?.name === "drop") {
      const opts = Object.fromEntries((interaction.data.options ?? []).map((o) => [o.name, o.value]));
      const roles = interaction.member?.roles ?? [];
      if (!GRANT_ROLES.some((r) => roles.includes(r.roleId)))
        return Response.json({ type: 4, data: { content: "⚠️ Only board members can drop.", flags: 64 } });
      const item = ITEMS.find((i) => i.id === (opts.item ?? "cookie"));
      return Response.json({ type: 4, data: {
        content: `${squid.drop()}\n🎁 A wild ${item.emoji} ${item.name} dropped! First to grab it wins!`,
        components: [{ type: 1, components: [{ type: 2, style: 3, label: `Grab ${item.emoji}`, custom_id: `drop:${item.id}:${Date.now()}` }] }],
      } });
    }
    if (interaction.type === 2 && interaction.data?.name === "wipe-data") {
      const opts = Object.fromEntries((interaction.data.options ?? []).map((o) => [o.name, o.value]));
      const userId = interaction.member?.user?.id ?? interaction.user?.id;
      if (userId !== "1182608646455177287")
        return Response.json({ type: 4, data: { content: "⚠️ Founder only.", flags: 64 } });
      if (opts.password !== env.WIPE_PASSWORD || !env.WIPE_PASSWORD)
        return Response.json({ type: 4, data: { content: "⚠️ Wrong password. Nothing was wiped.", flags: 64 } });
      await storeFromEnv(env).wipeAll();
      if (env.DISCORD_BOT_TOKEN) await fetch("https://discord.com/api/v10/channels/1587677567748669490/messages", {
        method: "POST",
        headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ content: `\`[${new Date().toISOString()}] WIPE_ALL by=${userId}\`` }),
      }).catch(() => {});
      return Response.json({ type: 4, data: { content: "🦑 All data wiped. Fresh start!", flags: 64 } });
    }
    if (interaction.type === 2 && interaction.data?.name === "help") {
      return Response.json({ type: 4, data: { flags: 64, embeds: [{
        title: "🦑 Cookie Economy",
        description: "اجمع الكوكيز واصعد الرتب من جعان لحد إله الرامن!",
        color: 10181046,
        fields: [
          { name: "🍪 Earn", value: "/daily every day (streak = more)\n50 messages = 1 🍪\nShare work = 🥛 Milk daily\n10 reactions = 🥛, 25 = 🍵\nRandom drops — grab fast!\nReact 🍪 on a post to gift a cookie" },
          { name: "🎁 Spend & trade", value: "/give to friends\n/shop buy/sell (craft up to Pretzel)\n/steal an item — risk the fine!" },
          { name: "🎂 Birthday", value: "/birthday set — friends fill your cake to 1000 for a Birthday Cake! (300+ messages, active members)" },
          { name: "📊 You", value: "/balance · /profile · /leaderboard" },
        ],
      }] } });
    }
    if (interaction.type === 2 && interaction.data?.name === "reset-user") {
      const opts = Object.fromEntries((interaction.data.options ?? []).map((o) => [o.name, o.value]));
      const userId = interaction.member?.user?.id ?? interaction.user?.id;
      const roles = interaction.member?.roles ?? [];
      if (!GRANT_ROLES.some((r) => roles.includes(r.roleId)))
        return Response.json({ type: 4, data: { content: "⚠️ Only board members can reset.", flags: 64 } });
      await storeFromEnv(env).resetUser(opts.user);
      if (env.DISCORD_BOT_TOKEN) await fetch("https://discord.com/api/v10/channels/1587677567748669490/messages", {
        method: "POST",
        headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ content: `\`[${new Date().toISOString()}] RESET_USER by=${userId} target=${opts.user} reason="${opts.reason}"\`` }),
      }).catch(() => {});
      return Response.json({ type: 4, data: { content: `🦑 Reset <@${opts.user}>.`, flags: 64 } });
    }
    return Response.json({ type: 4, data: { content: "Unknown command.", flags: 64 } });
  },
};
