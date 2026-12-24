#!/bin/sh
# Tests the mail reader against a pretend Gmail server, and the work tools against pretend answers. Nothing goes online.
cd "$(dirname "$0")" || exit 1
BUILD=$(mktemp -d)
swiftc -swift-version 5 -enable-bare-slash-regex main.swift ../Shared/Gmail.swift ../Shared/OnlineReaders.swift -o "$BUILD/check" || exit 1
python3 pretend_gmail.py & SERVER=$!
sleep 1; "$BUILD/check"; RESULT=$?
kill $SERVER; exit $RESULT
