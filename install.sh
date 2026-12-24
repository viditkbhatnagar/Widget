#!/bin/sh
# Builds LifeHub and puts it on the connected iPhone. Run it again every 7 days, when the free signing runs out.
cd "$(dirname "$0")" || exit 1
if [ -z "$PHONE" ]; then
  LIST=$(mktemp)
  xcrun devicectl list devices -q --json-output "$LIST" >/dev/null
  PHONE=$(python3 -c 'import json,sys
for d in json.load(open(sys.argv[1]))["result"]["devices"]:
    h = d.get("hardwareProperties", {})
    if h.get("deviceType") == "iPhone" and h.get("reality") == "physical" and d.get("connectionProperties", {}).get("pairingState") == "paired":
        print(h["udid"]); break' "$LIST")
fi
[ -z "$PHONE" ] && { echo "Connect your iPhone to this Mac and unlock it, then run this again."; exit 1; }
xcodebuild -project LifeHub.xcodeproj -scheme LifeHub -configuration Release \
  -destination "id=$PHONE" -derivedDataPath /tmp/LifeHubDevice -allowProvisioningUpdates -quiet build || exit 1
xcrun devicectl device install app --device "$PHONE" /tmp/LifeHubDevice/Build/Products/Release-iphoneos/LifeHub.app
