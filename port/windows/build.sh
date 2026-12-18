#!/usr/bin/env bash
# Windows program: host.c + WebView2Loader.dll (Microsoft, signed; from the NuGet package Microsoft.Web.WebView2) + bin/frei/www (tools/build_app.py) -> bin/frei/windows
#   build.sh <version>     contains no game data
set -euo pipefail
A="$(cd "$(dirname "$0")" && pwd)"; R="$(cd "$A/../.." && pwd)"; V="${1:-0.0.0}"; O="$R/bin/frei/windows"; U=/c/msys64/ucrt64/bin; export PATH="$U:$PATH"
LOADER="${WEBVIEW2_LOADER:-$(ls "/c/Program Files"/*/WebView2Loader.dll 2>/dev/null | head -1)}"; [ -f "$LOADER" ] || { echo "set WEBVIEW2_LOADER to WebView2Loader.dll (x64)"; exit 1; }
mkdir -p "$O/www"; cd "$A"
windres "-DVER_N=${V//./,},0" "-DVER_S=\\\"$V\\\"" app.rc -O coff -o "$R/bin/frei/app.res"
gcc -std=gnu11 -O2 -Wall -Wextra -Wno-cast-function-type -Wno-missing-field-initializers -municode -mwindows -static -s host.c "$R/bin/frei/app.res" -o "$O/SimEarthTouch.exe" -lole32 -loleaut32 -luuid -lshell32 -ldwmapi -luser32 -lgdi32
cp "$LOADER" "$O/"; cp "$R/bin/frei/www/index.html" "$O/www/"
sed -e "/<!-- pictures -->/,/<!-- \/pictures -->/d" -e "s/; the screenshots above show it running with the author.s own copy//" "$R/public/README.md" > "$O/README.md"; cp "$R/public/LICENSE" "$O/LICENSE.txt"; cp "$R/public/THIRD-PARTY.md" "$O/THIRD-PARTY.md"
Z="$R/bin/frei/SimEarthTouch-$V-windows-x64.zip"; rm -f "$Z"
py -3 -I -c 'import sys,os,zipfile
z=zipfile.ZipFile(sys.argv[2],"w",zipfile.ZIP_DEFLATED,compresslevel=9)
for f in("SimEarthTouch.exe","WebView2Loader.dll","www/index.html","README.md","LICENSE.txt","THIRD-PARTY.md"): z.write(os.path.join(sys.argv[1],f),f)
z.close()' "$O" "$Z"
ls -l "$O" "$Z"
