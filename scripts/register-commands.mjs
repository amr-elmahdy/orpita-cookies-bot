// Register slash commands (guild-scoped = instant). Run once after creating the app:
//   DISCORD_TOKEN=... DISCORD_APP_ID=... DISCORD_GUILD_ID=... npm run register
// Never commit the token. Prefer reading from .dev.vars locally (gitignored).
import { readFileSync, existsSync } from "node:fs";
import { COMMANDS } from "../src/commands.js";

if (existsSync(".dev.vars"))
  for (const line of readFileSync(".dev.vars", "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim();
  }

const { DISCORD_TOKEN, DISCORD_APP_ID, DISCORD_GUILD_ID } = process.env;
if (!DISCORD_TOKEN || !DISCORD_APP_ID || !DISCORD_GUILD_ID) {
  console.error("Missing DISCORD_TOKEN / DISCORD_APP_ID / DISCORD_GUILD_ID");
  process.exit(1);
}
const res = await fetch(
  `https://discord.com/api/v10/applications/${DISCORD_APP_ID}/guilds/${DISCORD_GUILD_ID}/commands`,
  { method: "PUT",
    headers: { Authorization: `Bot ${DISCORD_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(COMMANDS) });
console.log(res.status, await res.text());
