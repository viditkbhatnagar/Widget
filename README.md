# Widget

LifeHub is an iPhone app with Home Screen and Lock Screen widgets. It looks at your work, messages, spending, food, health and investments together, and shows the one thing that matters now.

It all runs on the iPhone. There is no server and no account to make.

## What it reads

| Source | How |
| --- | --- |
| Payments, bills, SIPs, trains and flights | Bank and booking texts, passed on by a Shortcuts automation |
| Who is waiting for a reply | Notifications from WhatsApp, Teams, Outlook and others, passed on by Shortcuts (iOS 27) |
| Calls, reminders and birthdays | The calendars already on the iPhone |
| Steps, activity and sleep | Apple Health |
| Shares and mutual funds | A Zerodha holdings file, then daily prices from AMFI, NSE and BSE |
| Meals | Typed or spoken, with the energy estimated on the phone |
| Weather and air quality | Open-Meteo |
| Work due | Jira, GitLab, GitHub and Trello, each with a token you create |
| Unread mail from people | Any number of Gmail accounts, each with an app password |

Text messages and notifications are read on the phone and then dropped. Only the result is kept, such as the shop and the amount. Tokens stay in the iPhone's Keychain. LifeHub never pays, trades or sends anything.

## Build it

You need a Mac with Xcode 27 and an iPhone on iOS 26 or later.

1. Open `LifeHub.xcodeproj`. For each target, choose your own team and bundle identifier, and change the App Group to match.
2. Connect the iPhone and run `./install.sh`.

With a free Apple account the app stops opening after 7 days. Run `./install.sh` again to renew it. Your data stays.

## What is where

- `App` holds the app's screens and its Siri and Shortcuts actions.
- `Widget` holds the widgets, and `Share` holds the Share button's page.
- `Shared` holds what all three use, including `brain.js`.
- `Brain` holds the logic in TypeScript, with its tests. It builds into `Shared/brain.js`.

```sh
cd Brain
npm install
npm test
npm run build
```

`Screenshots/capture.sh` takes pictures in the simulator with an invented day.
