# Compatibility

| socketio | Blood | Checked on |
|---|---|---|
| 0.1.2 | 0.0.26 | Linux x86-64 (Arch, glibc 2.44), Intel i5-11400H |
| 0.1.1 | 0.0.25 | Linux x86-64 (Arch, glibc 2.44), Intel i5-11400H |
| 0.1.0 | 0.0.24 | Linux x86-64 (Arch, glibc 2.44), Intel i5-11400H |

Blood has no backward compatibility before 1.0, so expect each Blood release to need a new `socketio`
release. `workspace.blood` pins the compiler that this version was tested with. macOS, arm64 and
Windows are untested.

## JavaScript

The package speaks Engine.IO protocol 4 and Socket.IO protocol 5. The `socket.io` and
`socket.io-client` packages have used them since version 3. I test with 4.8.4. Version 2 clients
(`EIO=3`) get an error.

Differences from the JavaScript server:

- You accept or refuse each namespace yourself. There is no list of known ones.
- A packet for a namespace that the client has just left is dropped. The JavaScript server closes the
  connection.
- A peer with more than 16 MB waiting for it is disconnected (`max_queued`).

Until 1.0, any release of `socketio` can change its API. The changelog says what changed.
