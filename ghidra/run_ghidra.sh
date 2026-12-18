#!/bin/sh
# Ghidra headless analysis of orig/win/WGAIA.EXE -> ghidra/out/{all.c,functions.csv,calls.csv,refs.csv}
cd "$(dirname "$0")/.." || exit 1
G=${GHIDRA:-$HOME/dev/ghidra/ghidra_12.1.4_PUBLIC}; export JAVA_HOME=${GH_JAVA_HOME:-$HOME/dev/jdk21}
w() { cygpath -w "$1"; }
OUT=${OUT:-ghidra/out}; rm -rf ghidra/proj && mkdir -p ghidra/proj "$OUT"
cmd //c "$(w "$G/support/analyzeHeadless.bat")" "$(w ghidra/proj)" wgaia -import "$(w orig/win/WGAIA.EXE)" \
  -scriptPath "$(w ghidra/scripts)" -preScript Pre.java "$(w bin/segwords.txt)" -postScript Fill.java -postScript Sig.java -postScript Types.java "$(w "$PWD")" -postScript Dump.java "$(w "$OUT")" > "$OUT/headless.log" 2>&1
grep -E "REPORT|size=|ERROR|Exception" "$OUT/headless.log"
