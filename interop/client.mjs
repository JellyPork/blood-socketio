// Runs the official JavaScript client against the Blood server (`conformance interop PORT`).
// Every check runs over polling only, WebSocket only, and polling upgraded to WebSocket.
import assert from "node:assert/strict";
import { io } from "socket.io-client";

const url = `http://localhost:${process.argv[2] ?? 3002}`;
const once = (s, ev) =>
  new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`no ${ev} in 3 s`)), 3000);
    s.once(ev, (...args) => {
      clearTimeout(t);
      resolve(args);
    });
  });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const modes = {
  polling: ["polling"],
  websocket: ["websocket"],
  upgrade: ["polling", "websocket"],
};

const checks = {
  async "acknowledges with every kind of argument"(open) {
    const a = await open("/");
    const args = ["ñandú 🦤 \" \\ \n", -1.5, null, true, { a: [{ b: Buffer.from([0, 255, 30]) }] }, Buffer.alloc(0)];
    assert.deepEqual(await a.timeout(3000).emitWithAck("echo", ...args).then((x) => x), args[0]);
    const got = await new Promise((r) => a.emit("echo", ...args, (...back) => r(back)));
    assert.deepEqual(got, args);
  },
  async "answers the server's own acknowledgement"(open) {
    const a = await open("/");
    a.on("question", (x, cb) => cb(x, Buffer.from("yes")));
    a.emit("ask", "why");
    assert.deepEqual(await once(a, "answer"), ["why", Buffer.from("yes")]);
  },
  async "sends to a room, not to the sender or to others"(open, mode) {
    const [r1, r2] = [`${mode}1`, `${mode}2`];
    const [a, b, c, d] = await Promise.all([open("/"), open("/"), open("/"), open("/admin")]);
    for (const s of [a, b, d]) await s.emitWithAck("join", r1);
    await c.emitWithAck("join", r2);
    const wrong = [];
    for (const s of [a, c, d]) s.on("said", () => wrong.push(s.nsp));
    const said = once(b, "said");
    a.emit("say", r1, "hello");
    assert.deepEqual(await said, [r1, "hello"]);
    await b.emitWithAck("leave", r1);
    b.on("said", () => wrong.push("left"));
    a.emit("say", r1, "again");
    await a.emitWithAck("echo", 1);
    await sleep(50);
    assert.deepEqual(wrong, []);
  },
  async "shares one connection between namespaces"(open) {
    const a = await open("/", { forceNew: false, multiplex: true });
    const b = await open("/admin", { manager: a.io });
    assert.equal(a.io, b.io);
    assert.notEqual(a.id, b.id);
    b.disconnect();
    assert.equal(await a.emitWithAck("echo", "still here"), "still here");
  },
  async "refuses and accepts by auth"(open) {
    const e = await open("/private").then(() => null, (e) => e);
    assert.equal(e.message, 'Not "authorized"');
    await open("/private", { auth: { token: "x" } });
  },
  async "tells clients why they left"(open) {
    const a = await open("/");
    a.emit("kick");
    assert.equal((await once(a, "disconnect"))[0], "io server disconnect");
    const b = await open("/");
    b.emit("hangup", "so long");
    assert.deepEqual(await once(b, "bye"), ["so long"]);
    await once(b, "disconnect");
  },
  async "notices a client that leaves"(open, mode) {
    const [a, b] = await Promise.all([open(`/${mode}`), open(`/${mode}`)]);
    const left = once(a, "left");
    b.disconnect();
    assert.deepEqual(await left, ["client namespace disconnect"]);
  },
  async "moves large and many messages in order"(open) {
    const a = await open("/");
    const big = "x".repeat(900_000);
    assert.equal(await a.emitWithAck("echo", big), big);
    const all = await Promise.all(Array.from({ length: 2000 }, (_, i) => a.emitWithAck("echo", i)));
    assert.deepEqual(all, Array.from({ length: 2000 }, (_, i) => i));
  },
  async "outlives several heartbeats"(open) {
    const a = await open("/");
    await sleep(1200);
    assert.ok(a.connected);
    assert.equal(await a.emitWithAck("echo", 1), 1);
  },
};

let failed = 0;
await Promise.all(
  Object.entries(modes).map(async ([mode, transports]) => {
    for (const [name, check] of Object.entries(checks)) {
      const opened = [];
      const open = async (nsp, extra = {}) => {
        const s = extra.manager
          ? extra.manager.socket(nsp)
          : io(url + nsp, { transports, forceNew: true, reconnection: false, ...extra });
        opened.push(s);
        if (s.connected) return s;
        await new Promise((resolve, reject) => {
          s.once("connect", resolve);
          s.once("connect_error", reject);
        });
        if (mode === "upgrade" && s.io.engine.transport.name === "polling") await once(s.io.engine, "upgrade");
        return s;
      };
      try {
        await check(open, mode);
        console.log(`ok   ${mode}: ${name}`);
      } catch (e) {
        failed++;
        console.log(`FAIL ${mode}: ${name}\n     ${e.message}`);
      }
      for (const s of opened) s.disconnect();
    }
  }),
);
const page = await fetch(`${url}/health?x=1`);
assert.equal(await page.text(), "/health|x=1");
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
