# Widget

LifeHub is an iPhone app with Home Screen and Lock Screen widgets. It looks at your work, messages, spending, food, health and investments together, and shows the one thing that matters now.

It all runs on the iPhone. There is no server and no account to make.

<img src="Screenshots/home.png" width="240" alt="LifeHub widgets on the Home Screen"> <img src="Screenshots/lock.png" width="240" alt="LifeHub widgets on the Lock Screen"> <img src="Screenshots/today.png" width="240" alt="The Today page"> <img src="Screenshots/money.png" width="240" alt="The Money page"> <img src="Screenshots/health.png" width="240" alt="The Health page">

The pictures show an invented day.

## The dial

The ring is the day, from midnight to midnight: sleep in blue, calls as solid blocks, the best free stretch dotted, and an orange hand for now. In the app it is real 3D metal that catches the light as you tilt the phone. Drag its hand to see any part of the day.

## What it reads

| Source | How |
| --- | --- |
| Payments, bills, SIPs, trains and flights | Bank and booking texts, handed over by a shortcut |
| Who is waiting for a reply | Notifications from WhatsApp, Teams, Outlook and others, handed over by the same shortcut |
| Calls, reminders and birthdays | The calendars already on the iPhone |
| Steps and sleep | Apple Health |
| Shares and mutual funds | A Zerodha holdings file, then daily prices from AMFI, NSE and BSE |
| Meals | Typed or spoken, with the energy estimated on the phone |
| Weather and air quality | Open-Meteo, for a position rounded to about 10 km |
| Work due | Jira, GitLab, GitHub and Trello, each with a token you create |
| Unread mail from people | Any number of Gmail accounts, each with an app password |

Texts and notifications are read on the phone and then dropped. Only the result is kept, such as the shop and the amount, or who wrote and when. Tokens stay in the iPhone's Keychain. LifeHub never pays, trades or sends anything.

## Build it

You need a Mac with Xcode 27 and an iPhone on iOS 27.

1. Open `LifeHub.xcodeproj`. For each target, choose your own team and bundle identifier, and change the App Group to match. Change the same names in `Shortcut/build.py`.
2. Connect the iPhone and run `sh install.sh`.

With a free Apple account the app stops opening after 7 days. Run `sh install.sh` again to renew it. Your data stays.

`install.sh` also makes the shortcut that hands over texts and notifications, for the chat and work apps on that iPhone. It is signed on your Mac with your Apple Account, so git ignores it. If that fails, `SIGN=anyone sh install.sh` sends the file to Apple to be signed, or you can make the shortcut by hand with the steps in the app.

## What is where

- `App` holds the app's screens, the 3D scenes and the Siri and Shortcuts actions.
- `Widget` holds the widgets, and `Share` holds the Share button's page.
- `Shared` holds what all three use, including `brain.js`.
- `Brain` holds the logic in TypeScript, with its tests. It builds into `Shared/brain.js`.
- `Shortcut` writes the shortcut.
- `Checks` tests the mail reader and the work tools against pretend servers. Run `sh Checks/run.sh`.

```sh
cd Brain
npm install
npm test
npm run build
```

`sh Screenshots/capture.sh` takes pictures in the simulator with an invented day.
