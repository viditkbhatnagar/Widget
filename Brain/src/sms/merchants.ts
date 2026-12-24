export type Category =
  | 'food_order' | 'groceries' | 'eating_out' | 'transport' | 'travel' | 'shopping' | 'bills' | 'subscriptions'
  | 'medical' | 'rent' | 'fun' | 'fitness' | 'fees' | 'people' | 'cash' | 'other';
export type Nature = 'spend' | 'refund' | 'income' | 'investment' | 'card_payment' | 'own_transfer' | 'cash';

export const CATEGORY_NAMES: Record<Category, string> = {
  food_order: 'Food orders', groceries: 'Groceries', eating_out: 'Eating out', transport: 'Transport', travel: 'Travel',
  shopping: 'Shopping', bills: 'Bills', subscriptions: 'Subscriptions', medical: 'Medical', rent: 'Rent', fun: 'Fun',
  fitness: 'Fitness', fees: 'Fees', people: 'People', cash: 'Cash', other: 'Other',
};

/** Tried in order, so a more specific name comes before a broader one. */
const KNOWN: [RegExp, string | null, Category][] = [
  [/instamart/, 'Instamart', 'groceries'],
  [/swiggy/, 'Swiggy', 'food_order'],
  [/zomato/, 'Zomato', 'food_order'],
  [/domino/, "Domino's", 'food_order'],
  [/zepto ?cafe/, 'Zepto Cafe', 'food_order'],
  [/eatclub|box ?8|faasos|behrouz|eatsure|rebel foods/, null, 'food_order'],
  [/blinkit|grofers/, 'Blinkit', 'groceries'],
  [/zepto|kiranakart/, 'Zepto', 'groceries'],
  [/big ?basket|bb ?now|innovative retail/, 'bigbasket', 'groceries'],
  [/licious/, 'Licious', 'groceries'],
  [/fresh ?to ?home/, 'FreshToHome', 'groceries'],
  [/milk ?basket/, 'Milkbasket', 'groceries'],
  [/avenue supe|d ?-?mart\b/, 'DMart', 'groceries'],
  [/jio ?mart|reliance (fresh|smart|retail)|country delight|nature'?s basket/, null, 'groceries'],
  [/uber/, 'Uber', 'transport'],
  [/\bola\b|ola ?cabs|ani tech/, 'Ola', 'transport'],
  [/rapido|roppen/, 'Rapido', 'transport'],
  [/dmrc|metro|namma yatri|blu ?smart|park ?smart|park ?plus|fastag|\bnetc\b/, null, 'transport'],
  [/bpcl|hpcl|iocl|indian ?oil|petrol|fuel|nayara|shell\b/, null, 'transport'],
  [/irctc|indian railways/, 'IRCTC', 'travel'],
  [/make ?my ?trip|\bmmt\b/, 'MakeMyTrip', 'travel'],
  [/goibibo|cleartrip|ease ?my ?trip|ixigo|indigo|interglobe|air india|akasa|spicejet|airbnb|booking\.com|\boyo\b|redbus/, null, 'travel'],
  [/netflix/, 'Netflix', 'subscriptions'],
  [/spotify|hotstar|jio ?cinema|prime video|youtube|google ?\*|google play|playstore|itunes|apple\.com|apple media|openai|chatgpt|anthropic|claude|github|cursor|notion|figma|adobe|linkedin|perplexity|jetbrains/, null, 'subscriptions'],
  [/amazon/, 'Amazon', 'shopping'],
  [/flipkart/, 'Flipkart', 'shopping'],
  [/myntra|ajio|nykaa|meesho|\bzara\b|inditex|hennes|lenskart|decathlon|croma|\bikea\b|uniqlo|tata ?cliq|titan/, null, 'shopping'],
  [/rentomojo|furlenco|\brent\b/, null, 'rent'],
  [/airtel|\bjio\b|jio ?postpaid|jio ?fiber|vodafone|\bbsnl\b|electric|\bbses\b|uppcl|msedcl|\bnpcl\b|tata power|adani|\bigl\b|\bpng\b|gas\b|broadband|act fibernet|insur|\blic\b|lichous|hdfc life|no ?broker|society|maintenance/, null, 'bills'],
  [/apollo|1mg|pharm|netmeds|medplus|hospital|clinic|diagnos|path ?lab|max ?(health|hosp)/, null, 'medical'],
  [/book ?my ?show|\bpvr\b|\binox\b|district|game ?on/, null, 'fun'],
  [/cult ?fit|\bgym\b|fitness/, null, 'fitness'],
  [/charges?\b|\bfees?\b|\bgst\b|penalty/, null, 'fees'],
  [/starbucks|third wave|chaayos|haldiram|cafe|coffee|restaurant|bakery|dhaba|kitchen|\bbar\b|foods?\b|biryani|burger|pizza|\bkfc\b|mcdonald|burgrill|dineout|eazydiner/, null, 'eating_out'],
];

const INVESTING = /indian clearing corp|\biccl\b|nse clearing|\bnsccl\b|national ?securities ?clear|zerodha|\bcoin by\b|\bgroww?\b|\bbse (star|ltd|limited)\b|mutual ?fund|smallcase|ind ?money|\bvested\b|\bkuvera\b|\bcams\b|\bkfin|\bnps\b|\bppf\b/;
const CARD_BILL = /^cred$|cred ?club|credit ?card ?(bill|payment|pay)?$|\bcc ?(bill )?pay(ment)?\b|card ?(bill )?payment|^sbi ?cards?$/;

const TAIL = /\b(private|pvt|limited|limi|ltd|technologies|technology|internet|services|serv|payments?|pay|india|ind|in|bangalore|bengaluru|banga|mumbai|delhi|gurgaon|gurugram|noida|pune)\b\.?/gi;

function titleCase(s: string): string {
  return s.replace(/\S+/g, (w) => (/[a-z]/.test(w) ? w : w.length <= 3 && !/[AEIOU]/.test(w) ? w : w[0]! + w.slice(1).toLowerCase()));
}

/** Turns "SWIGGY.STORES@axb" or "..AMAZON PAY INDIA_" into a readable name. */
export function cleanMerchant(raw: string): { name: string; person: boolean } {
  let s = raw.trim().replace(/^[a-z]{3,5}[a-z0-9]*\d{6,}[-*]/i, '').replace(/^[\d.\s*_/-]+(?=[a-z])/i, '').replace(/\*\d+$/, '').replace(/[\s._*/-]+$/, '');
  let person = false;
  if (s.includes('@')) {
    let handle = s.split('@')[0]!.replace(/^credpay[.-]/i, '');
    if (/^\+?\d{10,12}([.-]\d)?$/.test(handle)) return { name: `Phone ending ${handle.replace(/\D/g, '').slice(-4)}`, person: true };
    if (/^(paytmqr|bharatpe|q\d|vyapar|gpay-|phonepeqr|yespay)/i.test(handle)) return { name: 'Shop (UPI code)', person: false };
    handle = handle.replace(/\.(razorpay|rzp|payu|stores?|order|bd|cf)\b.*/i, '').replace(/[._-]+/g, ' ').replace(/\d{4,}/g, ' ');
    s = handle.trim().replace(/\b[a-z]/g, (c) => c.toUpperCase()) || 'UPI payment';
    person = !/\b(store|shop|mart|order|pay|online)\b/i.test(s);
  }
  s = s.replace(/\s{2,}/g, ' ').replace(/^x(?=[A-Z][a-z])/, '');
  const trimmed = s.replace(TAIL, ' ').replace(/\s{2,}/g, ' ').trim();
  if (trimmed.length >= 3) s = trimmed;
  return { name: titleCase(s).slice(0, 48), person };
}

export function classify(rawName: string, instrument: string): { name: string; category: Category; nature: Nature } {
  const raw = rawName.toLowerCase().replace(/credpay[.-]/, '');
  const { name, person } = cleanMerchant(rawName);
  const lower = `${raw} ${name.toLowerCase()}`;
  if (instrument === 'atm') return { name: 'Cash withdrawal', category: 'cash', nature: 'cash' };
  if (CARD_BILL.test(name.toLowerCase()) || /cred\.?club@|^cred@/.test(raw)) return { name, category: 'other', nature: 'card_payment' };
  if (INVESTING.test(lower)) return { name: /\bgroww?\b/.test(lower) ? 'Groww' : name, category: 'other', nature: 'investment' };
  for (const [pattern, known, category] of KNOWN) {
    if (pattern.test(lower)) return { name: known ?? name, category, nature: 'spend' };
  }
  return { name, category: person ? 'people' : 'other', nature: 'spend' };
}
