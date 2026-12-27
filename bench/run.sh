#!/bin/bash
# Usage: bench/run.sh [ROUNDS]. Loads this server and the official Node one in turn, on Linux.
set -euo pipefail
cd "$(dirname "$0")/../interop"
[ -d node_modules ] || npm ci --ignore-scripts --no-audit --no-fund
mkdir -p out
blood build --release socketio_conformance.main -o out/conformance >&2
# Node looks for packages next to the script.
cp ../bench/load.mjs out/load.mjs
cp ../bench/server.mjs out/node-server.mjs
for _ in $(seq "${1:-3}"); do
    node out/load.mjs blood out/conformance interop 3011
    node out/load.mjs node node out/node-server.mjs 3012
done
