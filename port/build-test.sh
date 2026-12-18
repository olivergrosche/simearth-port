#!/bin/sh
# Builds the simulation core as a DLL for the comparison tests (tools/chk.py, fuzz.py, runcmp.py).
# -fwrapv: 16/32 bit overflow wraps like the original; -ffp-contract=off: no fused multiply-add
cd "$(dirname "$0")" || exit 1
U=/c/msys64/ucrt64; mkdir -p build-test
PATH="$U/bin:$PATH" $U/bin/gcc -std=c11 ${OPT:--O2} -g -Wall -Wextra -Wno-unused-parameter -fwrapv -ffp-contract=off -shared -static-libgcc \
  sim/*.c -o build-test/${OUT:-sim.dll}
