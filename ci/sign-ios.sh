#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${RUNNER_TEMP:?}" "${P12:?}" "${PROFILE:?}" "${CERT_PASS:?}"
chain="$RUNNER_TEMP/rass.keychain-db"
pass=$(openssl rand -hex 24)
profile="$RUNNER_TEMP/rass.mobileprovision"
cert="$RUNNER_TEMP/rass.p12"
printf '%s' "$PROFILE" | base64 -D > "$profile"
printf '%s' "$P12" | base64 -D > "$cert"
unset PROFILE P12
security cms -D -i "$profile" > "$RUNNER_TEMP/profile.plist"
read_key() { /usr/libexec/PlistBuddy -c "Print :$1" "$RUNNER_TEMP/profile.plist"; }
uuid=$(read_key UUID)
team=$(read_key TeamIdentifier:0)
[[ "$(read_key Entitlements:application-identifier)" == "$team.app.rass.mobile" ]]
[[ "$(read_key Entitlements:aps-environment)" == production ]]
dir="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
mkdir -p "$dir"
cp "$profile" "$dir/$uuid.mobileprovision"
security create-keychain -p "$pass" "$chain"
trap 'security delete-keychain "$chain"; unlink "$dir/$uuid.mobileprovision"' EXIT
security set-keychain-settings -lut 7200 "$chain"
security unlock-keychain -p "$pass" "$chain"
security import "$cert" -k "$chain" -P "$CERT_PASS" -T /usr/bin/codesign -T /usr/bin/security
unset CERT_PASS
unlink "$cert"
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$pass" "$chain" >/dev/null
security list-keychains -d user -s "$chain" "$HOME/Library/Keychains/login.keychain-db"
archive="$RUNNER_TEMP/Rass.xcarchive"
xcodebuild -quiet archive -workspace ios/Rass.xcworkspace -scheme Rass -configuration Release \
 -archivePath "$archive" -destination "generic/platform=iOS" CODE_SIGN_STYLE=Manual \
 DEVELOPMENT_TEAM="$team" PROVISIONING_PROFILE_SPECIFIER="$uuid" CODE_SIGN_IDENTITY="Apple Distribution"
cat > "$RUNNER_TEMP/export.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>method</key><string>app-store-connect</string>
<key>teamID</key><string>$team</string>
<key>manageAppVersionAndBuildNumber</key><false/>
<key>signingStyle</key><string>manual</string>
<key>provisioningProfiles</key><dict><key>app.rass.mobile</key><string>$uuid</string></dict>
</dict></plist>
PLIST
xcodebuild -exportArchive -archivePath "$archive" -exportPath "$RUNNER_TEMP/export" -exportOptionsPlist "$RUNNER_TEMP/export.plist"
