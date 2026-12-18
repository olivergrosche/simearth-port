#!/bin/sh
# simulation core as WebAssembly -> build-test/sim.wasm
cd "$(dirname "$0")/.." || exit 1
mkdir -p build-test; U=/c/msys64/ucrt64/bin; PATH="$U:$PATH"
"$U/clang.exe" --target=wasm32 -std=c11 -O2 -fwrapv -ffp-contract=off -mbulk-memory -nostdlib -Iweb/shim \
  sim/*.c web/web.c web/snd.c -o build-test/sim.wasm -Wl,--no-entry,--export-dynamic,--initial-memory=1048576,-z,stack-size=262144
ls -la build-test/sim.wasm
