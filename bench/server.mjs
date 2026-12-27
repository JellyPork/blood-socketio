// The official server doing what `conformance interop` does for the events that load.mjs uses.
import { Server } from "socket.io";

const io = new Server(Number(process.argv[2] ?? 3001));
io.on("connection", (socket) => {
  socket.on("echo", (...args) => args.pop()(...args));
  socket.on("join", (room, ack) => {
    socket.join(room);
    ack(room);
  });
  socket.on("say", (room, ...rest) => {
    const ack = rest.pop();
    socket.to(room).emit("said", room, ...rest);
    ack(room, ...rest);
  });
});
