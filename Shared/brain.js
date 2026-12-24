"use strict";
var LifeHub = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: !0 });
  }, __copyProps = (to, from, except, desc) => {
    if (from && typeof from == "object" || typeof from == "function")
      for (let key2 of __getOwnPropNames(from))
        !__hasOwnProp.call(to, key2) && key2 !== except && __defProp(to, key2, { get: () => from[key2], enumerable: !(desc = __getOwnPropDesc(from, key2)) || desc.enumerable });
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: !0 }), mod);

  // src/brain.ts
  var brain_exports = {};
  __export(brain_exports, {
    action: () => action,
    holdings: () => holdings,
    knowsMeal: () => knowsMeal,
    message: () => message,
    notification: () => notification,
    prices: () => prices,
    sample: () => sample,
    screen: () => screen,
    timeline: () => timeline,
    turns: () => turns,
    wanted: () => wanted
  });

  // src/food.ts
  var FOODS = [
    // Dishes that already include whatever is named before them, such as "paneer roll"
    [/(?:[a-z]+ )*(?:rolls?|wraps?|frankies?)\b/, 380, 14],
    [/(?:[a-z]+ )*shawarmas?\b/, 480, 24],
    [/(?:[a-z]+ )*sandwich(?:es)?\b/, 300, 11],
    [/(?:[a-z]+ )*burgers?\b/, 480, 20],
    [/(?:[a-z]+ )*pizzas?\b/, 285, 12],
    [/(?:[a-z]+ )*pasta\b/, 420, 13],
    [/(?:[a-z]+ )*(?:noodles|maggi|chow ?mein)\b/, 380, 9],
    [/(?:[a-z]+ )*salads?\b/, 150, 5],
    [/(?:[a-z]+ )*soups?\b/, 120, 5],
    [/(?:[a-z]+ )*momos?\b/, 45, 2],
    [/(?:[a-z]+ )*thali\b/, 800, 25],
    [/chicken biryani|mutton biryani/, 560, 26],
    [/(?:[a-z]+ )*biryani/, 450, 12],
    [/(?:[a-z]+ )*(?:pulao|fried rice)/, 350, 8],
    [/khichdi/, 280, 9],
    [/curd rice/, 270, 7],
    [/butter naan/, 310, 8],
    [/naan/, 260, 8],
    [/(aloo|gobi|paneer|stuffed|methi) paratha/, 300, 7],
    [/paratha/, 230, 5],
    [/\b(roti|chapati|phulka)/, 105, 3],
    [/puri|poori/, 140, 2],
    [/kulcha/, 270, 7],
    [/masala dosa/, 340, 7],
    [/dosa/, 170, 4],
    [/idli/, 60, 2],
    [/vada pav/, 290, 6],
    [/medu vada|\bvada/, 135, 4],
    [/uttapam/, 230, 6],
    [/upma/, 250, 6],
    [/poha/, 250, 5],
    [/dhokla/, 160, 7],
    [/pav bhaji/, 420, 11],
    [/chole bhature/, 600, 15],
    [/\b(rice|chawal)\b/, 205, 4],
    [/dal makhani/, 280, 11],
    [/\b(dal|daal|sambar)\b/, 180, 9],
    [/kadhi/, 150, 5],
    [/rajma|chole|chana/, 260, 12],
    [/paneer (butter masala|tikka masala|makhani)|shahi paneer/, 400, 14],
    [/paneer (tikka|bhurji)/, 290, 18],
    [/palak paneer/, 280, 14],
    [/paneer/, 280, 17],
    [/butter chicken/, 440, 28],
    [/chicken (curry|masala|tikka|breast)|(grilled|tandoori) chicken/, 290, 32],
    [/\bchicken\b/, 280, 28],
    [/fish( curry| fry)?/, 230, 25],
    [/mutton( curry)?/, 340, 26],
    [/kebabs?/, 250, 18],
    [/egg curry/, 240, 14],
    [/egg bhurji/, 220, 14],
    [/\b(omelette|omelet)/, 190, 13],
    [/\beggs?\b/, 75, 6],
    [/(mixed veg|bhindi|aloo|gobi)? ?(sabzi|sabji)|mixed veg|bhindi|aloo( gobi)?|gobi/, 140, 4],
    [/raita/, 90, 4],
    [/\b(curd|dahi|yog(h)?urt)\b/, 100, 6],
    [/buttermilk|chaas/, 45, 2],
    [/lassi/, 220, 7],
    [/samosa/, 260, 4],
    [/fries/, 320, 4],
    [/papad/, 45, 3],
    [/chutney/, 40, 1],
    [/pickle|achar/, 20, 0],
    [/sprouts/, 120, 9],
    [/oats|porridge/, 220, 8],
    [/cornflakes|cereal|muesli/, 240, 7],
    [/peanut butter/, 95, 4],
    [/(brown |multigrain )?(toast|bread)/, 80, 3],
    [/protein shake|whey/, 150, 25],
    [/smoothie/, 230, 7],
    [/banana/, 105, 1],
    [/apple/, 95, 0],
    [/mango/, 150, 1],
    [/\bfruits?\b/, 100, 1],
    [/almonds|nuts|cashews?|peanuts/, 165, 6],
    [/biscuits?|cookies?/, 60, 1],
    [/chocolate/, 210, 3],
    [/ice ?cream|kulfi/, 210, 4],
    [/kheer/, 230, 6],
    [/gulab jamun|rasgulla|jalebi|la(d)?doo|barfi|sweet/, 150, 2],
    [/cake|pastry/, 320, 4],
    [/black (coffee|tea)|green tea|lemon tea/, 5, 0],
    [/(masala )?\b(chai|tea)\b/, 80, 2],
    [/cappuccino|latte/, 140, 8],
    [/coffee/, 60, 2],
    [/\bmilk\b/, 150, 8],
    [/juice/, 120, 1],
    [/coconut water/, 45, 0],
    [/nimbu pani|lemonade/, 60, 0],
    [/\b(diet|zero) (coke|pepsi)|(coke|pepsi) zero/, 1, 0],
    [/coke|pepsi|cola|soft drink/, 140, 0],
    [/butter|ghee/, 60, 0]
  ], WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, half: 0.5, couple: 2 }, FILLER = /\b(?:\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|half|couple|of|the|some|my|had|ate|for|and|with|plus|extra|small|medium|large|big|full|plain|fresh|hot|cold|homemade|home|made|veg|cup|cups|glass|glasses|bowls?|plates?|katoris?|pieces?|pcs?|slices?|servings?|breakfast|lunch|dinner|snacks?|today|[a-z]{1,2})\b|[^a-z ]/g;
  function estimateFood(what) {
    let kcal = 0, protein = 0, known = !1, complete = !0;
    for (let part of what.toLowerCase().split(/,|\band\b|\bwith\b|\+|&/)) {
      let amount = /\b(\d+(?:\.\d+)?)\b/.exec(part)?.[1], word2 = Object.keys(WORDS).find((w) => new RegExp(`\\b${w}\\b`).test(part)), times = Math.min(12, amount ? Number(amount) : word2 ? WORDS[word2] : 1), rest = part;
      for (let food = FOODS.find(([p]) => p.test(rest)); food; food = FOODS.find(([p]) => p.test(rest)))
        rest = rest.replace(food[0], " "), kcal += food[1] * times, protein += food[2] * times, known = !0, times = 1;
      rest.replace(FILLER, " ").trim() && (complete = !1);
    }
    return known ? { kcal: Math.round(kcal / 10) * 10, protein: Math.round(protein), complete } : null;
  }

  // src/prices.ts
  var MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  function isoDay(text) {
    let m = /^(\d{1,2})-([a-z]{3})-(\d{4})$/i.exec(text.trim());
    if (!m) return /^\d{4}-\d{2}-\d{2}$/.test(text.trim()) ? text.trim() : null;
    let month = MONTHS.indexOf(m[2].toLowerCase()) + 1;
    return month ? `${m[3]}-${String(month).padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
  }
  function fundPrices(file, wanted2) {
    let lines = file.split(/\r?\n/), header = lines[0].split(";").map((h) => h.trim().toLowerCase()), priceAt = header.findIndex((h) => h.startsWith("net asset value")), dayAt2 = header.indexOf("date"), isinAt = header.flatMap((h, i) => h.startsWith("isin") ? [i] : []);
    if (priceAt < 0 || dayAt2 < 0 || !isinAt.length) return [];
    let found = [];
    for (let line of lines.slice(1)) {
      let cells = line.split(";");
      if (cells.length < header.length) continue;
      let isin = isinAt.map((i) => cells[i].trim()).find((c) => wanted2.has(c));
      if (!isin) continue;
      let day = isoDay(cells[dayAt2]), price = Number(cells[priceAt]);
      day && price > 0 && found.push({ isin, day, price, previous: null });
    }
    return found;
  }
  function rows(file) {
    let [head, ...lines] = file.trim().split(/\r?\n/), names = head.split(",").map((h) => h.trim());
    return lines.map((line) => {
      let cells = line.split(",");
      return Object.fromEntries(names.map((n, i) => [n, (cells[i] ?? "").trim()]));
    });
  }
  function nsePrices(file, bySymbol) {
    return rows(file).flatMap((r) => {
      let isin = bySymbol.get(r.SYMBOL ?? ""), day = isoDay(r.DATE1 ?? ""), price = Number(r.CLOSE_PRICE);
      return !isin || !day || !(price > 0) || !/^(EQ|BE|BZ|SM|ST|E1|IV|RR|GB)$/.test(r.SERIES ?? "") ? [] : [{ isin, day, price, previous: Number(r.PREV_CLOSE) || null }];
    });
  }
  function bsePrices(file, wanted2) {
    return rows(file).flatMap((r) => {
      let price = Number(r.ClsPric);
      return !wanted2.has(r.ISIN ?? "") || !r.TradDt || !(price > 0) ? [] : [{ isin: r.ISIN, day: r.TradDt, price, previous: Number(r.PrvsClsgPric) || null }];
    });
  }

  // src/time.ts
  var formats = /* @__PURE__ */ new Map();
  function format(tz, key2, options) {
    let id = `${tz}|${key2}`, f = formats.get(id);
    return f || formats.set(id, f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, ...options })), f;
  }
  function exactOffset(ms, tz) {
    let minute = Math.floor(ms / 6e4) * 6e4, parts = {}, f = format(tz, "parts", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    for (let p of f.formatToParts(minute)) parts[p.type] = Number(p.value);
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - minute;
  }
  var zone = "", offsets = /* @__PURE__ */ new Map();
  function offset(ms, tz) {
    tz !== zone && (offsets.clear(), zone = tz);
    let day = Math.floor(ms / 864e5), known = offsets.get(day);
    if (known === void 0) {
      let start = exactOffset(day * 864e5, tz);
      known = start === exactOffset((day + 1) * 864e5 - 6e4, tz) ? start : null, offsets.set(day, known);
    }
    return known ?? exactOffset(ms, tz);
  }
  var dayNames = /* @__PURE__ */ new Map();
  function dayAt(ms, tz) {
    let n = Math.floor((ms + offset(ms, tz)) / 864e5), name = dayNames.get(n);
    return name || dayNames.set(n, name = new Date(n * 864e5).toISOString().slice(0, 10)), name;
  }
  function local(ms, tz) {
    let d = new Date(ms + offset(ms, tz));
    return { day: dayAt(ms, tz), hour: d.getUTCHours(), minute: d.getUTCMinutes(), weekday: d.getUTCDay() };
  }
  function at(day, clock2, tz) {
    let wanted2 = Date.parse(`${day}T${clock2.padStart(5, "0")}:00Z`);
    return wanted2 - offset(wanted2 - offset(wanted2, tz), tz);
  }
  function addDays(day, n) {
    return new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
  }
  function daysBetween(from, to) {
    return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5);
  }
  function clock(ms, tz) {
    let { hour, minute } = local(ms, tz);
    return `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, "0")}` : ""} ${hour < 12 ? "am" : "pm"}`;
  }
  var utc = (day, options) => format("UTC", JSON.stringify(options), options).format(Date.parse(`${day}T12:00:00Z`)), weekdayName = (day) => utc(day, { weekday: "long" }), monthName = (day) => utc(day, { month: "long" }), shortDay = (day) => `${Number(day.slice(8))} ${utc(day, { month: "short" }).slice(0, 3)}`;
  function when(day, today) {
    let n = daysBetween(today, day);
    return n === 0 ? "today" : n === 1 ? "tomorrow" : n > 1 && n < 7 ? `on ${weekdayName(day)}` : `on ${shortDay(day)}`;
  }
  function span(ms) {
    let minutes = Math.round(ms / 6e4);
    return minutes < 90 ? `${minutes} minutes` : `${Math.floor(minutes / 30) / 2} hours`;
  }
  function hoursMinutes(minutes) {
    let h = Math.floor(minutes / 60), m = minutes % 60;
    return [h ? `${h} h` : "", m || !h ? `${m} min` : ""].filter(Boolean).join(" ");
  }
  function monday(day) {
    let weekday = (/* @__PURE__ */ new Date(`${day}T00:00:00Z`)).getUTCDay();
    return addDays(day, -((weekday + 6) % 7));
  }

  // src/sms/merchants.ts
  var CATEGORY_NAMES = {
    food_order: "Food orders",
    groceries: "Groceries",
    eating_out: "Eating out",
    transport: "Transport",
    travel: "Travel",
    shopping: "Shopping",
    bills: "Bills",
    subscriptions: "Subscriptions",
    medical: "Medical",
    rent: "Rent",
    fun: "Fun",
    fitness: "Fitness",
    fees: "Fees",
    people: "People",
    cash: "Cash",
    other: "Other"
  }, KNOWN = [
    [/instamart/, "Instamart", "groceries"],
    [/swiggy/, "Swiggy", "food_order"],
    [/zomato/, "Zomato", "food_order"],
    [/domino/, "Domino's", "food_order"],
    [/zepto ?cafe/, "Zepto Cafe", "food_order"],
    [/eatclub|box ?8|faasos|behrouz|eatsure|rebel foods/, null, "food_order"],
    [/blinkit|grofers/, "Blinkit", "groceries"],
    [/zepto|kiranakart/, "Zepto", "groceries"],
    [/big ?basket|bb ?now|innovative retail/, "bigbasket", "groceries"],
    [/licious/, "Licious", "groceries"],
    [/fresh ?to ?home/, "FreshToHome", "groceries"],
    [/milk ?basket/, "Milkbasket", "groceries"],
    [/avenue supe|d ?-?mart\b/, "DMart", "groceries"],
    [/jio ?mart|reliance (fresh|smart|retail)|country delight|nature'?s basket/, null, "groceries"],
    [/uber/, "Uber", "transport"],
    [/\bola\b|ola ?cabs|ani tech/, "Ola", "transport"],
    [/rapido|roppen/, "Rapido", "transport"],
    [/dmrc|metro|namma yatri|blu ?smart|park ?smart|park ?plus|fastag|\bnetc\b/, null, "transport"],
    [/bpcl|hpcl|iocl|indian ?oil|petrol|fuel|nayara|shell\b/, null, "transport"],
    [/irctc|indian railways/, "IRCTC", "travel"],
    [/make ?my ?trip|\bmmt\b/, "MakeMyTrip", "travel"],
    [/goibibo|cleartrip|ease ?my ?trip|ixigo|indigo|interglobe|air india|akasa|spicejet|airbnb|booking\.com|\boyo\b|redbus/, null, "travel"],
    [/netflix/, "Netflix", "subscriptions"],
    [/spotify|hotstar|jio ?cinema|prime video|youtube|google ?\*|google play|playstore|itunes|apple\.com|apple media|openai|chatgpt|anthropic|claude|github|cursor|notion|figma|adobe|linkedin|perplexity|jetbrains/, null, "subscriptions"],
    [/amazon/, "Amazon", "shopping"],
    [/flipkart/, "Flipkart", "shopping"],
    [/myntra|ajio|nykaa|meesho|\bzara\b|inditex|hennes|lenskart|decathlon|croma|\bikea\b|uniqlo|tata ?cliq|titan/, null, "shopping"],
    [/rentomojo|furlenco|\brent\b/, null, "rent"],
    [/airtel|\bjio\b|jio ?postpaid|jio ?fiber|vodafone|\bbsnl\b|electric|\bbses\b|uppcl|msedcl|\bnpcl\b|tata power|adani|\bigl\b|\bpng\b|gas\b|broadband|act fibernet|insur|\blic\b|lichous|hdfc life|no ?broker|society|maintenance/, null, "bills"],
    [/apollo|1mg|pharm|netmeds|medplus|hospital|clinic|diagnos|path ?lab|max ?(health|hosp)/, null, "medical"],
    [/book ?my ?show|\bpvr\b|\binox\b|district|game ?on/, null, "fun"],
    [/cult ?fit|\bgym\b|fitness/, null, "fitness"],
    [/charges?\b|\bfees?\b|\bgst\b|penalty/, null, "fees"],
    [/starbucks|third wave|chaayos|haldiram|cafe|coffee|restaurant|bakery|dhaba|kitchen|\bbar\b|foods?\b|biryani|burger|pizza|\bkfc\b|mcdonald|burgrill|dineout|eazydiner/, null, "eating_out"]
  ], INVESTING = /indian clearing corp|\biccl\b|nse clearing|\bnsccl\b|national ?securities ?clear|zerodha|\bcoin by\b|\bgroww?\b|\bbse (star|ltd|limited)\b|mutual ?fund|smallcase|ind ?money|\bvested\b|\bkuvera\b|\bcams\b|\bkfin|\bnps\b|\bppf\b/, CARD_BILL = /^cred$|cred ?club|credit ?card ?(bill|payment|pay)?$|\bcc ?(bill )?pay(ment)?\b|card ?(bill )?payment|^sbi ?cards?$/, TAIL = /\b(private|pvt|limited|limi|ltd|technologies|technology|internet|services|serv|payments?|pay|india|ind|in|bangalore|bengaluru|banga|mumbai|delhi|gurgaon|gurugram|noida|pune)\b\.?/gi;
  function titleCase(s) {
    return s.replace(/\S+/g, (w) => /[a-z]/.test(w) || w.length <= 3 && !/[AEIOU]/.test(w) ? w : w[0] + w.slice(1).toLowerCase());
  }
  function cleanMerchant(raw) {
    let s = raw.trim().replace(/^[a-z]{3,5}[a-z0-9]*\d{6,}[-*]/i, "").replace(/^[\d.\s*_/-]+(?=[a-z])/i, "").replace(/\*\d+$/, "").replace(/[\s._*/-]+$/, ""), person = !1;
    if (s.includes("@")) {
      let handle = s.split("@")[0].replace(/^credpay[.-]/i, "");
      if (/^\+?\d{10,12}([.-]\d)?$/.test(handle)) return { name: `Phone ending ${handle.replace(/\D/g, "").slice(-4)}`, person: !0 };
      if (/^(paytmqr|bharatpe|q\d|vyapar|gpay-|phonepeqr|yespay)/i.test(handle)) return { name: "Shop (UPI code)", person: !1 };
      handle = handle.replace(/\.(razorpay|rzp|payu|stores?|order|bd|cf)\b.*/i, "").replace(/[._-]+/g, " ").replace(/\d{4,}/g, " "), s = handle.trim().replace(/\b[a-z]/g, (c) => c.toUpperCase()) || "UPI payment", person = !/\b(store|shop|mart|order|pay|online)\b/i.test(s);
    }
    s = s.replace(/\s{2,}/g, " ").replace(/^x(?=[A-Z][a-z])/, "");
    let trimmed = s.replace(TAIL, " ").replace(/\s{2,}/g, " ").trim();
    return trimmed.length >= 3 && (s = trimmed), { name: titleCase(s).slice(0, 48), person };
  }
  function classify(rawName, instrument) {
    let raw = rawName.toLowerCase().replace(/credpay[.-]/, ""), { name, person } = cleanMerchant(rawName), lower = `${raw} ${name.toLowerCase()}`;
    if (instrument === "atm") return { name: "Cash withdrawal", category: "cash", nature: "cash" };
    if (CARD_BILL.test(name.toLowerCase()) || /cred\.?club@|^cred@/.test(raw)) return { name, category: "other", nature: "card_payment" };
    if (INVESTING.test(lower)) return { name: /\bgroww?\b/.test(lower) ? "Groww" : name, category: "other", nature: "investment" };
    for (let [pattern, known, category] of KNOWN)
      if (pattern.test(lower)) return { name: known ?? name, category, nature: "spend" };
    return { name, category: person ? "people" : "other", nature: "spend" };
  }

  // src/sms/parse.ts
  var CURRENCY = "rs\\.?|inr\\.?|₹|usd|eur|gbp|aed|sgd|aud|cad|chf|jpy|thb|myr|lkr|npr|sar|qar|omr|kwd|bhd|hkd", MONEY = new RegExp(`(?<![a-z])(${CURRENCY})\\s*:?\\s*(\\d[\\d,]*(?:\\.\\d+)?|\\.\\d+)`, "gi"), NOT_THE_PAYMENT = /(?:av[bl]+|avail\w*|bal\w*|limit|lmt|min\.?(?:imum)?(?: amt| amount)?(?: due)?|outstanding|above|up ?to|value)\s*(?:is|of|:|amt|limit|bal\w*|-)*\s*:?\s*$/i, BANKS = [
    [/hdfc/i, "HDFC Bank"],
    [/icici/i, "ICICI Bank"],
    [/sbi ?card|sbicard|sbi credit card/i, "SBI Card"],
    [/\bsbi\b|state bank/i, "SBI"],
    [/axis/i, "Axis Bank"],
    [/indusind/i, "IndusInd Bank"],
    [/kotak/i, "Kotak"],
    [/idfc/i, "IDFC FIRST"],
    [/niyo|\bdcb\b/i, "Niyo"],
    [/\byes bank/i, "Yes Bank"]
  ], MONTHS2 = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  function dates(text) {
    let found = [], add = (y, m, d, h, min, half, index) => {
      let year = y < 100 ? 2e3 + y : y;
      if (m < 1 || m > 12 || d < 1 || d > 31) return;
      let day = `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      if ((/* @__PURE__ */ new Date(`${day}T00:00:00Z`)).getUTCDate() !== d) return;
      let hour = h === void 0 ? null : Number(h);
      hour !== null && half && (hour = hour % 12 + (half.toLowerCase() === "pm" ? 12 : 0)), hour !== null && hour > 23 && (hour = null), found.push({ day, clock: hour === null ? null : `${String(hour).padStart(2, "0")}:${min}`, index });
    }, time = String.raw`(?:[\s:,]*(?:at\s*)?(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm)?)?`;
    for (let m of text.matchAll(new RegExp(String.raw`(?<!\d)(20\d{2})-(\d{2})-(\d{2})${time}`, "gi")))
      add(Number(m[1]), Number(m[2]), Number(m[3]), m[4], m[5], m[6], m.index);
    for (let m of text.matchAll(new RegExp(String.raw`(?<!\d)(\d{1,2})[-/ ]?(${MONTHS2.join("|")})[a-z]*[-/ ,]*(20\d{2}|\d{2})(?!\d)${time}`, "gi")))
      add(Number(m[3]), MONTHS2.indexOf(m[2].toLowerCase()) + 1, Number(m[1]), m[4], m[5], m[6], m.index);
    for (let m of text.matchAll(new RegExp(String.raw`(?<![\d-])(\d{1,2})[-/](\d{1,2})[-/](20\d{2}|\d{2})(?!\d)${time}`, "gi")))
      add(Number(m[3]), Number(m[2]), Number(m[1]), m[4], m[5], m[6], m.index);
    return found.sort((a, b) => a.index - b.index);
  }
  function amountIn(text) {
    for (let m of text.matchAll(MONEY)) {
      if (NOT_THE_PAYMENT.test(text.slice(Math.max(0, m.index - 28), m.index))) continue;
      let value = Number(m[2].replaceAll(",", ""));
      if (!(value > 0)) continue;
      let code2 = m[1].toUpperCase().replace(".", "");
      return { amount: Math.round(value * 100), currency: code2 === "RS" || code2 === "₹" ? "INR" : code2 };
    }
    let bare = /\b(?:debited|credited) by (\d[\d,]*(?:\.\d+)?)/i.exec(text);
    return bare ? { amount: Math.round(Number(bare[1].replaceAll(",", "")) * 100), currency: "INR" } : null;
  }
  var ACCOUNT = /(?:a\/c|acct?|account|card)\b\.?(?:\s*(?:no\b\.?|number|ending(?: with| in)?|is))?[\s:*x.]*?((?:\d{2,}[x*]+)?\d{3,})\b/gi;
  function accounts(text) {
    return [...text.replace(/\bsms block.*$/i, "").matchAll(ACCOUNT)].map((m) => m[1].replace(/^.*[x*]/i, "").slice(-4));
  }
  var NAME_PLACES = [
    /linked to mobile x+ ?- ?(.+?) ?\(/i,
    /; ?([^;]{2,60}?) credited\b/i,
    /\btrf to (.+?) ref/i,
    /\bdone at (.+?) on \d/i,
    /\bupi\/p2[am]\/\w+\/([^/]+?)(?: not you| ?$|\/| axis)/i,
    /\bcard at (.+?) (?:via upi|on \d)/i,
    /\bat \.*(.+?) on \d{1,4}[-/]?/i,
    /\d{2}-[a-z]{3}-\d{2} (?:on|at) (.+?) ?\. ?(?:avl|avbl|if not|sms|$)/i,
    /\bon ((?!\d)(?:(?!\bcard\b)[^.]){2,40}?) \d{2}-\d{2}-\d{4} \d/i,
    /\bIST(?: at)? (.+?) ?[./]? ?(?:avl|avbl|not you)/i,
    /^spent (?:card|\w{3} [\d.,]+).*?\d{2}:\d{2}:\d{2} (.+?) (?:avl|avbl)/i,
    /\btowards (.+?)(?: for autopay|\. |, | rrn| from a\/c| ref|$)/i,
    /\binfo[:\s-]*(?:(?:ach|nach|bil|inf|nfs|cam|imps|neft|upi)(?:[*/-]| d?- ?))?(.+?)(?:\*? ?\. ?(?:avl|avb|available|the available|to dispute)|$)/i,
    /\bto ([^\s@]+@[a-z]+)/i,
    /\bto (.+?) (?:on \d|via |ref\b|refno|for emi|\(upi)/i,
    /\bat ([^\s@]+@[a-z]+) via/i,
    /\bat (.+?)(?: ref| via|\. ?avl|\. ?not|[.;,] |$)/i,
    /\bfrom ([^\s@]+@[a-z]+)/i,
    /\bfrom (.+?) has been credited/i,
    /\bby ((?!rs|inr)[a-z][\w .&-]{1,30}?)(?: 0+)? on \d/i,
    /ach dr inw pay\/\w+\/(.+?)\.bal/i
  ];
  function otherSide(text) {
    for (let place of NAME_PLACES) {
      let name = place.exec(text)?.[1]?.trim();
      if (name && !/^(your|receive|a\/c|acct?|account|hdfc bank|icici bank|axis bank|debit card purchase|(?:imps|neft|rtgs|upi)[/ ]\d|\d{1,2}[-/:])/i.test(name) && /[a-z]{2}/i.test(name)) return name;
    }
    return "";
  }
  var OUT = /\bsent (?:rs|inr|₹)|\bspent\b|\bdebited\b|\bwithdrawn\b|\bcash wdl\b|\b(?:was|has been) made using\b|\bused on\b|\bdeducted\b|\bpaid (?:rs|inr|₹)|\bpayment successful\b|\bdone at\b/i, IN = /\bcredited\b|\bdeposited\b|\breceived\b|\brefund(?:ed)?\b|\breversed\b/i;
  function readSms(message2, ctx) {
    let text = message2.normalize("NFKC").replace(/[\u200b-\u200f\ufeff]/g, "").replace(/[–—]/g, "-").replace(/[’`]/g, "'").replace(/[\s\u00a0]+/g, " ").trim(), ignored = (why) => ({ type: "ignored", why });
    if (/\botp\s*(?:is|:|-)?\s*\d{3,8}|\d{4,8}\s+is\s+(?:the |your )?(?:\w+ ){0,3}(?:otp|one[- ]time)|(?:one[- ]time (?:password|pin)|\botp\b|verification code).{0,120}?\b(?:is|:)\s*\d{3,8}\b/i.test(text)) return ignored("code");
    if (/\bconvert\b.{0,140}\bemi\b|\bsmartemi\b|pre-?approved|\bvoucher\b|^(?:get|avail|apply|enjoy|win|earn)\b/i.test(text)) return ignored("offer");
    if (/has requested|collect request|requesting (?:rs|inr|₹)|payment request/i.test(text)) return ignored("request");
    if (/\bnot processed\b(?!.*has been debited)|\bdeclined\b|\bfailed\b|\bunsuccessful\b|\binsufficient\b|could not be|\bis blocked in\b|for transactions above|^auto debit of .* not processed/i.test(text) && !/has been debited with/i.test(text)) return ignored("not_done");
    if (/credited to (?:the )?beneficiary/i.test(text) || /received today for processing/i.test(text)) return ignored("notice");
    let today = local(ctx.now, ctx.tz).day, found = dates(text), money = amountIn(text), accountList = accounts(text), done = OUT.exec(text) ?? IN.exec(text), future = /\bwill be (?:auto-?)?(?:debited|deducted|charged)|\be-?mandate!?/i.test(text) && !/has been debited/i.test(text), owed = /\b(?:is |are )?due (?:on|by)\b|\bpayment due date\b|\btotal (?:amt|amount) due\b|\bbill alert\b/i.test(text);
    if (future || owed && !/\b(?:debited from|sent rs|deposited in|spent)\b/i.test(text)) {
      let due = found.find((d) => d.day >= today);
      if (!money || !due) return ignored("notice");
      let isCard = !future && /credit card|card ending|\bcard [x*]*\d{4}/i.test(text) && !/\bbill (?:with|for|of)\b/i.test(text), payee = /\b(?:for|towards) (.+?) (?:(?:for )?autopay|mandate|id:|umn|will be|from a\/c)/i.exec(text)?.[1] ?? /\btowards (.+?)(?: for |\.|,|$)/i.exec(text)?.[1] ?? /\bnew (.+?)(?: fetch and pay)? bill\b/i.exec(text)?.[1] ?? /^(.+?)(?: fetch and pay)? bill\b/i.exec(text)?.[1] ?? /\bdebited on \S+ for (.+?) (?:subscription|payment)/i.exec(text)?.[1] ?? "", bank = BANKS.find(([p]) => p.test(text))?.[1] ?? "", { name: name2 } = classify(payee, "autopay");
      return {
        type: "upcoming",
        kind: isCard ? "card_bill" : future ? "autopay" : "bill",
        title: isCard ? `${bank.replace(/ (Bank|Card)$/, "") || "Card"} card bill` : name2 ? future ? name2 : `${name2} bill` : future ? "Auto-pay" : "Bill",
        amount: money.amount,
        dueOn: due.day,
        account: accountList[0] ?? null
      };
    }
    if (!done || !money) return ignored(/\bbal(?:ance)?\b/i.test(text) ? "balance" : "not_money");
    if (!/a\/c|\bacct?\b|account|\bcard\b|wallet|\bupi\b|\bbank\b/i.test(text)) return ignored("not_money");
    if (/interest .{0,30}paid on your/i.test(text)) return ignored("notice");
    let out = OUT.exec(text)?.index ?? 1 / 0, into = IN.exec(text)?.index ?? 1 / 0, isRefund = /\brefund|\breversed\b|\breversal\b/i.test(text) && !/\bdebited\b/i.test(text), direction = isRefund || into < out ? "in" : "out", instrument = /\batm\b|\bwithdrawn\b|cash ?\*? ?wdl|\bcam\*|\bon (?:axis|hdfc|icici|sbi|state) bank\b.{0,12}\d{2}-\d{2}-\d{4}/i.test(text) ? "atm" : /autopay|mandate|\be?nach\b|info ?ach|\bach\b/i.test(text) ? "autopay" : /\bupi\b|@[a-z]{2,}/i.test(text) ? "upi" : /\bcard\b/i.test(text) && !/debited from a\/c|blockcard/i.test(text) || /blockcard/i.test(text) ? "card" : "bank", stated = found.find((d) => d.day <= today && Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d.day}T00:00:00Z`) <= 40 * 864e5), at2 = !stated || stated.day === today && !stated.clock ? ctx.now : at(stated.day, stated.clock ?? "12:00", ctx.tz), raw = otherSide(text), own = accountList[0] ?? null, other = accountList.find((a, i) => i > 0 && a !== own);
    !raw && other && /&|\band\b|from (?:a\/c|account)/i.test(text) && (raw = `Account ${other}`);
    let { name, category, nature } = classify(raw, instrument);
    direction === "in" && (category = "other", nature = /payment .{0,60}(?:received|credited).{0,40}credit card|received on your .{0,24}credit card/i.test(text) ? "card_payment" : isRefund ? "refund" : "income", nature === "refund" && (category = classify(raw, "card").category)), (other && ctx.ownAccounts?.includes(other) || ctx.ownNames?.some((n) => n && raw.toLowerCase().includes(n.toLowerCase()))) && (nature = "own_transfer"), name || (name = nature === "income" ? "Money in" : instrument === "upi" ? "UPI payment" : instrument === "card" ? "Card payment" : /\b(?:imps|neft|rtgs)\b/i.test(text) ? "Bank transfer" : "Payment");
    let reference = /\b(?:ref(?:erence)?(?: ?(?:no|number))?|refno|rrn|upi ref no|upi|imps|neft rrn)[\s.:#-]*([a-z]*\d[a-z0-9]{7,21})/i.exec(text)?.[1] ?? null;
    return {
      type: "payment",
      direction,
      ...money,
      merchant: name,
      category,
      nature,
      instrument,
      account: own,
      bank: BANKS.find(([p]) => p.test(text))?.[1] ?? null,
      at: at2,
      reference
    };
  }

  // src/trips.ts
  var MONTHS3 = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  function findDay(text, today) {
    let make = (y, m2, d) => {
      let year = y ? y.length === 2 ? `20${y}` : y : today.slice(0, 4), day = `${year}-${String(m2).padStart(2, "0")}-${d.padStart(2, "0")}`;
      return m2 < 1 || m2 > 12 || Number(d) < 1 || Number(d) > 31 ? null : !y && day < today ? `${Number(year) + 1}${day.slice(4)}` : day;
    }, m = /(?<!\d)(\d{1,2})[-/ ]?([a-z]{3})[a-z]*[-/ ,']*(20\d{2}|\d{2})?(?!\d)/i.exec(text);
    return m && MONTHS3.includes(m[2].toLowerCase()) ? make(m[3], MONTHS3.indexOf(m[2].toLowerCase()) + 1, m[1]) : (m = /(?<![\d-])(\d{1,2})[-/](\d{1,2})[-/](20\d{2}|\d{2})(?!\d)/.exec(text), m ? make(m[3], Number(m[2]), m[1]) : null);
  }
  var AIRLINES = [[/indigo|\b6e[- ]?\d/i, "IndiGo"], [/air india express|\bix[- ]?\d/i, "Air India Express"], [/air india|\bai[- ]?\d{3}/i, "Air India"], [/akasa|\bqp[- ]?\d/i, "Akasa"], [/spicejet|\bsg[- ]?\d/i, "SpiceJet"], [/emirates|\bek[- ]?\d/i, "Emirates"], [/flydubai|\bfz[- ]?\d/i, "flydubai"], [/air arabia|\bg9[- ]?\d/i, "Air Arabia"]];
  function readTrip(message2, now, tz) {
    let text = message2.normalize("NFKC").replace(/\s+/g, " ");
    if (!/\bpnr\b/i.test(text) || /cancel|refund|waitlist(?:ed)? .{0,20}not confirmed|\bcharges?\b.{0,20}pending/i.test(text)) return null;
    let code2 = /\bpnr(?: ?(?:no|number|is))?[\s.:#-]*([a-z0-9]{6,10})\b/i.exec(text)?.[1]?.toUpperCase();
    if (!code2) return null;
    let today = local(now, tz).day, time = /(?:\bdp|\bdep(?:arts?|arture)?|\bstd|\bat|\bon)?[\s.:,-]*(?<!\d)(?<!\d:)([01]?\d|2[0-3]):([0-5]\d)(?!:?\d)\s*(am|pm)?/i.exec(text), hour = time ? time[3] ? Number(time[1]) % 12 + (time[3].toLowerCase() === "pm" ? 12 : 0) : Number(time[1]) : null;
    if (/^\d{10}$/.test(code2)) {
      let day2 = findDay(/\bdoj[\s.:-]*(\S+)/i.exec(text)?.[1] ?? text, today);
      if (!day2 || day2 < today) return null;
      let train = /\btrn[\s.:-]*(\d{4,5})|\btrain(?: no)?[\s.:-]*(\d{4,5})/i.exec(text), route2 = /\b([A-Z]{2,5}) ?(?:-|to) ?([A-Z]{2,5})\b(?=[, ])/.exec(text.replace(/\bPNR\b.*?\d{10}/, ""));
      return { kind: "train", code: code2, day: day2, title: `Train ${train?.[1] ?? train?.[2] ?? ""}`.trim() + (route2 ? `, ${route2[1]} to ${route2[2]}` : ""), start: hour === null ? null : at(day2, `${String(hour).padStart(2, "0")}:${time[2]}`, tz) };
    }
    let airline = AIRLINES.find(([p]) => p.test(text))?.[1], day = findDay(text, today);
    if (!airline || !day || day < today) return null;
    let route = /\b([A-Z]{3}) ?(?:-|–|to) ?([A-Z]{3})\b/.exec(text) ?? /\b([A-Z][a-z]{3,12}) (?:-|to) ([A-Z][a-z]{3,12})\b/.exec(text);
    return { kind: "flight", code: code2, day, title: `${airline}${route ? `, ${route[1]} to ${route[2]}` : " flight"}`, start: hour === null ? null : at(day, `${String(hour).padStart(2, "0")}:${time[2]}`, tz) };
  }

  // src/hub.ts
  var emptyHub = () => ({
    v: 1,
    payments: [],
    learned: {},
    bills: [],
    sips: [],
    holdings: [],
    prices: {},
    unitsSeen: [],
    meals: [],
    tasks: [],
    health: {},
    calls: [],
    work: {},
    replies: [],
    trips: [],
    reminders: [],
    birthdays: [],
    air: null,
    mail: {},
    seen: {},
    settings: { dayStarts: "10:00", dayEnds: "19:00", sleepTarget: 450, showAmounts: !0, off: [], ownAccounts: [], ownNames: [], ignoredChats: [] }
  }), counter = 0, newId = (now) => `${now.toString(36)}${(counter++ % 1296).toString(36).padStart(2, "0")}${Math.floor(Math.random() * 46656).toString(36).padStart(3, "0")}`;
  function code(text) {
    let a = 2166136261, b = 16777619;
    for (let i = 0; i < text.length; i++)
      a = Math.imul(a ^ text.charCodeAt(i), 16777619), b = Math.imul(b ^ text.charCodeAt(i), 2246822507);
    return ((a >>> 0).toString(36) + (b >>> 0).toString(36)).padStart(13, "0");
  }
  var UNITS = /\b(?:sip|purchase|switch.?in|allotment|allotted)\b.*?\b(?:under|in|of|for) (.+?) for (?:rs\.?|inr|₹) ?([\d,.]+\d).*?\bnav(?: of)?(?: rs\.?| inr| ₹)? ?([\d,.]+\d).*?([\d,]+\.\d+) units/i;
  function readUnits(message2) {
    let text = message2.normalize("NFKC").replace(/\s+/g, " "), m = UNITS.exec(text);
    if (!m) return null;
    let n = (s) => Number(s.replaceAll(",", "")), reading = { fund: m[1].replace(/^.*?\bfolio(?: no\.?)? ?[\w/ -]*? (?:under|in|of) /i, "").trim(), amount: Math.round(n(m[2]) * 100), nav: n(m[3]), units: n(m[4]) };
    return reading.units > 0 && reading.nav > 0 ? reading : null;
  }
  var words = (s) => new Set(s.toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !/^(fund|direct|plan|growth|regular|option|the)$/.test(w))), appName = (name) => name.replace(/[\u200e\u200f\u202a-\u202e]/g, "").trim().replace(/^microsoft /i, "").replace(/^wa business$/i, "WhatsApp Business"), chatKey = (app, who) => `${app}|${who}`.toLowerCase();
  function takeMessage(hub, message2, now, tz) {
    let same = (said) => ({ hub, said, changed: !1 }), units = readUnits(message2);
    if (units) {
      let mark = code(`${units.fund}|${units.amount}|${units.units}|${units.nav}`);
      if (hub.unitsSeen.includes(mark)) return same("Already added");
      let wanted2 = words(units.fund), match = hub.holdings.filter((h) => h.kind === "fund").map((h) => {
        let price = hub.prices[h.isin]?.price, near = price ? Math.abs(price - units.nav) / units.nav : 1;
        return { h, shared: [...words(h.name)].filter((w) => wanted2.has(w)).length, near };
      }).filter((x) => x.shared >= 2 || x.shared >= 1 && x.near < 0.05).sort((a, b) => b.shared - a.shared || a.near - b.near)[0];
      if (!match) return same(`A SIP in ${units.fund} went through. Import your holdings to include it.`);
      let total2 = match.h.quantity + units.units, average = match.h.average === null ? null : (match.h.average * match.h.quantity + units.nav * units.units) / total2;
      return { changed: !0, said: `Added ${units.units} units of ${match.h.name}`, hub: {
        ...hub,
        unitsSeen: [...hub.unitsSeen, mark].slice(-200),
        seen: { ...hub.seen, bank: now },
        holdings: hub.holdings.map((h) => h === match.h ? { ...h, quantity: Math.round(total2 * 1e4) / 1e4, average } : h)
      } };
    }
    let trip2 = readTrip(message2, now, tz);
    if (trip2) {
      let known = hub.trips.find((t) => t.code === trip2.code), next = known ? { ...known, ...trip2, start: trip2.start ?? known.start } : trip2;
      return { changed: !0, said: `${trip2.title} is on your calendar`, hub: { ...hub, trips: [...hub.trips.filter((t) => t.code !== trip2.code), next], seen: { ...hub.seen, bank: now } } };
    }
    let r = readSms(message2, { now, tz, ownAccounts: hub.settings.ownAccounts, ownNames: hub.settings.ownNames });
    if (r.type === "ignored") return same({ code: "That’s a one-time code, so nothing was kept", offer: "That’s an offer, not a payment", not_done: "That payment didn’t go through", request: "That’s a request, not a payment", balance: "That’s only a balance", notice: "Nothing to add", not_money: "No payment in that message" }[r.why]);
    if (r.type === "upcoming") {
      let id2 = code(`${r.kind}|${r.title}|${r.dueOn}`), bill = { id: id2, kind: r.kind, title: r.title, amount: r.amount, dueOn: r.dueOn, paid: !1 }, known = hub.bills.find((b) => b.id === id2);
      return { changed: !0, said: `${r.title} is coming up`, hub: { ...hub, seen: { ...hub.seen, bank: now }, bills: known ? hub.bills.map((b) => b.id === id2 ? { ...b, amount: r.amount } : b) : [...hub.bills, bill] } };
    }
    let id = code(r.reference ? `${r.reference}|${r.amount}|${r.direction}` : `${r.at}|${r.amount}|${r.direction}|${r.merchant}|${r.account}`);
    if (hub.payments.some((p) => p.id === id)) return same("Already added");
    let learned = r.nature === "spend" ? hub.learned[r.merchant.toLowerCase()] : void 0, row = { id, at: r.at, out: r.direction === "out", amount: r.amount, currency: r.currency, merchant: r.merchant, category: learned?.category ?? r.category, nature: learned?.nature ?? r.nature, how: r.instrument, account: r.account, bank: r.bank }, bills = hub.bills;
    if (r.nature === "card_payment") {
      let settled = bills.filter((b) => b.kind === "card_bill" && !b.paid && b.amount <= r.amount * 1.02).sort((a, b) => a.dueOn.localeCompare(b.dueOn))[0];
      settled && (bills = bills.map((b) => b === settled ? { ...b, paid: !0 } : b));
    }
    return {
      changed: !0,
      hub: { ...hub, bills, payments: [...hub.payments, row].sort((a, b) => a.at - b.at), seen: { ...hub.seen, bank: now } },
      said: row.nature === "income" ? "Money in" : row.nature === "refund" ? `Refund from ${row.merchant}` : row.nature === "investment" ? "Investment noted" : row.nature === "card_payment" ? "Card payment noted" : row.nature === "own_transfer" ? "Transfer noted" : `Added ${row.merchant}`
    };
  }
  function act(hub, a, now, tz) {
    let done = (changes, said) => ({ hub: { ...hub, ...changes }, said, changed: !0 }), today = dayAt(now, tz);
    switch (a.do) {
      case "meal": {
        let guess = a.kcal == null ? estimateFood(a.what) : null, kcal = a.kcal ?? guess?.kcal ?? null, what = a.what.trim().replace(/^./, (c) => c.toUpperCase()).slice(0, 160);
        return done({ meals: [...hub.meals, { id: newId(now), at: a.at ?? now, what, kcal, protein: a.protein ?? guess?.protein ?? null }] }, kcal === null ? `Logged ${what}` : `Logged ${what}, about ${kcal} kcal`);
      }
      case "meal-energy":
        return done({ meals: hub.meals.map((m) => m.id === a.id ? { ...m, kcal: a.kcal, protein: a.protein ?? m.protein } : m) }, "Updated");
      case "cash": {
        let { name } = cleanMerchant(a.what || "Cash");
        return done({ payments: [...hub.payments, { id: newId(now), at: now, out: !0, amount: Math.round(a.amount * 100), currency: "INR", merchant: name, category: a.category ?? hub.learned[name.toLowerCase()]?.category ?? "other", nature: "spend", how: "cash", account: null, bank: null }] }, `Added ${name}`);
      }
      case "task":
        return done({ tasks: [...hub.tasks, { id: newId(now), title: a.title.trim().slice(0, 120), at: now, doneAt: null }] }, "Added");
      case "finish":
        return done({ tasks: hub.tasks.map((t) => t.id === a.id ? { ...t, doneAt: t.doneAt ? null : now } : t) }, "Done");
      case "remove": {
        let keep = (list2) => list2.filter((x) => x.id !== a.id);
        return done(a.kind === "payment" ? { payments: keep(hub.payments) } : a.kind === "meal" ? { meals: keep(hub.meals) } : a.kind === "bill" ? { bills: keep(hub.bills) } : a.kind === "task" ? { tasks: keep(hub.tasks) } : a.kind === "sip" ? { sips: keep(hub.sips) } : a.kind === "reply" ? { replies: keep(hub.replies) } : a.kind === "trip" ? { trips: hub.trips.filter((t) => t.code !== a.id) } : { holdings: hub.holdings.filter((h) => h.isin !== a.id) }, "Removed");
      }
      case "recategorise": {
        let p = hub.payments.find((x) => x.id === a.id);
        if (!p) return { hub, said: "Not found", changed: !1 };
        let alike = p.merchant.toLowerCase();
        return done({ learned: { ...hub.learned, [alike]: { category: a.category, nature: "spend" } }, payments: hub.payments.map((x) => x.merchant.toLowerCase() === alike && x.nature === "spend" ? { ...x, category: a.category } : x) }, `${p.merchant} will go here from now on`);
      }
      case "not-spending": {
        let p = hub.payments.find((x) => x.id === a.id);
        return p ? done({ learned: { ...hub.learned, [p.merchant.toLowerCase()]: { category: p.category, nature: a.nature } }, payments: hub.payments.map((x) => x.id === a.id ? { ...x, nature: a.nature } : x) }, "Updated") : { hub, said: "Not found", changed: !1 };
      }
      case "paid":
        return done({ bills: hub.bills.map((b) => b.id === a.id ? { ...b, paid: !b.paid } : b) }, "Updated");
      case "sip":
        return done({ sips: [...hub.sips, { id: newId(now), name: a.name.trim(), amount: Math.round(a.amount * 100), day: a.day }] }, "Added");
      case "holdings":
        return done({ holdings: a.holdings, seen: { ...hub.seen, holdings: now } }, `Imported ${a.holdings.length} holdings`);
      case "health": {
        let health = { ...hub.health }, any = !1;
        for (let [day, h] of Object.entries(a.days)) {
          let before = health[day] ?? {}, most = (x, y) => x || y ? Math.max(x ?? 0, y ?? 0) : void 0, next = { steps: most(before.steps, h.steps), energy: most(before.energy, h.energy), exercise: most(before.exercise, h.exercise), sleep: h.sleep || before.sleep, night: h.night?.length ? h.night : before.night };
          (h.steps || h.sleep) && (any = !0), health[day] = next;
        }
        return done({ health: Object.fromEntries(Object.entries(health).filter(([d]) => d >= addDays(today, -60))), seen: any ? { ...hub.seen, health: now } : hub.seen }, "Updated");
      }
      case "calendar":
        return done({ calls: a.calls, reminders: a.reminders, birthdays: a.birthdays, seen: { ...hub.seen, calendar: now } }, "Updated");
      case "work": {
        let work = { ...hub.work };
        return a.due === null ? (delete work[a.id], done({ work }, "Removed")) : (work[a.id] = { name: a.name, noun: a.noun, open: a.due.length, overdue: a.due.filter((d) => d && d < today).length, dueToday: a.due.filter((d) => d === today).length }, done({ work, seen: { ...hub.seen, [`work:${a.id}`]: now } }, "Updated"));
      }
      case "reply":
        return done({ replies: [...hub.replies, { id: newId(now), who: a.who.trim().slice(0, 40), app: a.app, text: a.text.trim().replace(/\s+/g, " ").slice(0, 200), at: now }] }, "Added to replies");
      case "seen-app": {
        let name = appName(a.app).toLowerCase(), replies = hub.replies.filter((r) => !(r.auto && r.app.toLowerCase() === name));
        return replies.length === hub.replies.length ? { hub, said: "Nothing was waiting there", changed: !1 } : done({ replies }, `${appName(a.app)} is up to date`);
      }
      case "ignore-chat": {
        let chat = hub.replies.find((r) => r.id === a.id);
        return chat ? done({ replies: hub.replies.filter((r) => r !== chat), settings: { ...hub.settings, ignoredChats: [...hub.settings.ignoredChats, chatKey(chat.app, chat.who)] } }, `${chat.who} won’t show here again`) : { hub, said: "Not found", changed: !1 };
      }
      case "air":
        return done({ air: a.air, seen: { ...hub.seen, air: now } }, "Updated");
      case "mail": {
        let mail = { ...hub.mail };
        return a.waiting === null ? delete mail[a.account] : mail[a.account] = a.waiting, done({ mail, seen: { ...hub.seen, [`mail:${a.account}`]: now } }, "Updated");
      }
      case "settings":
        return done({ settings: { ...hub.settings, ...a.settings } }, "Saved");
    }
  }
  function takePrices(hub, kind, file, now) {
    let funds = new Set(hub.holdings.filter((h) => h.kind === "fund").map((h) => h.isin)), stocks = hub.holdings.filter((h) => h.kind === "stock"), found = kind === "amfi" ? fundPrices(file, funds) : kind === "nse" ? nsePrices(file, new Map(stocks.map((s) => [s.symbol, s.isin]))) : bsePrices(file, new Set(stocks.map((s) => s.isin))), prices2 = { ...hub.prices };
    for (let p of found) {
      let before = prices2[p.isin];
      before && before.day > p.day || (prices2[p.isin] = { day: p.day, price: p.price, previous: p.previous ?? (before ? before.day < p.day ? before.price : before.previous : null) });
    }
    return { hub: { ...hub, prices: prices2, seen: found.length ? { ...hub.seen, prices: now } : hub.seen }, said: `${found.length}`, changed: found.length > 0 };
  }
  function readHoldings(sheets) {
    let found = /* @__PURE__ */ new Map(), number = (s) => Number((s ?? "").replace(/[₹,\s]/g, ""));
    for (let sheet of sheets) {
      let top = sheet.rows.findIndex((r) => r.some((c) => /^isin/i.test(c.trim())));
      if (top < 0) continue;
      let head = sheet.rows[top].map((c) => c.trim().toLowerCase()), col = (...tests) => {
        for (let t of tests) {
          let i = head.findIndex((h) => t.test(h));
          if (i >= 0) return i;
        }
        return -1;
      }, isinAt = col(/^isin/), nameAt = col(/^(symbol|scheme|instrument$|trading ?symbol|stock|fund|name)/), avgAt = col(/average|avg|buy price|purchase nav/), typeAt = col(/instrument type|scheme type|category/), whole = head.flatMap((h, i) => /quantity available|quantity pledged|qty\.? ?available|pledged qty/.test(h) ? [i] : []), quantityAt = whole.length ? whole : [col(/^(qty|quantity|units|balance)/)].filter((i) => i >= 0);
      if (!quantityAt.length) continue;
      let isFundSheet = /mutual|fund|\bmf\b/i.test(sheet.name) || typeAt >= 0 && /fund|equity|debt|hybrid/i.test(sheet.rows[top + 1]?.[typeAt] ?? "");
      for (let row of sheet.rows.slice(top + 1)) {
        let isin = (row[isinAt] ?? "").trim().toUpperCase();
        if (!/^IN[A-Z0-9]{10}$/.test(isin) || found.has(isin)) continue;
        let quantity = quantityAt.reduce((sum, i) => sum + (number(row[i]) || 0), 0);
        if (!(quantity > 0)) continue;
        let name = (row[nameAt] ?? isin).trim(), kind = isFundSheet || isin.startsWith("INF") && /fund|plan|growth/i.test(name) ? "fund" : "stock", average = avgAt >= 0 ? number(row[avgAt]) : NaN;
        found.set(isin, { isin, kind, symbol: kind === "stock" ? name.toUpperCase().replace(/-(EQ|BE|SM|ST)$/, "") : "", name, quantity, average: average > 0 ? average : null });
      }
    }
    return [...found.values()];
  }
  var KEEP = 62 * 864e5;
  function tidy(hub, now, tz) {
    let today = dayAt(now, tz), since = now - KEEP, oldDays = Object.entries(hub.health).filter(([day]) => day < dayAt(since, tz));
    return { old: [...hub.payments.filter((p) => p.at <= since).map((payment) => ({ payment })), ...hub.meals.filter((m) => m.at <= since).map((meal) => ({ meal })), ...oldDays.map(([day, { steps, sleep, energy, exercise }]) => ({ health: { day, steps, sleep, energy, exercise } }))].map((row) => JSON.stringify(row)), hub: {
      ...hub,
      payments: hub.payments.filter((p) => p.at > since),
      meals: hub.meals.filter((m) => m.at > since),
      health: oldDays.length ? Object.fromEntries(Object.entries(hub.health).filter(([day]) => day >= dayAt(since, tz))) : hub.health,
      tasks: hub.tasks.filter((t) => !t.doneAt || t.doneAt > now - 12 * 36e5),
      bills: hub.bills.filter((b) => b.dueOn >= addDays(today, -40)),
      trips: hub.trips.filter((t) => t.day >= addDays(today, -1)),
      replies: hub.replies.filter((r) => !r.auto || r.at > now - 2 * 864e5)
    } };
  }

  // src/money.ts
  var rupees = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }), exact = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function inr(paise, withPaise = !1) {
    let sign = paise < 0 ? "-" : "", value = Math.abs(paise) / 100;
    return `${sign}₹${withPaise && paise % 100 ? exact.format(value) : rupees.format(value)}`;
  }
  function percent(value) {
    let rounded = Math.round(value * 10) / 10;
    return `${rounded > 0 ? "+" : ""}${rounded.toFixed(1)}%`;
  }
  var plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  function list(words2) {
    return words2.length < 2 ? words2.join("") : `${words2.slice(0, -1).join(", ")} and ${words2.at(-1)}`;
  }

  // src/rules.ts
  function gaps(day) {
    let from = Math.max(day.now, day.hours.start), free = [], cursor = from;
    for (let call of day.calls.filter((c) => c.end > from && c.start < day.hours.end))
      call.start > cursor && free.push({ start: cursor, end: call.start }), cursor = Math.max(cursor, call.end);
    return day.hours.end > cursor && free.push({ start: cursor, end: day.hours.end }), free;
  }
  var longestGap = (day) => gaps(day).sort((a, b) => b.end - b.start - (a.end - a.start))[0] ?? null, NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"], word = (n) => NUMBERS[n] ?? String(n), capital = (s) => s[0].toUpperCase() + s.slice(1), onDay = (ms, day, tz) => local(ms, tz).day === day, isNow = (g, day) => g.start <= day.now + 5 * 6e4, doubleCharge = (day) => {
    let d = day.doubles[0];
    return d ? { id: "double-charge", weight: 88, roots: ["expenses"], area: "expenses", text: `${d.merchant} took ${inr(d.amount)} twice, ${plural(d.apart, "minute")} apart. Check that it isn’t a mistake.` } : null;
  }, key = (s) => s.toLowerCase().replace(/@.*/, "").replace(/[^a-z]+/g, " ").trim();
  function samePerson(w, guest) {
    if (w.address && w.address.toLowerCase() === guest.toLowerCase()) return !0;
    let a = key(w.who).split(" ").filter((x) => x.length > 2), b = key(guest);
    return a.length >= 1 && a.every((x) => b.includes(x)) && (a.length > 1 || a[0].length > 4);
  }
  var replyFirst = (day) => {
    for (let call of day.calls.filter((c) => c.start > day.now && c.start - day.now < 24 * 36e5)) {
      let w = day.waiting.find((x) => call.people.some((p) => samePerson(x, p)));
      if (w) return { id: "reply-first", weight: 84, roots: ["messages", "calendar"], area: "messages", text: `Reply to ${w.who} on ${w.app} before “${call.title}” ${onDay(call.start, day.today, day.tz) ? "" : "tomorrow "}at ${clock(call.start, day.tz)}.` };
    }
    return null;
  }, waitingLong = (day) => {
    let asked = day.waiting.filter((x) => x.asks).sort((a, b) => a.at - b.at), w = asked[0];
    if (!w || day.now - w.at < 3 * 36e5 || day.hour < 8 || day.hour >= 22) return null;
    let more = asked.length - 1;
    return { id: "waiting", weight: 58, roots: ["messages"], area: "messages", text: `${w.who} is still waiting for a reply on ${w.app}${more ? `, and so ${more === 1 ? "is one other" : `are ${word(more)} others`}` : ""}.` };
  }, trip = (day) => {
    let t = day.trips.filter((x) => daysBetween(day.today, x.day) >= 0 && daysBetween(day.today, x.day) <= 2 && (!x.start || x.start > day.now)).sort((a, b) => a.day.localeCompare(b.day))[0];
    if (!t) return null;
    let clash = t.start ? day.calls.find((c) => c.end > t.start - 2 * 36e5 && c.start < t.start + 2 * 36e5) : void 0;
    return {
      id: "trip",
      weight: clash ? 90 : 78,
      roots: clash ? ["trips", "calendar"] : ["trips"],
      area: "work",
      text: `${t.title} leaves ${when(t.day, day.today)}${t.start ? ` at ${clock(t.start, day.tz)}` : ""}.${clash ? ` “${clash.title}” at ${clock(clash.start, day.tz)} clashes with it.` : ""}`
    };
  }, collision = (day) => {
    let near = day.coming.filter((c) => daysBetween(day.today, c.dueOn) <= 14);
    for (let sip of near.filter((c) => c.kind === "sip")) {
      let bill = near.filter((c) => c.kind !== "sip" && Math.abs(daysBetween(c.dueOn, sip.dueOn)) <= 1).sort((a, b) => b.amount - a.amount)[0];
      if (!bill || bill.amount < 1e5) continue;
      let first = bill.dueOn < sip.dueOn ? bill.dueOn : sip.dueOn, sips = near.filter((c) => c.kind === "sip" && Math.abs(daysBetween(c.dueOn, sip.dueOn)) <= 1);
      return {
        id: "collision",
        weight: daysBetween(day.today, first) <= 3 ? 83 : 62,
        roots: ["bills", "investments"],
        area: "expenses",
        text: `Your ${bill.title} and ${sips.length > 1 ? `${word(sips.length)} SIPs` : "SIP"} go out ${bill.dueOn === sip.dueOn ? "together" : "a day apart"} ${when(first, day.today)}: ${inr(bill.amount + sips.reduce((s, x) => s + x.amount, 0))} in all.`
      };
    }
    return null;
  }, billSoon = (day) => {
    let due = day.coming.filter((c) => c.kind !== "sip" && daysBetween(day.today, c.dueOn) <= (c.kind === "autopay" ? 1 : 3))[0];
    return due ? {
      id: "bill-soon",
      weight: due.kind === "autopay" ? 56 : daysBetween(day.today, due.dueOn) <= 1 ? 82 : 70,
      roots: ["bills"],
      area: "expenses",
      text: due.kind === "autopay" ? `${due.title} takes ${inr(due.amount)} ${when(due.dueOn, day.today)}.` : `Your ${due.title} of ${inr(due.amount)} is due ${when(due.dueOn, day.today)}.`
    } : null;
  }, shortNight = (day) => {
    if (day.sleep === null || day.sleep > day.sleepTarget - 75 || day.hour >= 15) return null;
    let ahead = day.calls.filter((c) => onDay(c.start, day.today, day.tz) && c.end > day.now);
    if (ahead.length < 3 && ahead.reduce((s, c) => s + c.end - Math.max(c.start, day.now), 0) < 2 * 36e5) return null;
    let gap = longestGap(day), plan = gap && gap.end - gap.start >= 45 * 6e4 ? ` Keep the hard work for ${isNow(gap, day) ? "now" : clock(gap.start, day.tz)}, when you have ${span(gap.end - gap.start)} free.` : " There’s no long gap today, so move one if you can.";
    return { id: "short-night", weight: 80, roots: ["sleep", "calendar"], area: "health", text: `You slept ${hoursMinutes(day.sleep)} and have ${word(ahead.length)} calls ahead.${plan}` };
  }, overdueWork = (day) => {
    let late = day.work.filter((w) => w.overdue > 0), n = late.reduce((s, w) => s + w.overdue, 0), gap = longestGap(day);
    if (!n || !gap || gap.end - gap.start < 45 * 6e4) return null;
    let what = late.length === 1 ? `${late[0].name} ${n === 1 ? `${late[0].noun} is` : `${late[0].noun}s are`}` : `things in ${list(late.map((w) => w.name))} are`;
    return { id: "overdue-work", weight: 72, roots: ["work", "calendar"], area: "work", text: `${capital(word(n))} ${what} overdue. You’re free ${isNow(gap, day) ? `until ${clock(gap.end, day.tz)}` : `from ${clock(gap.start, day.tz)} to ${clock(gap.end, day.tz)}`}.` };
  }, spending = (day) => day.usualByNow === null || day.week < day.usualByNow * 1.35 || day.week - day.usualByNow < 1e5 ? null : { id: "spending", weight: 55, roots: ["expenses"], area: "expenses", text: `You’ve spent ${inr(day.week)} this week, ${inr(day.week - day.usualByNow)} more than usual by ${weekdayName(day.today)}.${day.top ? ` ${day.top.name} is the biggest part, at ${inr(day.top.amount)}.` : ""}` }, tomorrow = (day) => {
    if (day.hour < 19) return null;
    let next = new Date(Date.parse(`${day.today}T00:00:00Z`) + 24 * 36e5).toISOString().slice(0, 10), calls = day.calls.filter((c) => onDay(c.start, next, day.tz));
    return calls.length ? { id: "tomorrow", weight: 64, roots: ["calendar"], area: "work", text: `Tomorrow starts with “${calls[0].title}” at ${clock(calls[0].start, day.tz)}${calls.length > 1 ? `, the first of ${word(calls.length)} calls` : ""}.` } : null;
  }, lateCall = (day) => {
    let last = day.calls.filter((c) => onDay(c.start, day.today, day.tz) && c.end > day.now).sort((a, b) => b.end - a.end)[0];
    if (day.hour < 12 || !last || local(last.end, day.tz).hour < 20) return null;
    let often = day.orders >= 3 ? ` You’ve ordered in ${word(day.orders)} times this week.` : "";
    return { id: "late-call", weight: 46, roots: often ? ["calendar", "food"] : ["calendar"], area: "food", text: `Your last call ends at ${clock(last.end, day.tz)}, so plan dinner before it.${often}` };
  }, logMeal = (day) => day.unlogged ? { id: "log-meal", weight: 45, roots: ["expenses", "food"], area: "food", text: `You paid ${day.unlogged.merchant} at ${clock(day.unlogged.at, day.tz)}, and no meal is logged since. Tap + to add it.` } : null, walk = (day) => {
    if (day.steps === null || !day.usualSteps || day.hour < 12 || day.hour >= 20 || day.steps > day.usualSteps * Math.min(1, (day.hour - 7) / 14) * 0.6) return null;
    let gap = gaps(day).find((g) => g.end - g.start >= 20 * 6e4 && g.start - day.now < 4 * 36e5) ?? (day.now >= day.hours.end ? { start: day.now, end: day.now + 36e5 } : void 0);
    if (!gap) return null;
    let aqi = day.air?.aqi ?? null, bad = aqi !== null && aqi > 150;
    return {
      id: "walk",
      weight: 42,
      roots: bad ? ["steps", "weather"] : ["steps", "calendar"],
      area: "health",
      text: `Fewer steps than usual so far. ${bad ? `The air is poor, with an AQI of ${aqi}, so walk indoors if you can.` : `You’re free ${isNow(gap, day) ? "now" : `at ${clock(gap.start, day.tz)}`} if you want a walk.`}`
    };
  }, rain = (day) => {
    let from = day.air?.rainFrom;
    return !from || from < day.now || from - day.now > 8 * 36e5 ? null : { id: "rain", weight: 40, roots: ["weather"], area: "health", text: `Rain is likely from ${clock(from, day.tz)}.` };
  }, birthday = (day) => {
    let b = day.birthdays.filter((x) => daysBetween(day.today, x.day) >= 0 && daysBetween(day.today, x.day) <= 1).sort((x, y) => x.day.localeCompare(y.day))[0];
    return b ? { id: "birthday", weight: b.day === day.today ? 68 : 48, roots: ["birthdays"], area: "messages", text: `It’s ${b.name}’s birthday ${when(b.day, day.today)}.` } : null;
  }, market = (day) => {
    let i = day.investments;
    return i && i.percent !== null && Math.abs(i.percent) >= 1.5 ? { id: "market", weight: 36, roots: ["investments"], area: "investments", text: `Your investments moved ${percent(i.percent)} on ${shortDay(i.day)}.` } : null;
  }, quiet = (day) => {
    let q = day.quiet[0];
    if (!q) return null;
    let since = local(q.since, day.tz).day;
    return { id: "quiet", weight: 34, roots: [], area: "work", text: `${q.name} hasn’t updated since ${daysBetween(since, day.today) < 7 ? weekdayName(since) : shortDay(since)}.` };
  }, RULES = [
    { id: "trip", name: "Trains and flights, and calls that clash", rule: trip },
    { id: "double-charge", name: "The same payment twice", rule: doubleCharge },
    { id: "reply-first", name: "Someone you’re about to meet is waiting", rule: replyFirst },
    { id: "collision", name: "A bill and a SIP going out together", rule: collision },
    { id: "bill-soon", name: "Bills and auto-pays coming up", rule: billSoon },
    { id: "short-night", name: "A short night before a full day", rule: shortNight },
    { id: "overdue-work", name: "Overdue work, and time to do it", rule: overdueWork },
    { id: "birthday", name: "Birthdays", rule: birthday },
    { id: "tomorrow", name: "How tomorrow starts", rule: tomorrow },
    { id: "waiting", name: "Replies that have waited a while", rule: waitingLong },
    { id: "spending", name: "Spending more than usual", rule: spending },
    { id: "late-call", name: "A late call and dinner", rule: lateCall },
    { id: "log-meal", name: "Food you paid for but haven’t logged", rule: logMeal },
    { id: "walk", name: "Fewer steps, a free gap and the air outside", rule: walk },
    { id: "rain", name: "Rain on the way", rule: rain },
    { id: "market", name: "A big move in your investments", rule: market },
    { id: "quiet", name: "A source that has stopped updating", rule: quiet }
  ];
  function signals(day, off = []) {
    let found = RULES.filter((r) => !off.includes(r.id)).map((r) => r.rule(day)).filter((s) => s !== null), has = (id) => found.some((s) => s.id === id);
    return found.filter((s) => !(s.id === "bill-soon" && has("collision") && s.weight < 80) && !(s.id === "waiting" && has("reply-first"))).sort((a, b) => b.weight - a.weight);
  }

  // src/look.ts
  function nextMonthly(dayOfMonth, today) {
    let pick = (year, month) => `${year}-${String(month).padStart(2, "0")}-${String(Math.min(dayOfMonth, new Date(Date.UTC(year, month, 0)).getUTCDate())).padStart(2, "0")}`, [y, m] = today.split("-").map(Number), thisMonth = pick(y, m);
    return thisMonth >= today ? thisMonth : m === 12 ? pick(y + 1, 1) : pick(y, m + 1);
  }
  var counted = (p) => p.currency === "INR" && (p.nature === "spend" || p.nature === "refund"), signed = (p) => p.nature === "refund" ? -p.amount : p.amount, total = (list2) => list2.filter(counted).reduce((s, p) => s + signed(p), 0);
  function worth(hub) {
    if (!hub.holdings.length) return null;
    let value = 0, was = 0, known = 0, invested = 0, allCosts = !0, day = "", each = hub.holdings.map((h) => {
      let p = hub.prices[h.isin], now = p ? h.quantity * p.price * 100 : null;
      return now !== null && (value += now, p.previous && (was += h.quantity * p.previous * 100, known += now), h.average ? invested += h.quantity * h.average * 100 : allCosts = !1, p.day > day && (day = p.day)), { isin: h.isin, name: h.name, kind: h.kind, quantity: h.quantity, value: now === null ? null : Math.round(now), percent: p?.previous ? (p.price / p.previous - 1) * 100 : null, gain: now !== null && h.average ? Math.round(now - h.quantity * h.average * 100) : null };
    }).sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    return { value: Math.round(value), invested: allCosts && value ? Math.round(invested) : null, change: was ? Math.round(known - was) : null, percent: was ? (known / was - 1) * 100 : null, day, each };
  }
  function doubles(list2, now) {
    let recent = list2.filter((p) => p.nature === "spend" && p.how !== "cash" && now - p.at < 36 * 36e5 && now >= p.at), found = [];
    return recent.forEach((a, i) => {
      let b = recent.slice(i + 1).find((x) => x.merchant === a.merchant && x.amount === a.amount && x.at - a.at <= 15 * 6e4);
      b && !list2.some((r) => r.nature === "refund" && r.merchant === a.merchant && r.amount === a.amount && r.at >= a.at) && found.push({ merchant: a.merchant, amount: a.amount, apart: Math.max(1, Math.round((b.at - a.at) / 6e4)) });
    }), found;
  }
  function unlogged(hub, now) {
    let p = hub.payments.filter((x) => x.nature === "spend" && (x.category === "food_order" && x.amount >= 8e3 || x.category === "eating_out" && x.amount >= 2e4) && now - x.at > 20 * 6e4 && now - x.at < 3 * 36e5).at(-1);
    return p && !hub.meals.some((m) => m.at > p.at - 45 * 6e4) ? { merchant: p.merchant, at: p.at } : null;
  }
  function buildDay(hub, now, tz) {
    let here = local(now, tz), today = here.day, week = monday(today), dayOf = (ms) => dayAt(ms, tz), spent = hub.payments.filter(counted).map((p) => ({ p, day: dayOf(p.at) })), between = (a, b) => spent.reduce((s, x) => x.day >= a && x.day <= b ? s + signed(x.p) : s, 0), first = spent[0]?.day, past = [1, 2, 3, 4].map((n) => addDays(week, -7 * n)).filter((s) => first && s >= first).map((s) => between(s, addDays(s, daysBetween(week, today)))), byCategory = /* @__PURE__ */ new Map();
    for (let x of spent) x.day >= week && byCategory.set(x.p.category, (byCategory.get(x.p.category) ?? 0) + signed(x.p));
    let top = [...byCategory].sort((a, b) => b[1] - a[1])[0], steps = Object.entries(hub.health).filter(([d, h]) => d < today && d >= addDays(today, -8) && h.steps).map(([, h]) => h.steps), w = worth(hub), LIMIT = { health: 40 * 36e5, prices: 5 * 864e5 }, NAMES = { health: "Apple Health", prices: "Fund and share prices" };
    return {
      now,
      tz,
      today,
      hour: here.hour,
      hours: { start: at(today, hub.settings.dayStarts, tz), end: at(today, hub.settings.dayEnds, tz) },
      sleepTarget: hub.settings.sleepTarget,
      calls: [...hub.calls].sort((a, b) => a.start - b.start).filter((c, i, all) => all.findIndex((o) => o.start === c.start && o.end === c.end && o.title === c.title) === i),
      work: Object.values(hub.work),
      waiting: [...hub.replies.map((r) => ({ who: r.who || "Someone", app: r.app, address: null, at: r.at, asks: r.auto ? r.auto.asks || r.auto.missedCall : !0 })), ...Object.entries(hub.mail).flatMap(([, list2]) => list2.map((m) => ({ who: m.from || m.address, app: "Gmail", address: m.address, at: m.at, asks: !0 })))],
      tasks: [...hub.tasks.filter((t) => !t.doneAt), ...hub.reminders],
      birthdays: hub.birthdays,
      trips: hub.trips,
      sleep: hub.health[today]?.sleep ?? null,
      steps: hub.health[today]?.steps ?? null,
      usualSteps: steps.length >= 3 ? Math.round(steps.reduce((a, b) => a + b, 0) / steps.length) : null,
      week: between(week, today),
      usualByNow: past.length >= 2 ? Math.round(past.reduce((a, b) => a + b, 0) / past.length) : null,
      top: top && top[1] > 0 ? { name: CATEGORY_NAMES[top[0]], amount: top[1] } : null,
      orders: spent.filter((x) => x.day >= week && x.p.category === "food_order" && x.p.nature === "spend").length,
      unlogged: unlogged(hub, now),
      doubles: doubles(hub.payments, now),
      coming: [
        ...hub.bills.filter((b) => !b.paid && b.dueOn >= today).map((b) => ({ id: b.id, kind: b.kind, title: b.title, amount: b.amount, dueOn: b.dueOn })),
        ...hub.sips.map((s) => ({ id: s.id, kind: "sip", title: s.name, amount: s.amount, dueOn: nextMonthly(s.day, today) }))
      ].sort((a, b) => a.dueOn.localeCompare(b.dueOn) || b.amount - a.amount),
      investments: w && w.day ? { percent: w.percent, day: w.day } : null,
      air: hub.air && now - hub.air.at < 6 * 36e5 ? hub.air : null,
      quiet: Object.entries(LIMIT).filter(([k, limit]) => hub.seen[k] && now - hub.seen[k] > limit).map(([k]) => ({ name: NAMES[k], since: hub.seen[k] }))
    };
  }
  var icon = (p) => p.nature === "investment" ? "investment" : p.nature === "card_payment" || p.nature === "own_transfer" ? "transfer" : p.nature === "income" ? "income" : p.nature === "cash" ? "cash" : p.category, natureNote = { investment: "Investing, not counted", card_payment: "Card bill, not counted", own_transfer: "Your own transfer, not counted", income: "Money in", cash: "Cash taken out, not counted", refund: "Refund" }, amountText = (p) => `${p.out ? "" : "+"}${p.currency === "INR" ? inr(p.amount, p.amount < 1e6) : `${p.currency} ${(p.amount / 100).toFixed(2)}`}`, split = (text) => {
    let m = /^(.+?[.!?]”?) (?=[A-Z“])(.+)$/.exec(text);
    return { lead: (m?.[1] ?? text).replace(/\.$/, ""), more: m?.[2] ?? null };
  };
  function look(hub, now, tz, brief = !1) {
    let day = buildDay(hub, now, tz), { today } = day, midnight = at(today, "00:00", tz), dayOf = (ms) => dayAt(ms, tz), place = (ms) => Math.max(0, Math.min(1, (ms - midnight) / 864e5)), found = signals(day, hub.settings.off), calls = day.calls.filter((c) => dayOf(c.start) === today), left = calls.filter((c) => c.end > now), w = worth(hub), { showAmounts } = hub.settings, late = day.work.reduce((s, x) => s + x.overdue, 0), due = day.work.reduce((s, x) => s + x.dueToday, 0), apps = /* @__PURE__ */ new Map();
    for (let x of day.waiting) apps.set(x.app, (apps.get(x.app) ?? 0) + 1);
    let meals = hub.meals.filter((m) => dayOf(m.at) === today), kcal = meals.reduce((s, m) => s + (m.kcal ?? 0), 0), todayRows = hub.payments.filter((p) => dayOf(p.at) === today), sip = day.coming.find((c) => c.kind === "sip"), count = (n, one, many) => ({ figure: String(n), unit: n === 1 ? one : many }), waitingIn = [...apps].map(([a, n]) => apps.size > 1 ? `${n} ${a}` : a).slice(0, 2).join(", "), tiles = [
      {
        area: "work",
        label: "Work",
        ...left.length ? count(left.length, "call left", "calls left") : calls.length ? { figure: "Done", unit: "with calls" } : { figure: "0", unit: "calls" },
        note: late ? `${late} overdue${day.work.length === 1 ? ` in ${day.work[0].name}` : ""}` : due ? `${due} due today` : left[0] ? `Next at ${clock(Math.max(left[0].start, midnight), tz)}` : day.tasks.length ? plural(day.tasks.length, "task") : "Nothing due"
      },
      { area: "messages", label: "Messages", ...count(day.waiting.length, "waiting", "waiting"), note: waitingIn || "No one is waiting" },
      { area: "expenses", label: "Spending", figure: inr(total(todayRows)), unit: "today", note: `${inr(day.week)} this week` },
      { area: "food", label: "Food", ...kcal ? { figure: kcal.toLocaleString("en-IN"), unit: "kcal" } : count(meals.length, "meal", "meals"), note: day.orders ? `${plural(day.orders, "order")} this week` : meals.length ? `${plural(meals.length, "meal")} so far` : "Nothing logged yet" },
      { area: "health", label: "Health", figure: day.steps === null ? "–" : day.steps.toLocaleString("en-IN"), unit: "steps", note: day.sleep === null ? day.air?.aqi ? `Air quality ${day.air.aqi}` : "No sleep recorded" : `Slept ${hoursMinutes(day.sleep)}` },
      { area: "investments", label: "Investments", figure: w ? w.percent === null ? showAmounts && w.value ? inr(w.value) : "–" : percent(w.percent) : "–", unit: w ? w.day ? `on ${shortDay(w.day)}` : "no prices yet" : "not added", note: w ? sip ? `SIP ${when(sip.dueOn, today)}` : showAmounts ? inr(w.value) : "Up to date" : "Import from Zerodha" }
    ], night = hub.health[today]?.night ?? [], gap = longestGap(day), strip = {
      now: place(now),
      sleep: night.filter(([, e]) => e > midnight).map(([s, e]) => ({ from: place(s), to: place(e) })),
      calls: calls.map((c) => ({ from: place(c.start), to: place(c.end) })),
      free: gap && gap.end - gap.start >= 45 * 6e4 && left.length ? { from: place(gap.start), to: place(gap.end) } : null,
      meals: meals.map((m) => place(m.at)),
      payments: todayRows.filter((p) => p.out && p.nature === "spend").map((p) => place(p.at)),
      trips: hub.trips.filter((t) => t.day === today && t.start).map((t) => place(t.start))
    }, week = monday(today), month = `${today.slice(0, 8)}01`, spent = hub.payments.map((p) => ({ p, day: dayOf(p.at) })), share = /* @__PURE__ */ new Map();
    for (let x of spent) counted(x.p) && x.day >= month && share.set(x.p.category, (share.get(x.p.category) ?? 0) + signed(x.p));
    let monthTotal = [...share.values()].reduce((s, v) => s + Math.max(0, v), 0), groups = /* @__PURE__ */ new Map();
    if (!brief) for (let x of [...spent].reverse()) x.day >= addDays(today, -45) && groups.set(x.day, [...groups.get(x.day) ?? [], x.p]);
    let quietText = left.length ? "Nothing needs you right now." : "Nothing needs you right now, and your calls are done.", empty = !hub.payments.length && !hub.calls.length && !Object.keys(hub.health).length && !hub.holdings.length, mins = (n) => Math.round(n / 6e4), ago = (ms) => {
      if (!ms) return null;
      let m = mins(now - ms);
      return m < 2 ? "Just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : dayOf(ms) >= addDays(today, -6) ? weekdayName(dayOf(ms)) : shortDay(dayOf(ms));
    };
    return {
      weekday: weekdayName(today),
      date: String(Number(today.slice(8))),
      month: monthName(today),
      updated: clock(now, tz),
      hour: day.hour,
      headline: empty ? "Connect a few things and your day shows up here." : found[0]?.text ?? quietText,
      ...split(empty ? "Your day shows up here. Connect a few things to start." : found[0]?.text ?? quietText),
      roots: found[0]?.roots ?? [],
      alert: found[1] && found[1].weight >= 50 ? found[1].text : null,
      alertRoots: found[1] && found[1].weight >= 50 ? found[1].roots : [],
      signals: found.map((s) => ({ id: s.id, text: s.text, ...split(s.text), roots: s.roots, area: s.area })),
      tiles,
      strip,
      empty,
      /** What each part of the dial stands for, for when a finger moves over it. */
      moments: brief ? [] : [
        ...strip.sleep.map((x) => ({ ...x, title: "Asleep", note: day.sleep === null ? "" : hoursMinutes(day.sleep) })),
        ...calls.map((c) => ({ from: place(c.start), to: place(c.end), title: c.title, note: `${clock(c.start, tz)} – ${clock(c.end, tz)}` })),
        ...hub.trips.filter((t) => t.day === today && t.start).map((t) => ({ from: place(t.start), to: place(t.start), title: t.title, note: "Leaves" })),
        ...meals.map((m) => ({ from: place(m.at), to: place(m.at), title: m.what, note: m.kcal ? `${m.kcal} kcal` : "" })),
        ...todayRows.filter((p) => p.out && p.nature === "spend").map((p) => ({ from: place(p.at), to: place(p.at), title: p.merchant, note: amountText(p) })),
        ...strip.free ? [{ ...strip.free, title: "Free", note: "" }] : []
      ],
      /** What the middle of the dial says: the next thing, or how the day stands. */
      middle: (() => {
        let n = left[0];
        if (n) return n.start <= now ? { big: clock(n.end, tz), small: `${n.title} ends` } : { big: clock(n.start, tz), small: n.title };
        let t = day.calls.find((c) => dayOf(c.start) === addDays(today, 1));
        return t && day.hour >= 17 ? { big: clock(t.start, tz), small: "Tomorrow" } : { big: String(Number(today.slice(8))), small: weekdayName(today) };
      })(),
      next: left[0] ? { title: left[0].title, time: left[0].start <= now ? `Now, until ${clock(left[0].end, tz)}` : clock(left[0].start, tz) } : null,
      calls: calls.map((c) => ({ title: c.title, time: `${clock(c.start, tz)} – ${clock(c.end, tz)}`, calendar: c.calendar, past: c.end <= now, now: c.start <= now && c.end > now })),
      tomorrow: day.calls.filter((c) => dayOf(c.start) === addDays(today, 1)).map((c) => ({ title: c.title, time: clock(c.start, tz), calendar: c.calendar, past: !1, now: !1 })),
      trips: hub.trips.filter((t) => t.day >= today).sort((a, b) => a.day.localeCompare(b.day)).map((t) => ({ id: t.code, kind: t.kind, title: t.title, when: `${t.day === today ? "Today" : t.day === addDays(today, 1) ? "Tomorrow" : `${weekdayName(t.day).slice(0, 3)}, ${shortDay(t.day)}`}${t.start ? `, ${clock(t.start, tz)}` : ""}`, code: t.code })),
      tasks: [...hub.tasks.filter((t) => !t.doneAt).map((t) => ({ id: t.id, title: t.title, note: null })), ...hub.reminders.map((r, i) => ({ id: `reminder-${i}`, title: r.title, note: r.due ? dayOf(r.due) < today ? "Overdue" : `Reminders, ${when(dayOf(r.due), today)}` : "Reminders" }))],
      replies: [...hub.replies].reverse().map((r) => ({
        id: r.id,
        who: r.who || "Someone",
        app: r.app,
        auto: !!r.auto,
        when: ago(r.at),
        text: r.auto ? r.auto.missedCall ? "Missed call" : r.auto.count > 1 ? `${r.auto.count} messages${r.auto.asks ? ", asked you something" : ""}` : r.auto.asks ? "Asked you something" : "New message" : r.text
      })),
      mail: Object.entries(hub.mail).map(([account, list2]) => ({ account, waiting: list2.map((m) => ({ who: m.from || m.address, subject: m.subject, when: ago(m.at) })) })),
      work: Object.entries(hub.work).map(([id, x]) => ({ id, name: x.name, text: x.overdue ? `${x.overdue} overdue, ${x.open} open` : x.dueToday ? `${x.dueToday} due today, ${x.open} open` : `${x.open} open`, late: x.overdue > 0 })),
      money: {
        today: inr(total(todayRows)),
        week: inr(day.week),
        month: inr(monthTotal),
        monthName: monthName(today),
        compare: day.usualByNow === null ? null : Math.abs(day.week - day.usualByNow) < 1e4 ? "About the same as usual" : `${inr(Math.abs(day.week - day.usualByNow))} ${day.week > day.usualByNow ? "more" : "less"} than usual by ${weekdayName(today)}`,
        over: day.usualByNow !== null && day.week > day.usualByNow * 1.35,
        week7: Array.from({ length: 7 }, (_, i) => {
          let d = addDays(week, i), v = spent.reduce((s, x) => x.day === d && counted(x.p) ? s + signed(x.p) : s, 0);
          return { day: weekdayName(d).slice(0, 1), amount: Math.max(0, v) / 100, today: d === today, text: inr(v) };
        }),
        categories: [...share].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([key2, v]) => ({ key: key2, name: CATEGORY_NAMES[key2], amount: inr(v), share: monthTotal ? v / monthTotal : 0 })),
        days: [...groups].map(([d, list2]) => ({
          label: d === today ? "Today" : d === addDays(today, -1) ? "Yesterday" : `${weekdayName(d)}, ${shortDay(d)}`,
          total: inr(total(list2)),
          payments: list2.map((p) => ({ id: p.id, merchant: p.merchant, icon: icon(p), category: p.category, note: natureNote[p.nature] ?? CATEGORY_NAMES[p.category], detail: [clock(p.at, tz), p.how === "cash" ? "Cash" : [p.bank, p.account && `••${p.account.slice(-4)}`].filter(Boolean).join(" ")].filter(Boolean).join(", "), amount: amountText(p), out: p.out, counted: counted(p) }))
        })),
        coming: day.coming.filter((c) => daysBetween(today, c.dueOn) <= 45).map((c) => ({ id: c.id, kind: c.kind, title: c.title, amount: inr(c.amount), when: c.dueOn === today ? "Today" : c.dueOn === addDays(today, 1) ? "Tomorrow" : shortDay(c.dueOn), soon: daysBetween(today, c.dueOn) <= 3 }))
      },
      investments: w ? {
        value: inr(w.value),
        change: w.change === null ? null : `${w.change > 0 ? "+" : ""}${inr(w.change)}`,
        percent: w.percent === null ? null : percent(w.percent),
        up: (w.change ?? 0) >= 0,
        gain: w.invested === null ? null : `${w.value >= w.invested ? "+" : ""}${inr(w.value - w.invested)} overall`,
        day: w.day ? shortDay(w.day) : null,
        each: (brief ? [] : w.each).map((e) => ({ id: e.isin, name: e.name, kind: e.kind, quantity: `${Number(e.quantity.toFixed(3)).toLocaleString("en-IN")} ${e.kind === "fund" ? "units" : e.quantity === 1 ? "share" : "shares"}`, value: e.value === null ? "No price yet" : inr(e.value), percent: e.percent === null ? null : percent(e.percent), up: (e.percent ?? 0) >= 0 }))
      } : null,
      food: { kcal, protein: meals.reduce((s, m) => s + (m.protein ?? 0), 0), orders: day.orders, meals: [...meals].reverse().map((m) => ({ id: m.id, what: m.what, time: clock(m.at, tz), kcal: m.kcal })) },
      health: {
        steps: day.steps,
        usual: day.usualSteps,
        sleep: day.sleep === null ? null : hoursMinutes(day.sleep),
        air: day.air ? { aqi: hub.air.aqi, temp: hub.air.temp, place: hub.air.place } : null,
        week: Array.from({ length: 7 }, (_, i) => {
          let d = addDays(today, i - 6);
          return { day: weekdayName(d).slice(0, 1), steps: hub.health[d]?.steps ?? 0, sleep: hub.health[d]?.sleep ?? 0, today: d === today };
        })
      },
      seen: Object.fromEntries(Object.keys(hub.seen).map((k) => [k, ago(hub.seen[k])])),
      rules: RULES.map((r) => ({ id: r.id, name: r.name, on: !hub.settings.off.includes(r.id) })),
      settings: hub.settings,
      counts: { payments: hub.payments.length, holdings: hub.holdings.length, sips: hub.sips.length, bills: hub.bills.length }
    };
  }

  // src/notifications.ts
  var CHAT = /^(whatsapp|messages|teams|telegram|signal|slack|instagram|messenger|discord|google chat|linkedin|viber|wechat)/i, MAIL = /^(outlook|gmail|mail|yahoo mail|spark|proton mail)/i, WORK = /^(jira|github|gitlab|trello|asana|notion|linear|bitbucket|confluence|clickup|monday)/i, CODE = /\b(?:otp|one.?time (?:pass|code|pin)|(?:verification|security|login|sign.?in|confirmation) code|passcode)\b/i, CHATTER = /^(?:checking for|you (?:may )?have (?:\d+ |a |some )?(?:new|unread)|\d+ (?:new|unread)|new (?:message|mail|email)s?$|whatsapp web|backup|backing up|restoring|sending|sent$|incoming (?:voice|video|group)|calling|ringing)|\bis calling\b|\b(?:starts|starting) (?:in|now)\b|\bmeeting (?:has )?started\b|\bjoined the (?:chat|meeting|group)\b|\bchanged the group\b/i, REACTION = /^(?:reacted\b|(?:liked|loved|laughed at|disliked|emphasi[sz]ed|questioned) [“"'an]|[\p{Extended_Pictographic}\ufe0f\u200d\p{Emoji_Modifier}]+ to\b)|\breacted (?:to|with)\b/iu, MISSED = /\bmissed (?:a )?(?:group |voice |video |audio )*call\b/i, ASKS = /\?|\b(?:please|pls|plz|kindly|can you|could you|will you|would you|let me know|lmk|call me|call back|reply|respond|confirm|send me|share (?:me|the|your)|need (?:you|your|it|this|the)|asap|urgent|by (?:eod|today|tonight|tomorrow|noon|\d)|waiting for|remind|jaldi|bata(?:o|na|iye)?|bhej(?:o|na|iye|do)?|kab|kya|karo|kar do)\b/i, ROBOT = /\b(?:no.?reply|do.?not.?reply|team|support|alerts?|notifications?|news(?:letter)?|digest|info|service|services|care|help ?desk|offers?|deals?|store|shop|sales|marketing|billing|invoice|receipts?|bank|cards?|insurance|mutual funds?|securities|jobs?|careers|recruit\w*|academy|university|limited|ltd|pvt|llp|inc|official|verified|updates?|google|microsoft|apple|amazon|flipkart|linkedin|atlassian|jira|github|gitlab|trello|zoom|notion|slack|figma|canva|zerodha|kite|coin|sharepoint|onedrive|viva|power ?(?:bi|automate)|swiggy|zomato|blinkit|zepto|bigbasket|myntra|ajio|nykaa|meesho|uber|rapido|irctc|indigo|makemytrip|airtel|jio|phonepe|paytm|cred|hdfc|icici|sbi|kotak|indusind|netflix|hotstar|spotify|bookmyshow|practo|lenskart)\b/i, tidyText = (s) => s.normalize("NFKC").replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").trim(), COMPANY = /^(?:[A-Z]{2}-[A-Z0-9]{3,11}|[A-Z0-9]{6,11})(?:-([PSTG]))?$/;
  function takeText(hub, message2, sender, now, tz) {
    if (sender === null) return takeMessage(hub, message2, now, tz);
    let from = tidyText(sender), heard = { ...hub, seen: { ...hub.seen, "app:Messages": now } }, nothing = (said) => ({ hub: heard, said, changed: !0, quiet: !0 }), read = () => {
      let o = takeMessage(heard, message2, now, tz);
      return o.changed ? o : nothing(o.said);
    };
    if (!from) return read();
    if (/^\+?[\d\s()-]+$/.test(from)) return from.replace(/\D/g, "").length < 10 ? read() : nothing("That isn’t from a bank or a company");
    let company = COMPANY.exec(from);
    return company ? company[1] === "P" ? nothing("That’s an offer, not a payment") : read() : ROBOT.test(from) ? read() : takeChat(hub, "Messages", from, "", tidyText(message2), now);
  }
  function takeNotification(hub, notice, now, tz) {
    let app = appName(notice.app), [title, subtitle, text] = [notice.title, notice.subtitle, notice.text].map((s) => tidyText(s ?? ""));
    return !app || !title && !text ? { hub, said: "Nothing in that notification", changed: !1 } : /^messages$/i.test(app) ? takeText(hub, text, title, now, tz) : readTrip(text, now, tz) ? takeMessage(hub, text, now, tz) : takeChat(hub, app, title, subtitle, text, now);
  }
  function takeChat(hub, app, title, subtitle, text, now) {
    let heard = { ...hub, seen: { ...hub.seen, [`app:${app}`]: now } }, same = (said) => ({ hub: heard, said, changed: !0, quiet: !0 });
    if (CODE.test(`${title} ${text}`)) return same("That’s a one-time code, so nothing was kept");
    let who = title, asks = ASKS.test(text), missedCall = MISSED.test(`${title} ${text}`), names = hub.settings.ownNames.flatMap((n) => n.toLowerCase().split(/\s+/)).filter((n) => n.length > 2), mentionsOwner = /\bmentioned you\b|\breplied to you\b|@you\b/i.test(text) || names.some((n) => new RegExp(`(?:^|[^\\p{L}])@?${n.replace(/[^\p{L}]/gu, "")}(?:[^\\p{L}]|$)`, "iu").test(text));
    if (WORK.test(app)) {
      let m = /^(.{2,40}?) (?:mentioned you|assigned|requested (?:your|a) review|requested changes|commented|replied|added you)\b/i.exec(text) ?? /^(.{2,40}?) (?:mentioned you|assigned|requested your review)\b/i.exec(title);
      if (!m) return same("Nothing to answer");
      who = m[1], asks = !0;
    } else if (CHAT.test(app)) {
      let joined = /^(.+?) @ (.+)$/.exec(title);
      if (joined && (who = joined[1]), (joined || subtitle) && !mentionsOwner && !missedCall) return same("Group messages count only when they mention you");
      (joined || subtitle) && (asks = !0);
    } else if (!MAIL.test(app)) return same("Nothing to add from that app");
    if (!missedCall && (CHATTER.test(text) || REACTION.test(text))) return same("Nothing to answer");
    if (!who || who.toLowerCase() === app.toLowerCase() || /@.+\./.test(who) || ROBOT.test(who)) return same("That isn’t from a person");
    if (who = who.slice(0, 40), hub.settings.ignoredChats.includes(chatKey(app, who))) return same("You asked to ignore this chat");
    let before = hub.replies.find((r) => r.auto && r.app === app && r.who.toLowerCase() === who.toLowerCase()), next = before ? { ...before, auto: { count: before.auto.count + 1, asks: before.auto.asks || asks, missedCall: before.auto.missedCall || missedCall } } : { id: newId(now), who, app, text: "", at: now, auto: { count: 1, asks, missedCall } };
    return { changed: !0, quiet: !!before && before.auto.asks === next.auto.asks && before.auto.missedCall === next.auto.missedCall, said: `${who} is waiting on ${app}`, hub: { ...heard, replies: before ? hub.replies.map((r) => r === before ? next : r) : [...hub.replies, next] } };
  }

  // src/sample.ts
  function sampleHub(now, tz) {
    let today = local(now, tz).day, pay = (day, time, merchant, amount, category, extra = {}) => ({ id: `${day}${time}${merchant}`, at: at(day, time, tz), out: !0, amount: amount * 100, currency: "INR", merchant, category, nature: "spend", how: "upi", account: "1234", bank: "HDFC Bank", ...extra }), usual = [
      [0, "09:10", "Rapido", 84, "transport"],
      [0, "20:15", "Blinkit", 412, "groceries"],
      [1, "13:20", "Corner Cafe", 220, "eating_out"],
      [1, "21:05", "Swiggy", 348, "food_order"],
      [2, "10:02", "Uber", 236, "transport"],
      [2, "19:40", "Zepto", 265, "groceries"],
      [3, "20:50", "Zomato", 429, "food_order"],
      [4, "18:30", "Myntra", 1299, "shopping"],
      [5, "12:15", "DMart", 1840, "groceries"],
      [6, "19:20", "BookMyShow", 640, "fun"]
    ], payments = [];
    for (let back of [28, 21, 14, 7, 0]) for (let [n, time, who, amount, category] of usual) {
      let day = addDays(monday(today), n - back);
      at(day, time, tz) < now && payments.push(pay(day, time, who, amount + back % 9, category));
    }
    payments.push(pay(addDays(today, -1), "20:41", "Swiggy", 512, "food_order", { how: "card", account: "5678", bank: "ICICI Bank" }), pay(addDays(today, -2), "21:12", "Swiggy", 389, "food_order"), pay(addDays(today, -1), "18:05", "Decathlon", 4299, "shopping", { how: "card", account: "5678", bank: "ICICI Bank" })), payments.push(pay(addDays(today, -3), "08:00", "Indian Clearing Corp", 5e3, "other", { nature: "investment", how: "autopay" })), at(today, "08:48", tz) < now && payments.push(pay(today, "08:48", "Rapido", 96, "transport"), pay(today, "09:22", "Corner Cafe", 144, "eating_out"));
    let hub = { ...emptyHub(), payments: payments.sort((a, b) => a.at - b.at) }, run = (a) => {
      hub = act(hub, a, now, tz).hub;
    }, t = (time, day = today) => at(day, time, tz);
    run({ do: "calendar", reminders: [{ title: "Renew car insurance", due: t("18:00", addDays(today, 1)) }], birthdays: [{ name: "Meera", day: addDays(today, 1) }], calls: [
      { title: "Team stand-up", start: t("10:30"), end: t("10:45"), calendar: "Work", people: ["ravi.k@example.com"] },
      { title: "Design review", start: t("11:30"), end: t("12:15"), calendar: "Work", people: ["anita.rao@example.com", "ravi.k@example.com"] },
      { title: "Client call", start: t("13:00"), end: t("13:45"), calendar: "Work", people: ["sam@client.example"] },
      { title: "Planning", start: t("17:00"), end: t("17:45"), calendar: "Office", people: ["anita.rao@example.com"] },
      { title: "Team stand-up", start: t("10:30", addDays(today, 1)), end: t("10:45", addDays(today, 1)), calendar: "Work", people: [] },
      { title: "Dentist", start: t("16:00", addDays(today, 1)), end: t("16:30", addDays(today, 1)), calendar: "Home", people: [] }
    ] }), run({ do: "health", days: Object.fromEntries([["23:30", "07:05", 455], ["23:50", "07:10", 430], ["00:10", "07:00", 400], ["23:20", "07:00", 450], ["23:40", "07:15", 445], ["00:05", "07:20", 425], ["01:25", "06:45", 312]].map(([bed, wake, sleep], i) => {
      let day = addDays(today, i - 6), from = at(bed.startsWith("2") ? addDays(day, -1) : day, bed, tz);
      return [day, { steps: [7820, 9140, 6350, 8800, 10240, 7410, Math.max(400, Math.round((now - t("07:00")) / 36e5 * 610))][i], sleep, night: [[from, at(day, wake, tz)]] }];
    })) }), run({ do: "work", id: "jira", name: "Jira", noun: "issue", due: [addDays(today, -4), addDays(today, -2), today, addDays(today, 5), null, null, null] }), run({ do: "work", id: "gitlab", name: "GitLab", noun: "review", due: [null, null] }), hub.replies = [
      { id: "r1", who: "Anita Rao", app: "WhatsApp", text: "Can you share the final numbers before planning?", at: now - 4 * 36e5 },
      { id: "r2", who: "Ravi Kumar", app: "Teams", text: "", at: now - 50 * 6e4, auto: { count: 2, asks: !0, missedCall: !1 } }
    ], run({ do: "meal", what: "2 idli and sambar", at: Math.min(now, t("08:15")) }), now > t("13:50") && run({ do: "meal", what: "2 roti, dal and curd", at: t("13:50") });
    let due = local(now, tz).day, nextFifth = Number(due.slice(8)) <= 5 ? `${due.slice(0, 8)}05` : (() => {
      let n = /* @__PURE__ */ new Date(`${due.slice(0, 8)}01T00:00:00Z`);
      return n.setUTCMonth(n.getUTCMonth() + 1), `${n.toISOString().slice(0, 8)}05`;
    })();
    hub.bills = [{ id: "b1", kind: "card_bill", title: "HDFC card bill", amount: 1245e3, dueOn: nextFifth, paid: !1 }, { id: "b2", kind: "autopay", title: "Netflix", amount: 64900, dueOn: addDays(today, 4), paid: !1 }], hub.sips = [{ id: "s1", name: "Nifty index fund", amount: 5e5, day: 5 }, { id: "s2", name: "Flexi cap fund", amount: 3e5, day: 5 }], hub.holdings = [
      { isin: "INF000A00001", kind: "fund", symbol: "", name: "Nifty Index Fund, Direct Growth", quantity: 842.615, average: 198.4 },
      { isin: "INF000B00001", kind: "fund", symbol: "", name: "Flexi Cap Fund, Direct Growth", quantity: 1204.33, average: 71.2 },
      { isin: "INE000A00001", kind: "stock", symbol: "SAMPLEBANK", name: "SAMPLEBANK", quantity: 24, average: 1480 },
      { isin: "INE000B00001", kind: "stock", symbol: "SAMPLETECH", name: "SAMPLETECH", quantity: 10, average: 3320 }
    ];
    let last = addDays(today, -1);
    return hub.prices = { INF000A00001: { day: last, price: 238.88, previous: 237.31 }, INF000B00001: { day: last, price: 86.42, previous: 86.01 }, INE000A00001: { day: last, price: 1712.5, previous: 1698.2 }, INE000B00001: { day: last, price: 3188, previous: 3204.5 } }, hub.trips = [{ kind: "train", title: "Train 12952, NDLS to MMCT", day: addDays(today, 6), start: at(addDays(today, 6), "16:55", tz), code: "2400000001" }], hub.air = { aqi: 168, temp: 19, feels: 18, rainFrom: null, place: "Sample City", at: now }, hub.seen = { bank: now - 40 * 6e4, health: now - 5 * 6e4, calendar: now - 5 * 6e4, holdings: now - 72 * 36e5, prices: now - 14 * 36e5, "work:jira": now - 25 * 6e4, "work:gitlab": now - 25 * 6e4, air: now, "app:WhatsApp": now - 12 * 6e4, "app:Teams": now - 50 * 6e4 }, hub;
  }

  // src/brain.ts
  var open = (text) => {
    let start = emptyHub(), saved = text ? JSON.parse(text) : {};
    return { ...start, ...saved, settings: { ...start.settings, ...saved.settings } };
  }, answer = (o, now, tz) => {
    let kept = o.changed ? tidy(o.hub, now, tz) : null;
    return JSON.stringify({ hub: kept && JSON.stringify(kept.hub), old: kept?.old.length ? `${kept.old.join(`
`)}
` : null, said: o.said, quiet: !o.changed || !!o.quiet });
  }, screen = (hub, now, tz) => JSON.stringify(look(open(hub), now, tz));
  function turns(hub, now, tz) {
    let until = now + 6 * 36e5, exact2 = [...hub.calls.flatMap((c) => [c.start, c.end]), ...hub.trips.flatMap((t) => t.start ?? []), at(addDays(dayAt(now, tz), 1), "00:00", tz)].filter((t) => t > now && t < until), steps = [0, 20, 40, 60, 80, 100, 120, 160, 200, 240, 300, 360].map((m) => now + m * 6e4).filter((t) => t === now || !exact2.some((e) => Math.abs(e - t) < 6 * 6e4));
    return [.../* @__PURE__ */ new Set([...steps, ...exact2])].sort((a, b) => a - b).slice(0, 18);
  }
  var timeline = (hub, now, tz) => {
    let h = open(hub);
    return JSON.stringify(turns(h, now, tz).map((t) => ({ at: t, screen: look(h, t, tz, !0) })));
  }, message = (hub, text, sender, now, tz) => answer(takeText(open(hub), text, sender, now, tz), now, tz), notification = (hub, notice, now, tz) => answer(takeNotification(open(hub), JSON.parse(notice), now, tz), now, tz), action = (hub, a, now, tz) => answer(act(open(hub), JSON.parse(a), now, tz), now, tz), prices = (hub, kind, file, now, tz) => answer(takePrices(open(hub), kind, file, now), now, tz), holdings = (sheets) => JSON.stringify(readHoldings(JSON.parse(sheets))), wanted = (hub) => {
    let h = open(hub);
    return JSON.stringify({ funds: h.holdings.some((x) => x.kind === "fund"), stocks: h.holdings.some((x) => x.kind === "stock"), missing: h.holdings.filter((x) => x.kind === "stock" && !h.prices[x.isin]).length, pricesAt: h.seen.prices ?? 0 });
  }, knowsMeal = (what) => JSON.stringify(estimateFood(what)?.complete ?? !1), sample = (now, tz) => JSON.stringify(sampleHub(now, tz));
  return __toCommonJS(brain_exports);
})();
