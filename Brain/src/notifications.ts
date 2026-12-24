import { appName, chatKey, newId, takeMessage, type Hub, type Outcome, type Reply } from './hub.ts';
import { readTrip } from './trips.ts';

/** What the iPhone passes on when a notification arrives. */
export interface Notice { app: string; title: string; subtitle: string; text: string }

const CHAT = /^(whatsapp|messages|teams|telegram|signal|slack|instagram|messenger|discord|google chat|linkedin|viber|wechat)/i;
const MAIL = /^(outlook|gmail|mail|yahoo mail|spark|proton mail)/i;
const WORK = /^(jira|github|gitlab|trello|asana|notion|linear|bitbucket|confluence|clickup|monday)/i;

const CODE = /\b(?:otp|one.?time (?:pass|code|pin)|(?:verification|security|login|sign.?in|confirmation) code|passcode)\b/i;
/** The app talking about itself, or something the calendar already covers. */
const CHATTER = /^(?:checking for|you (?:may )?have (?:\d+ |a |some )?(?:new|unread)|\d+ (?:new|unread)|new (?:message|mail|email)s?$|whatsapp web|backup|backing up|restoring|sending|sent$|incoming (?:voice|video|group)|calling|ringing)|\bis calling\b|\b(?:starts|starting) (?:in|now)\b|\bmeeting (?:has )?started\b|\bjoined the (?:chat|meeting|group)\b|\bchanged the group\b/i;
const REACTION = /^(?:reacted\b|(?:liked|loved|laughed at|disliked|emphasi[sz]ed|questioned) [“"'an]|[\p{Extended_Pictographic}\ufe0f\u200d\p{Emoji_Modifier}]+ to\b)|\breacted (?:to|with)\b/iu;
const MISSED = /\bmissed (?:a )?(?:group |voice |video |audio )*call\b/i;
const ASKS = /\?|\b(?:please|pls|plz|kindly|can you|could you|will you|would you|let me know|lmk|call me|call back|reply|respond|confirm|send me|share (?:me|the|your)|need (?:you|your|it|this|the)|asap|urgent|by (?:eod|today|tonight|tomorrow|noon|\d)|waiting for|remind|jaldi|bata(?:o|na|iye)?|bhej(?:o|na|iye|do)?|kab|kya|karo|kar do)\b/i;
/** Senders that are not people. */
const ROBOT = /\b(?:no.?reply|do.?not.?reply|team|support|alerts?|notifications?|news(?:letter)?|digest|info|service|services|care|help ?desk|offers?|deals?|store|shop|sales|marketing|billing|invoice|receipts?|bank|cards?|insurance|mutual funds?|securities|jobs?|careers|recruit\w*|academy|university|limited|ltd|pvt|llp|inc|official|verified|updates?|google|microsoft|apple|amazon|flipkart|linkedin|atlassian|jira|github|gitlab|trello|zoom|notion|slack|figma|canva|zerodha|kite|coin|sharepoint|onedrive|viva|power ?(?:bi|automate)|swiggy|zomato|blinkit|zepto|bigbasket|myntra|ajio|nykaa|meesho|uber|rapido|irctc|indigo|makemytrip|airtel|jio|phonepe|paytm|cred|hdfc|icici|sbi|kotak|indusind|netflix|hotstar|spotify|bookmyshow|practo|lenskart)\b/i;

const tidyText = (s: string) => s.normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();

/** Companies in India text from a name such as VM-HDFCBK-S. A last letter P marks a promotion. */
const COMPANY = /^(?:[A-Z]{2}-[A-Z0-9]{3,11}|[A-Z0-9]{6,11})(?:-([PSTG]))?$/;

/** A text message. Banks and companies write about money and bookings, a saved contact may be waiting for an answer. Without a sender it was shared by hand. */
export function takeText(hub: Hub, message: string, sender: string | null, now: number, tz: string): Outcome {
  if (sender === null) return takeMessage(hub, message, now, tz);
  const from = tidyText(sender);
  const heard: Hub = { ...hub, seen: { ...hub.seen, 'app:Messages': now } };
  const nothing = (said: string): Outcome => ({ hub: heard, said, changed: true, quiet: true });
  const read = (): Outcome => { const o = takeMessage(heard, message, now, tz); return o.changed ? o : nothing(o.said); };
  if (!from) return read();
  // A bank never texts from an ordinary phone number.
  if (/^\+?[\d\s()-]+$/.test(from)) return from.replace(/\D/g, '').length < 10 ? read() : nothing('That isn’t from a bank or a company');
  const company = COMPANY.exec(from);
  if (company) return company[1] === 'P' ? nothing('That’s an offer, not a payment') : read();
  return ROBOT.test(from) ? read() : takeChat(hub, 'Messages', from, '', tidyText(message), now);
}

/**
 * Works out whether someone is waiting for an answer. Only the name, the app and the time are kept.
 * The words themselves are looked at here and dropped.
 */
export function takeNotification(hub: Hub, notice: Notice, now: number, tz: string): Outcome {
  const app = appName(notice.app);
  const [title, subtitle, text] = [notice.title, notice.subtitle, notice.text].map((s) => tidyText(s ?? '')) as [string, string, string];
  if (!app || (!title && !text)) return { hub, said: 'Nothing in that notification', changed: false };
  if (/^messages$/i.test(app)) return takeText(hub, text, title, now, tz);
  if (readTrip(text, now, tz)) return takeMessage(hub, text, now, tz);
  return takeChat(hub, app, title, subtitle, text, now);
}

function takeChat(hub: Hub, app: string, title: string, subtitle: string, text: string, now: number): Outcome {
  const heard: Hub = { ...hub, seen: { ...hub.seen, [`app:${app}`]: now } };
  const same = (said: string): Outcome => ({ hub: heard, said, changed: true, quiet: true });
  if (CODE.test(`${title} ${text}`)) return same('That’s a one-time code, so nothing was kept');

  let who = title;
  let asks = ASKS.test(text);
  const missedCall = MISSED.test(`${title} ${text}`);
  const names = hub.settings.ownNames.flatMap((n) => n.toLowerCase().split(/\s+/)).filter((n) => n.length > 2);
  const mentionsOwner = /\bmentioned you\b|\breplied to you\b|@you\b/i.test(text) || names.some((n) => new RegExp(`(?:^|[^\\p{L}])@?${n.replace(/[^\p{L}]/gu, '')}(?:[^\\p{L}]|$)`, 'iu').test(text));

  if (WORK.test(app)) {
    const m = /^(.{2,40}?) (?:mentioned you|assigned|requested (?:your|a) review|requested changes|commented|replied|added you)\b/i.exec(text) ?? /^(.{2,40}?) (?:mentioned you|assigned|requested your review)\b/i.exec(title);
    if (!m) return same('Nothing to answer');
    who = m[1]!; asks = true;
  } else if (CHAT.test(app)) {
    const joined = /^(.+?) @ (.+)$/.exec(title);
    if (joined) who = joined[1]!;
    if ((joined || subtitle) && !mentionsOwner && !missedCall) return same('Group messages count only when they mention you');
    if (joined || subtitle) asks = true;
  } else if (!MAIL.test(app)) return same('Nothing to add from that app');

  if (!missedCall && (CHATTER.test(text) || REACTION.test(text))) return same('Nothing to answer');
  if (!who || who.toLowerCase() === app.toLowerCase() || /@.+\./.test(who) || ROBOT.test(who)) return same('That isn’t from a person');
  who = who.slice(0, 40);
  if (hub.settings.ignoredChats.includes(chatKey(app, who))) return same('You asked to ignore this chat');

  const before = hub.replies.find((r) => r.auto && r.app === app && r.who.toLowerCase() === who.toLowerCase());
  const next: Reply = before
    // Someone who has written three times has been waiting since the first.
    ? { ...before, auto: { count: before.auto!.count + 1, asks: before.auto!.asks || asks, missedCall: before.auto!.missedCall || missedCall } }
    : { id: newId(now), who, app, text: '', at: now, auto: { count: 1, asks, missedCall } };
  const quiet = !!before && before.auto!.asks === next.auto!.asks && before.auto!.missedCall === next.auto!.missedCall;
  return { changed: true, quiet, said: `${who} is waiting on ${app}`, hub: { ...heard, replies: before ? hub.replies.map((r) => (r === before ? next : r)) : [...hub.replies, next] } };
}
