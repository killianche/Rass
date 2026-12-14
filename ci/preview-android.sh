#!/usr/bin/env bash
set -euo pipefail
mkdir -p previews
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
image='system-images;android-35;google_apis;x86_64'
sdkmanager "emulator" "platform-tools" "$image"
export ANDROID_AVD_HOME="$HOME/.android/avd"
mkdir -p "$ANDROID_AVD_HOME"
echo no | avdmanager create avd --force --name rass --package "$image" --device pixel_6 --path "$ANDROID_AVD_HOME/rass.avd"
test -s "$ANDROID_AVD_HOME/rass.avd/config.ini"
# Some cmdline-tools releases write the index under a different user home.
if [ ! -s "$ANDROID_AVD_HOME/rass.ini" ]; then
  printf 'avd.ini.encoding=UTF-8\npath=%s\ntarget=android-35\n' "$ANDROID_AVD_HOME/rass.avd" > "$ANDROID_AVD_HOME/rass.ini"
fi
emulator -list-avds | grep -Fx rass
if [ ! -w /dev/kvm ]; then sudo chown "$(id -u)" /dev/kvm; fi
emulator -avd rass -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader >"$RUNNER_TEMP/emulator.log" 2>&1 &
pid=$!
trap 'adb emu kill || true' EXIT
for _ in {1..120}; do
  kill -0 "$pid" || { tail -40 "$RUNNER_TEMP/emulator.log"; exit 1; }
  if adb get-state 2>/dev/null | grep -q device; then break; fi
  sleep 2
done
adb get-state | grep -q device || { tail -40 "$RUNNER_TEMP/emulator.log"; exit 1; }
timeout 240 bash -c 'until adb shell getprop sys.boot_completed | grep -q 1; do sleep 2; done'
adb shell wm dismiss-keyguard
adb shell settings put system screen_off_timeout 600000
adb install mobile/android/app/build/outputs/apk/release/*.apk
for scale in 1.0 2.0; do
  adb shell settings put system font_scale "$scale"
  adb shell am start -S -W -n app.rass.mobile/.MainActivity
  sleep 10
  adb exec-out screencap -p > "previews/Rass-Android-$scale.png"
  adb shell pidof app.rass.mobile
done
