# Contributing

Issues and pull requests are welcome.

1. Install Blood 0.0.25 and Node 20 or newer, then run `blood pkg fetch`.
2. Make the change, with a test that fails without it.
3. Run the same checks as CI: `blood check && blood lint && blood test && blood test --release --skip-tag property && interop/run.sh`.

If a change is about speed, include the output of `bench/run.sh` from before and after.

Report a crash or a wrong answer with the client's version, its `transports`, and the packets if you
have them. `localStorage.debug = "engine*,socket.io*"` makes the browser log them.
