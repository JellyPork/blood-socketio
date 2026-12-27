#!/bin/bash
# Runs the official Engine.IO and Socket.IO test suites, the official JavaScript client and server,
# and the fuzzer against release builds of this package. Needs Node 20 or newer, git and network.
# Uses ports 3000 to 3004.
set -euo pipefail
cd "$(dirname "$0")"
out=$PWD/out
mkdir -p "$out"
blood build --release socketio_conformance.main -o "$out/conformance"
[ -d node_modules ] || npm ci --ignore-scripts --no-audit --no-fund

# The suites are fixed to port 3000; the second one is moved so that both can run at once.
suite() {
    local name=$1 commit=$2 port=$3 dir=$out/$1.io-protocol
    if [ ! -d "$dir" ]; then
        git clone -q "https://github.com/socketio/$name.io-protocol" "$dir"
        git -C "$dir" checkout -q "$commit"
        sed -i "s#http://localhost:3000#http://localhost:$port#" "$dir/test-suite/test-suite.js"
        (cd "$dir/test-suite" && npm ci --ignore-scripts --no-audit --no-fund)
    fi
}
suite engine f21de7b00ed09b3bbad2807db718ea5d6bc36aba 3000
suite socket 4f633dd6a4445492d57af3b27ddd2d336014f1f1 3001

pids=()
trap 'kill "${pids[@]}" 2>/dev/null || true' EXIT
"$out/conformance" engine 3000 & pids+=($!)
"$out/conformance" socket 3001 & pids+=($!)
"$out/conformance" interop 3002 & pids+=($!)
"$out/conformance" interop 3004 & pids+=($!)
node server.mjs 3003 & pids+=($!)
sleep 1

jobs=()
(cd "$out/engine.io-protocol/test-suite" && npx mocha test-suite.js) > "$out/engine.log" 2>&1 & jobs+=($!)
(cd "$out/socket.io-protocol/test-suite" && npx mocha test-suite.js) > "$out/socket.log" 2>&1 & jobs+=($!)
node client.mjs 3002 > "$out/client.log" 2>&1 & jobs+=($!)
"$out/conformance" client 3003 > "$out/blood-client.log" 2>&1 & jobs+=($!)
node fuzz.mjs 3004 "${FUZZ_SECONDS:-15}" "${FUZZ_SEED:-1}" > "$out/fuzz.log" 2>&1 & jobs+=($!)
failed=0
for job in "${jobs[@]}"; do wait "$job" || failed=1; done
cat "$out"/{engine,socket,client,blood-client,fuzz}.log
# This one reports on standard error and has no exit status for a wrong answer.
diff blood-client.expected "$out/blood-client.log" || failed=1
exit $failed
