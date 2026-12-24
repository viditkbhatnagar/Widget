/** Energy (kcal) and protein (g) for one usual serving. The iPhone's own model estimates what isn't here. */
const FOODS: [RegExp, number, number][] = [
  // Dishes that already include whatever is named before them, such as "paneer roll"
  [/(?:[a-z]+ )*(?:rolls?|wraps?|frankies?)\b/, 380, 14], [/(?:[a-z]+ )*shawarmas?\b/, 480, 24], [/(?:[a-z]+ )*sandwich(?:es)?\b/, 300, 11], [/(?:[a-z]+ )*burgers?\b/, 480, 20], [/(?:[a-z]+ )*pizzas?\b/, 285, 12], [/(?:[a-z]+ )*pasta\b/, 420, 13],
  [/(?:[a-z]+ )*(?:noodles|maggi|chow ?mein)\b/, 380, 9], [/(?:[a-z]+ )*salads?\b/, 150, 5], [/(?:[a-z]+ )*soups?\b/, 120, 5], [/(?:[a-z]+ )*momos?\b/, 45, 2], [/(?:[a-z]+ )*thali\b/, 800, 25],
  [/chicken biryani|mutton biryani/, 560, 26], [/(?:[a-z]+ )*biryani/, 450, 12], [/(?:[a-z]+ )*(?:pulao|fried rice)/, 350, 8], [/khichdi/, 280, 9], [/curd rice/, 270, 7],
  [/butter naan/, 310, 8], [/naan/, 260, 8], [/(aloo|gobi|paneer|stuffed|methi) paratha/, 300, 7], [/paratha/, 230, 5], [/\b(roti|chapati|phulka)/, 105, 3], [/puri|poori/, 140, 2], [/kulcha/, 270, 7],
  [/masala dosa/, 340, 7], [/dosa/, 170, 4], [/idli/, 60, 2], [/vada pav/, 290, 6], [/medu vada|\bvada/, 135, 4], [/uttapam/, 230, 6], [/upma/, 250, 6], [/poha/, 250, 5], [/dhokla/, 160, 7], [/pav bhaji/, 420, 11], [/chole bhature/, 600, 15],
  [/\b(rice|chawal)\b/, 205, 4], [/dal makhani/, 280, 11], [/\b(dal|daal|sambar)\b/, 180, 9], [/kadhi/, 150, 5], [/rajma|chole|chana/, 260, 12],
  [/paneer (butter masala|tikka masala|makhani)|shahi paneer/, 400, 14], [/paneer (tikka|bhurji)/, 290, 18], [/palak paneer/, 280, 14], [/paneer/, 280, 17],
  [/butter chicken/, 440, 28], [/chicken (curry|masala|tikka|breast)|(grilled|tandoori) chicken/, 290, 32], [/\bchicken\b/, 280, 28], [/fish( curry| fry)?/, 230, 25], [/mutton( curry)?/, 340, 26], [/kebabs?/, 250, 18],
  [/egg curry/, 240, 14], [/egg bhurji/, 220, 14], [/\b(omelette|omelet)/, 190, 13], [/\beggs?\b/, 75, 6],
  [/(mixed veg|bhindi|aloo|gobi)? ?(sabzi|sabji)|mixed veg|bhindi|aloo( gobi)?|gobi/, 140, 4], [/raita/, 90, 4], [/\b(curd|dahi|yog(h)?urt)\b/, 100, 6], [/buttermilk|chaas/, 45, 2], [/lassi/, 220, 7],
  [/samosa/, 260, 4], [/fries/, 320, 4], [/papad/, 45, 3], [/chutney/, 40, 1], [/pickle|achar/, 20, 0], [/sprouts/, 120, 9],
  [/oats|porridge/, 220, 8], [/cornflakes|cereal|muesli/, 240, 7], [/peanut butter/, 95, 4], [/(brown |multigrain )?(toast|bread)/, 80, 3], [/protein shake|whey/, 150, 25], [/smoothie/, 230, 7],
  [/banana/, 105, 1], [/apple/, 95, 0], [/mango/, 150, 1], [/\bfruits?\b/, 100, 1], [/almonds|nuts|cashews?|peanuts/, 165, 6], [/biscuits?|cookies?/, 60, 1], [/chocolate/, 210, 3], [/ice ?cream|kulfi/, 210, 4], [/kheer/, 230, 6], [/gulab jamun|rasgulla|jalebi|la(d)?doo|barfi|sweet/, 150, 2], [/cake|pastry/, 320, 4],
  [/black (coffee|tea)|green tea|lemon tea/, 5, 0], [/(masala )?\b(chai|tea)\b/, 80, 2], [/cappuccino|latte/, 140, 8], [/coffee/, 60, 2], [/\bmilk\b/, 150, 8], [/juice/, 120, 1], [/coconut water/, 45, 0], [/nimbu pani|lemonade/, 60, 0], [/\b(diet|zero) (coke|pepsi)|(coke|pepsi) zero/, 1, 0], [/coke|pepsi|cola|soft drink/, 140, 0], [/butter|ghee/, 60, 0],
];
const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, half: 0.5, couple: 2 };
/** Words that say how much or when, not what. */
const FILLER = /\b(?:\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|half|couple|of|the|some|my|had|ate|for|and|with|plus|extra|small|medium|large|big|full|plain|fresh|hot|cold|homemade|home|made|veg|cup|cups|glass|glasses|bowls?|plates?|katoris?|pieces?|pcs?|slices?|servings?|breakfast|lunch|dinner|snacks?|today|[a-z]{1,2})\b|[^a-z ]/g;

/** Adds up what it knows. `complete` is true when it recognised everything that was named. */
export function estimateFood(what: string): { kcal: number; protein: number; complete: boolean } | null {
  let kcal = 0; let protein = 0; let known = false; let complete = true;
  for (const part of what.toLowerCase().split(/,|\band\b|\bwith\b|\+|&/)) {
    const amount = /\b(\d+(?:\.\d+)?)\b/.exec(part)?.[1];
    const word = Object.keys(WORDS).find((w) => new RegExp(`\\b${w}\\b`).test(part));
    let times = Math.min(12, amount ? Number(amount) : word ? WORDS[word]! : 1);
    // "Rajma chawal" is two foods in one breath, so each one found is taken out before looking again.
    let rest = part;
    for (let food = FOODS.find(([p]) => p.test(rest)); food; food = FOODS.find(([p]) => p.test(rest))) {
      rest = rest.replace(food[0], ' ');
      kcal += food[1] * times; protein += food[2] * times; known = true; times = 1;
    }
    if (rest.replace(FILLER, ' ').trim()) complete = false;
  }
  return known ? { kcal: Math.round(kcal / 10) * 10, protein: Math.round(protein), complete } : null;
}
