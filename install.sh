#!/bin/sh
# Builds LifeHub and puts it on the connected iPhone. Run it again every 7 days, when the free signing runs out.
cd "$(dirname "$0")" || exit 1
TMP=$(mktemp -d)

if [ -z "$PHONE" ]; then
  xcrun devicectl list devices -q --json-output "$TMP/devices.json" >/dev/null
  PHONE=$(python3 -c 'import json,sys
for d in json.load(open(sys.argv[1]))["result"]["devices"]:
    h, c = d.get("hardwareProperties", {}), d.get("connectionProperties", {})
    if h.get("deviceType") == "iPhone" and h.get("reality") == "physical" and c.get("pairingState") == "paired" and c.get("tunnelState") != "unavailable":
        print(h["udid"]); break' "$TMP/devices.json")
fi
[ -z "$PHONE" ] && { echo "Connect your iPhone to this Mac and unlock it, then run this again."; exit 1; }

# The ready-made shortcut lists the chat and work apps that are on this iPhone. git ignores it.
# It is signed on this Mac with your Apple Account. SIGN=anyone sends it to Apple to be signed instead.
if [ ! -f App/Setup/LifeHub.shortcut ]; then
  TEAM=$(sed -n 's/.*DEVELOPMENT_TEAM = \([A-Z0-9]*\);.*/\1/p' LifeHub.xcodeproj/project.pbxproj | head -1)
  xcrun devicectl device info apps --device "$PHONE" --include-all-apps -q --json-output "$TMP/apps.json" >/dev/null
  APPS=$(python3 -c 'import json,sys
print(" ".join(a["bundleIdentifier"] for a in json.load(open(sys.argv[1]))["result"]["apps"]))' "$TMP/apps.json" 2>/dev/null)
  mkdir -p App/Setup
  python3 Shortcut/build.py "$TEAM" "$TMP/LifeHub.shortcut" $APPS
  shortcuts sign --mode "${SIGN:-people-who-know-me}" --input "$TMP/LifeHub.shortcut" --output App/Setup/LifeHub.shortcut 2>/dev/null \
    || echo "The ready-made shortcut couldn't be signed. LifeHub shows how to make it by hand instead."
fi

xcodebuild -project LifeHub.xcodeproj -scheme LifeHub -configuration Release \
  -destination "id=$PHONE" -derivedDataPath /tmp/LifeHubDevice -allowProvisioningUpdates -quiet build || exit 1
xcrun devicectl device install app --device "$PHONE" /tmp/LifeHubDevice/Build/Products/Release-iphoneos/LifeHub.app || exit 1
echo "LifeHub is on your iPhone."
