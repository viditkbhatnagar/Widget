#!/bin/sh
# Builds LifeHub for the simulator and takes pictures of it with the sample day.
# Usage: capture.sh [name page time look]...   for example: capture.sh today today 10:05 light
A=com.viditkbhatnagar.lifehub
first() { grep -E 'iPhone' | grep -oE '[0-9A-F]{8}(-[0-9A-F]{4}){3}-[0-9A-F]{12}' | tail -1; }
D=${SIM:-$(xcrun simctl list devices booted | first)}; D=${D:-$(xcrun simctl list devices available | first)}
cd "$(dirname "$0")" || exit 1
xcrun simctl bootstatus $D -b >/dev/null 2>&1
xcodebuild -project ../LifeHub.xcodeproj -scheme LifeHub -configuration Debug -destination "platform=iOS Simulator,id=$D" -derivedDataPath /tmp/LifeHubSim -quiet build 2>&1 | grep -E "error:|warning: [^n]" | sort -u
xcrun simctl install $D /tmp/LifeHubSim/Build/Products/Debug-iphonesimulator/LifeHub.app
xcrun simctl status_bar $D override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
[ $# -eq 0 ] && set -- widgets widgets 12:20 light today today 10:05 light money money 12:20 light connect connect 12:20 light
while [ $# -ge 4 ]; do
  [ "$4" = "$LOOK" ] || { xcrun simctl ui $D appearance "$4"; LOOK=$4; sleep 2; }
  xcrun simctl terminate $D $A >/dev/null 2>&1
  SIMCTL_CHILD_LIFEHUB_FULL=$FULL SIMCTL_CHILD_LIFEHUB_SAMPLE=1 SIMCTL_CHILD_LIFEHUB_SHOT=$2 SIMCTL_CHILD_LIFEHUB_TIME=$3 xcrun simctl launch $D $A >/dev/null
  sleep ${PAUSE:-3}
  xcrun simctl io $D screenshot "$1.png" >/dev/null 2>&1
  shift 4
done
xcrun simctl ui $D appearance light
echo FINISHED
