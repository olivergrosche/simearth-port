#!/usr/bin/env bash
# page + WebView shell -> APK, without Gradle
#   build-apk.sh [debug]          bin/app/www (tools/build_app.py) -> bin/app/SimEarth.apk. Contains original game data: private use only.
#   FREI=1 build-apk.sh [debug]   bin/frei/www -> bin/frei/SimEarthTouch-<version>-android.apk. No game data, icon from public/icon.
# debug = page can be inspected over adb.  SIMEARTH_PACKAGE=<name> builds it as another app beside the installed one (tests).
set -euo pipefail
A="$(cd "$(dirname "$0")" && pwd)"; R="$(cd "$A/../.." && pwd)"
SDK="${ANDROID_HOME:-$HOME/dev/android-sdk}"; BT="$SDK/build-tools/35.0.0"; JAR="$SDK/platforms/android-35/android.jar"; J="$HOME/dev/jdk17"; [ -d "$J" ] || J="${JAVA_HOME:?JDK 17}"; export PATH="$J/bin:$PATH"
V=$(sed -n 's/.*versionName="\([^"]*\)".*/\1/p' "$A/AndroidManifest.xml"); O="$R/bin/app"; Z="$O/SimEarth.apk"; RES="$A/res"
[ -z "${FREI:-}" ] || { O="$R/bin/frei"; Z="$O/SimEarthTouch-$V-android.apk"; RES="$O/res"; rm -rf "$RES"; cp -r "$A/res" "$RES"; mkdir -p "$RES/mipmap-xxxhdpi"; cp "$R/public/icon/android/"*.png "$RES/mipmap-xxxhdpi/"; }
[ -z "${SIMEARTH_PACKAGE:-}" ] || Z="$O/test.apk"
B="$O/build"; KS="$A/simearth.keystore"
rm -rf "$B"; mkdir -p "$B/classes" "$B/assets/www"; cp "$O/www/index.html" "$B/assets/www/"
M="$A/AndroidManifest.xml"; TEST=()
if [ -n "${SIMEARTH_PACKAGE:-}" ]; then   # tests: with a document folder of its own (test/TestOrdner.java)
  M="$B/AndroidManifest.xml"; TEST=("$A/test/TestOrdner.java")
  sed 's#^    </application>#        <provider android:name=".TestOrdner" android:authorities="simearth.test.ordner" android:exported="true" android:grantUriPermissions="true" android:permission="android.permission.MANAGE_DOCUMENTS"><intent-filter><action android:name="android.content.action.DOCUMENTS_PROVIDER" /></intent-filter></provider>\n&#' "$A/AndroidManifest.xml" > "$M"
fi
"$BT/aapt2.exe" compile --dir "$RES" -o "$B/res.zip"
"$BT/aapt2.exe" link -o "$B/base.apk" -I "$JAR" --manifest "$M" -A "$B/assets" "$B/res.zip" $([ "${1:-}" = debug ] && echo --debug-mode) $([ -z "${SIMEARTH_PACKAGE:-}" ] || echo "--rename-manifest-package $SIMEARTH_PACKAGE")
javac -nowarn --release 11 -cp "$JAR" -d "$B/classes" $(find "$A/src" -name '*.java') "${TEST[@]}"
"$BT/d8.bat" --release --min-api 26 --lib "$JAR" --output "$B" $(find "$B/classes" -name '*.class')
(cd "$B" && py -3 -I -c "import zipfile; z=zipfile.ZipFile('base.apk','a'); z.write('classes.dex','classes.dex'); z.close()")
"$BT/zipalign.exe" -f -p 4 "$B/base.apk" "$B/aligned.apk"
[ -f "$KS" ] || keytool -genkeypair -keystore "$KS" -storepass simearth -keypass simearth -alias simearth -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=SimEarth Touch" >/dev/null 2>&1
"$BT/apksigner.bat" sign --ks "$KS" --ks-pass pass:simearth --key-pass pass:simearth --out "$Z" "$B/aligned.apk"
rm -rf "$B" "$O/res" "$Z.idsig"; ls -l "$Z"
