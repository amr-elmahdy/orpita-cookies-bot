# Orpita Cookie Bot

The squid bot for the Orpita Game Development Community (OGDC) Discord server.
Built step by step, one command at a time.

## Commands

- `/ping` — replies `🏓 Pong! : <ms>ms`

## How it runs

Discord Interactions endpoint on Cloudflare Workers. No gateway, no always-on server.

## Setup

1. Create a Discord application for the bot and turn **Public Bot** off.
2. Deploy the Worker: `npx wrangler deploy`
3. Set the secret: `npx wrangler secret put DISCORD_PUBLIC_KEY`
4. Put the Worker URL as the application's **Interactions Endpoint URL**.
5. Register commands: `DISCORD_TOKEN=... DISCORD_APPLICATION_ID=... npm run register`
6. Invite the bot with the `applications.commands` scope only.

Secrets never go in this repo or in chat.
