export function pong(startedAt, now = performance.now()) {
  return `🏓 Pong! : ${Math.max(0, now - startedAt).toFixed(1)}ms`;
}
