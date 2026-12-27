// Throws broken HTTP, WebSocket and Socket.IO input at a running server for a while, then checks
// that it still serves a normal client. Usage: node fuzz.mjs PORT SECONDS SEED
import net from "node:net";
import { io } from "socket.io-client";

const [port, seconds, seed] = [process.argv[2] ?? 3002, Number(process.argv[3] ?? 15), Number(process.argv[4] ?? 1)];
let state = seed;
const rnd = (n) => {
  state = (state * 1103515245 + 12345) % 2147483648;
  return Math.floor((state / 2147483648) * n);
};
const pick = (a) => a[rnd(a.length)];
const bytes = (n) => Buffer.from(Array.from({ length: rnd(n) }, () => rnd(256)));

const packets = ["40", "40/x,", '42["a"]', '420["say","r",1]', "41", "3", "2probe", "5", "1", "6", '451-["a",{"_placeholder":true,"num":0}]', "4", "", '42["join","r"]', '42["ask"]', "430[1]", "é", "4é", "42é", "42/é,[\"é\"]", "🦤", '42["hangup"]', '42["kick"]'];
const frame = (data, opcode) => {
  const n = data.length;
  const head = n < 126 ? [0x80 | n] : [0x80 | 126, n >> 8, n & 255];
  const key = [rnd(256), rnd(256), rnd(256), rnd(256)];
  return Buffer.concat([Buffer.from([(rnd(12) ? 0x80 : 0) | opcode, ...head, ...key]), Buffer.from(data.map((b, i) => b ^ key[i & 3]))]);
};
const mutate = (b) => {
  if (rnd(3) || !b.length) return b;
  b = Buffer.from(b);
  for (let i = 0; i <= rnd(4); i++) b[rnd(b.length)] = rnd(256);
  return rnd(2) ? b : b.subarray(0, rnd(b.length));
};
const sids = [""];
const request = () => {
  const ws = rnd(2);
  const sid = pick(sids);
  const target = `/socket.io/?EIO=${rnd(10) ? 4 : 3}&transport=${ws ? "websocket" : "polling"}${sid ? "&sid=" + sid : ""}`;
  if (ws) return `GET ${target} HTTP/1.1\r\nHost: x\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n`;
  const body = Array.from({ length: rnd(4) }, () => pick(packets)).join("\x1e");
  return `${pick(["GET", "POST", "PUT", "OPTIONS", "HEAD"])} ${target} HTTP/1.1\r\nHost: x\r\nContent-Length: ${Buffer.byteLength(body)}\r\n\r\n${body}`;
};

let connections = 0;
const attack = () =>
  new Promise((done) => {
    connections++;
    const s = net.connect(port, "127.0.0.1");
    s.setTimeout(300, () => s.destroy());
    s.on("error", () => {});
    s.on("close", done);
    s.on("data", (d) => {
      const m = /"sid":"([\w-]{20})","upgrades"/.exec(d.toString("latin1"));
      if (m) sids[rnd(20)] = m[1];
    });
    s.write(rnd(10) ? mutate(Buffer.from(request())) : bytes(400));
    const steps = rnd(8);
    for (let i = 0; i < steps; i++) {
      const data = rnd(5) ? Buffer.from(pick(packets)) : bytes(300);
      s.write(mutate(frame([...data], pick([1, 1, 1, 1, 2, 0, 8, 9, 10, 3]))));
    }
    if (!rnd(3)) s.destroy();
  });

const end = Date.now() + seconds * 1000;
await Promise.all(Array.from({ length: 40 }, async () => { while (Date.now() < end) await attack(); }));
const s = io(`http://localhost:${port}`, { reconnection: false, timeout: 3000 });
const ok = await new Promise((r) => {
  s.on("connect", async () => r((await s.timeout(3000).emitWithAck("echo", "alive")) === "alive"));
  s.on("connect_error", () => r(false));
});
console.log(`seed ${seed}: ${connections} connections, server ${ok ? "still serving" : "BROKEN"}`);
process.exit(ok ? 0 : 1);
