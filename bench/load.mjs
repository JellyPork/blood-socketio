// Usage: node load.mjs NAME COMMAND [ARGS...]
// Starts a server, loads it over raw WebSockets, and prints one JSON line with the server's own CPU
// time and memory. The load generator is slower than the servers, so requests per second would
// measure the generator: CPU time per message does not depend on it.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { WebSocket } from "ws";

const [name, command, ...args] = process.argv.slice(2);
const port = Number(args.at(-1));
const server = spawn(command, args, { stdio: "ignore" });
const cpuMs = () => {
  const f = readFileSync(`/proc/${server.pid}/stat`, "utf8").split(") ")[1].split(" ");
  return (Number(f[11]) + Number(f[12])) * 10; // clock ticks of 10 ms
};
const rssMb = () => Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${server.pid}/status`, "utf8"))[1]) / 1024;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const connect = () =>
  new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/socket.io/?EIO=4&transport=websocket`);
    ws.heard = 0;
    ws.on("error", reject);
    ws.on("message", (data) => {
      const text = data.toString();
      if (text[0] === "0") ws.send("40");
      else if (text === "2") ws.send("3");
      else if (text.startsWith("40")) resolve(ws);
      else if (text.startsWith("42")) ws.heard++;
      else ws.onack?.();
    });
  });
const ask = (ws, text) => new Promise((r) => { ws.onack = r; ws.send(text); });

await sleep(700);
const before = rssMb();
const clients = [];
while (clients.length < 1000) clients.push(...(await Promise.all(Array.from({ length: 50 }, connect))));
await sleep(500);
const idle = (rssMb() - before) / clients.length;

const measure = async (work, messages) => {
  const cpu = cpuMs();
  const t = performance.now();
  await work();
  return { us: ((cpuMs() - cpu) * 1000) / messages, wallMs: Math.round(performance.now() - t) };
};
const payload = "x".repeat(64);
const echo = await measure(
  () => Promise.all(clients.slice(0, 100).map(async (c) => { for (let i = 0; i < 2000; i++) await ask(c, `420["echo","${payload}"]`); })),
  200_000,
);
await Promise.all(clients.map((c) => ask(c, '420["join","r"]')));
const rounds = 400;
const fanout = await measure(async () => {
  for (let i = 0; i < rounds; i++) await ask(clients[0], `420["say","r","${payload}"]`);
  while (clients.slice(1).some((c) => c.heard < rounds)) await sleep(5);
}, rounds * 999);
console.log(JSON.stringify({ name, echo_us: +echo.us.toFixed(2), echo_wall_ms: echo.wallMs, broadcast_us: +fanout.us.toFixed(2), broadcast_wall_ms: fanout.wallMs, kb_per_client: Math.round(idle * 1024), rss_start_mb: +before.toFixed(1) }));
server.kill();
process.exit(0);
