# Working on socketio

Blood isn't Rust. Read `blood guide language` and `blood guide std` before you write any.

| Path | Holds |
|---|---|
| `socketio/packet.blood` | Socket.IO packets and event arguments |
| `socketio/engine.blood` | Engine.IO packets, sessions, heartbeats, upgrades. No I/O |
| `socketio/hub.blood` | Namespaces, rooms, acknowledgements. No I/O |
| `socketio/server.blood` | Sockets, HTTP and WebSocket framing |
| `socketio/client.blood` | Client |
| `chat/` | Example program |
| `conformance/`, `interop/` | Programs and scripts that test against the JavaScript library |

Run `blood pkg fetch` once in a new clone. Finish with `blood check && blood lint && blood test && blood test --release --skip-tag property && interop/run.sh`.

- A trap stops the whole server, so nothing a client sends may reach one. Check a byte before cutting
  a `str` next to it, use checked arithmetic on numbers from the wire, and `get_view` for indexes.
- Property tests take a `std.Tape`, which only runs in Blood's VM, so release runs skip that tag. Run
  them with `--seeds 200` after touching a decoder.
- `Engine` and `Hub` must stay free of sockets and clocks. Their tests pass time in.
- The files in `interop/out/` are clones of the official suites. Don't edit them to make a test pass.
- Never write a speed claim without the output of `bench/run.sh`, the machine and the date.
