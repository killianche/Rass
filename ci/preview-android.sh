#!/usr/bin/env bash
set -euo pipefail
mkdir -p previews
export PATH="$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$PATH"
image='system-images;android-35;google_apis;x86_64'
sdkmanager "emulator" "platform-tools" "$image"
echo no | avdmanager create avd --force --name rass --package "$image" --device pixel_6
if [ ! -w /dev/kvm ]; then sudo chown "$(id -u)" /dev/kvm; fi
emulator -avd rass -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader_indirect >"$RUNNER_TEMP/emulator.log" 2>&1 &
trap 'adb emu kill || true' EXIT
timeout 240 adb wait-for-device || { tail -40 "$RUNNER_TEMP/emulator.log"; exit 1; }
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
