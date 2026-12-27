// The official JavaScript server, for the Blood client (`conformance client PORT`) to talk to.
import { Server } from "socket.io";

const io = new Server(Number(process.argv[2] ?? 3003), { pingInterval: 300, pingTimeout: 200 });
const nsp = io.of("/private");
nsp.use((socket, next) => next(socket.handshake.auth.token === "t" ? undefined : new Error("no token")));
nsp.on("connection", (socket) => {
  const { query, headers } = socket.handshake;
  console.log(`server saw: ${query.color} ${headers["x-test"]}`);
  socket.on("echo", (...args) => args.pop()(...args));
  socket.on("ask-me", () => {
    socket.emit("ask", "q", Buffer.from([9]), (...back) => {
      console.log("server got:", JSON.stringify(back));
      setTimeout(() => socket.emit("after-ping", 1), 1200);
    });
  });
  socket.on("kick", () => socket.disconnect());
  socket.on("disconnect", (reason) => console.log("server end:", reason));
});
