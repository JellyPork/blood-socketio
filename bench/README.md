# Benchmark

`bench/run.sh` loads this server and `socket.io` 4.8.4 on Node 24 in turn, with the same generator
over WebSocket. Medians of three rounds on 2026-12-28, Intel i5-11400H, Linux 7.3, release build with
Blood 0.0.25:

| Server cost | socketio | socket.io |
|---|---|---|
| CPU per acknowledged event | 4.95 µs | 10.85 µs |
| CPU per client that receives a broadcast | 1.88 µs | 4.48 µs |
| Memory per idle client | 6 KB | 43 KB |
| Memory before the first client | 3.4 MB | 66.1 MB |

An acknowledged event carries 64 bytes and comes back whole. There are 200,000 of them, from 100
clients that each wait for the answer before sending the next. A broadcast goes to a room of 1,000
clients, 400 times.

I count CPU time of the server process, from `/proc`, in steps of 10 ms. The generator is one Node
process and is slower than either server, so events per second would say more about the generator.

What this leaves out: polling, TLS, large or binary messages, several rooms, real network delays, and
the optional native modules that can make Node's WebSocket library faster. One laptop is not a
server, so run it on yours before you decide anything by it.
