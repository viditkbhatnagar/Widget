import { describe, expect, it } from 'vitest';
import { act, emptyHub, takeMessage, type Hub } from '../src/hub.ts';
import { look } from '../src/look.ts';
import { takeNotification, takeText } from '../src/notifications.ts';
import { at } from '../src/time.ts';

const tz = 'Asia/Kolkata';
const day = '2026-12-24';
const now = at(day, '12:00', tz);
const HOUR = 3_600_000;
const notice = (hub: Hub, app: string, title: string, text: string, subtitle = '', when = now) => takeNotification(hub, { app, title, subtitle, text }, when, tz);
const owner = act(emptyHub(), { do: 'settings', settings: { ownNames: ['Asha Verma'] } }, now, tz).hub;

describe('who is waiting', () => {
  it('notes a person on WhatsApp, and keeps none of their words', () => {
    const { hub, said } = notice(owner, 'WhatsApp', 'Anita Rao', 'Can you send the final numbers for the merger?');
    expect(said).toBe('Anita Rao is waiting on WhatsApp');
    expect(JSON.stringify(hub)).not.toMatch(/merger|numbers/);
    expect(look(hub, now, tz).replies).toMatchObject([{ who: 'Anita Rao', app: 'WhatsApp', text: 'Asked you something', auto: true }]);
  });
  it('counts one person once, however many messages they send', () => {
    let hub = notice(owner, 'WhatsApp', 'Ravi', 'Hi').hub;
    hub = notice(hub, 'WhatsApp', 'Ravi', 'Are you free?', '', now + 60_000).hub;
    expect(hub.replies).toHaveLength(1);
    expect(look(hub, now + 60_000, tz).replies[0]!.text).toBe('2 messages, asked you something');
    expect(hub.replies[0]!.at).toBe(now);
  });
  it('knows Teams, Outlook and Gmail', () => {
    let hub = notice(owner, 'Microsoft Teams', 'Ravi Kumar', 'please review the doc').hub;
    hub = notice(hub, 'Outlook', 'Meera Shah', 'Hi Asha, sharing the updated deck', 'Deck for Monday').hub;
    hub = notice(hub, 'Gmail', 'Sam Lee', 'Following up on this', 'Contract').hub;
    expect(look(hub, now, tz).tiles[1]).toMatchObject({ figure: '3', unit: 'waiting', note: '1 Teams, 1 Outlook' });
  });
  it('leaves out groups unless they mention the owner', () => {
    expect(notice(owner, 'WhatsApp', 'Ravi', 'lunch?', 'Office friends').hub.replies).toHaveLength(0);
    expect(notice(owner, 'WhatsApp', 'Ravi @ Office friends', 'lunch?').hub.replies).toHaveLength(0);
    expect(notice(owner, 'WhatsApp', 'Ravi', '@Asha are you coming', 'Office friends').hub.replies).toMatchObject([{ who: 'Ravi' }]);
    expect(notice(owner, 'Teams', 'Ravi Kumar', 'Ravi mentioned you in General', 'General').hub.replies).toHaveLength(1);
  });
  it('leaves out codes, reactions, robots and the apps talking about themselves', () => {
    for (const [app, title, text] of [
      ['WhatsApp', 'Anita Rao', '482913 is your verification code'], ['WhatsApp', 'Anita Rao', 'Reacted 👍 to: “Done”'], ['WhatsApp', 'WhatsApp', 'Checking for new messages'], ['WhatsApp', 'WhatsApp', 'You may have new messages'],
      ['Teams', 'Weekly sync', 'Meeting started'], ['Teams', 'Design review', 'Starts in 15 minutes'], ['Gmail', 'LinkedIn Job Alerts', '30+ new jobs in Pune'], ['Outlook', 'no-reply@example.com', 'Your report is ready'], ['Gmail', 'HDFC Bank', 'Your statement is here'], ['Swiggy', 'Order on the way', 'Your food will arrive in 10 minutes'],
    ] as const) expect(notice(owner, app, title, text).hub.replies, `${title}: ${text}`).toHaveLength(0);
  });
  it('notes a missed call', () => expect(look(notice(owner, 'WhatsApp', 'Mum', 'Missed voice call').hub, now, tz).replies[0]).toMatchObject({ who: 'Mum', text: 'Missed call' }));
  it('notes a mention in a work tool, by the person’s name', () => {
    expect(notice(owner, 'Jira', 'FC-12 Fix sign-in', 'Meera Shah mentioned you: can you check').hub.replies).toMatchObject([{ who: 'Meera Shah', app: 'Jira' }]);
    expect(notice(owner, 'Jira', 'FC-12 Fix sign-in', 'Status changed to Done').hub.replies).toHaveLength(0);
  });
  it('clears an app’s messages once that app has been opened, but not what was shared by hand', () => {
    let hub = notice(notice(owner, 'WhatsApp', 'Ravi', 'Hi').hub, 'Teams', 'Meera', 'Hi').hub;
    hub = act(hub, { do: 'reply', who: 'Anita', app: 'WhatsApp', text: 'Numbers?' }, now, tz).hub;
    hub = act(hub, { do: 'seen-app', app: 'WhatsApp' }, now, tz).hub;
    expect(hub.replies.map((r) => r.who)).toEqual(['Meera', 'Anita']);
    expect(act(hub, { do: 'seen-app', app: 'WhatsApp' }, now, tz).changed).toBe(false);
  });
  it('can ignore a chat for good', () => {
    let hub = notice(owner, 'WhatsApp', 'Society Notices', 'Water off at 2').hub;
    hub = act(hub, { do: 'ignore-chat', id: hub.replies[0]!.id }, now, tz).hub;
    expect(notice(hub, 'WhatsApp', 'Society Notices', 'Back on').hub.replies).toHaveLength(0);
  });
  it('nags only about messages that ask for something', () => {
    const quiet = notice(owner, 'WhatsApp', 'Ravi', 'Thanks!').hub;
    expect(look(quiet, now + 4 * HOUR, tz).signals).toHaveLength(0);
    const asked = notice(owner, 'WhatsApp', 'Ravi', 'Can you call me?').hub;
    expect(look(asked, now + 4 * HOUR, tz).signals[0]!.text).toBe('Ravi is still waiting for a reply on WhatsApp.');
  });
  it('links a message to the next meeting with that person', () => {
    let hub = act(owner, { do: 'calendar', reminders: [], birthdays: [], calls: [{ title: 'Planning', start: at(day, '17:00', tz), end: at(day, '17:30', tz), calendar: 'Work', people: ['ravi.kumar@example.com'] }] }, now, tz).hub;
    hub = notice(hub, 'Teams', 'Ravi Kumar', 'Shared the sheet').hub;
    expect(look(hub, now, tz).headline).toBe('Reply to Ravi Kumar on Teams before “Planning” at 5 pm.');
  });
  it('reads a booking or a bank text that arrives as a notification', () => {
    expect(notice(owner, 'IndiGo', 'Booking confirmed', 'Your IndiGo booking is confirmed. PNR: X1Y2Z3, 6E 2134 DEL-PNQ on 28 Dec 26 at 07:40 hrs.').hub.trips).toHaveLength(1);
    expect(notice(owner, 'Messages', 'VM-HDFCBK', 'Sent Rs.240.00 From HDFC Bank A/C *1234 To BLINKIT On 24/12/26 Ref 700000000001').hub.payments).toHaveLength(1);
  });
});

it('asks for the widgets to be drawn again only when there is something new to show', () => {
  const quiet = (hub: Hub, title: string, text: string, subtitle = '') => !!notice(hub, 'WhatsApp', title, text, subtitle).quiet;
  expect(quiet(owner, 'Ravi', 'Hi')).toBe(false);
  const hub = notice(owner, 'WhatsApp', 'Ravi', 'Hi').hub;
  expect(quiet(hub, 'Ravi', 'I am home')).toBe(true);
  expect(quiet(hub, 'Ravi', 'Can you call?')).toBe(false);
  expect(quiet(owner, 'Ravi', 'lunch', 'Office friends')).toBe(true);
  expect(takeText(owner, 'Your bill is ready', 'AD-AIRTEL-S', now, tz)).toMatchObject({ changed: true, quiet: true });
});

describe('texts and who sent them', () => {
  const paid = 'Sent Rs.240.00 From HDFC Bank A/C *1234 To BLINKIT On 24/12/26 Ref 700000000001';
  const text = (sender: string | null, message = paid) => takeText(owner, message, sender, now, tz).hub;
  it('believes banks, short codes and messages shared by hand', () => {
    for (const sender of ['VM-HDFCBK', 'AD-HDFCBK-S', 'JX-HDFCBK-T', 'HDFCBK', 'HDFC Bank', '567678', '', null]) expect(text(sender).payments, String(sender)).toHaveLength(1);
  });
  it('doesn’t believe a phone number that claims to be a bank, or a promotion', () => {
    for (const sender of ['+91 98765 43210', '9876543210', 'VM-HDFCBK-P']) expect(text(sender).payments, sender).toHaveLength(0);
  });
  it('notes a saved contact who writes a text, and keeps none of the words', () => {
    const hub = text('Mum', 'Call me when you are home');
    expect(hub.replies).toMatchObject([{ who: 'Mum', app: 'Messages', text: '', auto: { asks: true } }]);
    expect(text('MUM', 'Call me when you are home').replies).toHaveLength(1);
    expect(text('Mum').payments).toHaveLength(0);
    expect(JSON.stringify(hub)).not.toMatch(/home/);
  });
  it('remembers only that a text arrived when there is nothing in it', () => {
    const hub = text('AD-AIRTEL-S', '482913 is your one-time password for sign in');
    expect(hub).toEqual({ ...owner, seen: { 'app:Messages': now } });
    expect(takeText(owner, 'hello', null, now, tz).changed).toBe(false);
  });
});

it('asks about food that was paid for and never logged', () => {
  const evening = at(day, '20:00', tz);
  let hub = takeMessage(emptyHub(), 'Spent INR 420 Axis Bank Card no. XX1357 24-12-26 20:00:00 IST SWIGGY Avl Limit: INR 1000', evening, tz).hub;
  const later = evening + HOUR;
  expect(look(hub, later, tz).headline).toBe('You paid Swiggy at 8 pm, and no meal is logged since. Tap + to add it.');
  hub = act(hub, { do: 'meal', what: 'Paneer roll' }, later, tz).hub;
  expect(look(hub, later, tz).signals).toHaveLength(0);
});
