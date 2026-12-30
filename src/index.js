// Orpita Cookie Bot — step 1: /ping
// Discord Interactions endpoint on Cloudflare Workers (no gateway, no server).
// Secret (Worker secret, never committed): DISCORD_PUBLIC_KEY.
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
    return Response.json({ type: 4, data: { content: "Unknown command.", flags: 64 } });
  },
};
