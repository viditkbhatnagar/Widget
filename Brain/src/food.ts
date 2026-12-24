/** Rough energy (kcal) and protein (g) for one usual serving. Used when the iPhone's own model isn't available. */
const FOODS: [RegExp, number, number][] = [
  [/butter naan/, 310, 8], [/naan/, 260, 8], [/(aloo|gobi|paneer|stuffed) paratha/, 300, 7], [/paratha/, 230, 5], [/\b(roti|chapati|phulka)s?\b/, 105, 3], [/puri|poori/, 140, 2], [/kulcha/, 270, 7],
  [/masala dosa/, 340, 7], [/dosa/, 170, 4], [/idli/, 60, 2], [/vada pav/, 290, 6], [/medu vada|\bvada\b/, 135, 4], [/uttapam/, 230, 6], [/upma/, 250, 6], [/poha/, 250, 5], [/pav bhaji/, 420, 11], [/chole bhature/, 600, 15],
  [/chicken biryani|mutton biryani/, 560, 26], [/biryani/, 450, 12], [/pulao|fried rice/, 350, 8], [/khichdi/, 280, 9], [/curd rice/, 270, 7], [/\brice\b/, 205, 4],
  [/dal makhani/, 280, 11], [/\b(dal|daal|sambar)\b/, 180, 9], [/rajma|chole|chana/, 260, 12], [/paneer (butter masala|tikka masala|makhani)|shahi paneer/, 400, 14], [/palak paneer/, 280, 14], [/paneer/, 280, 17],
  [/butter chicken/, 440, 28], [/chicken (curry|masala|tikka|breast)|grilled chicken/, 290, 32], [/\bchicken\b/, 280, 28], [/fish/, 230, 25], [/mutton/, 340, 26], [/\b(omelette|omelet)\b/, 190, 13], [/\beggs?\b/, 75, 6],
  [/sabzi|sabji|bhindi|aloo|gobi|mixed veg/, 140, 4], [/raita/, 90, 4], [/\b(curd|dahi|yog(h)?urt)\b/, 100, 6], [/buttermilk|chaas/, 45, 2], [/lassi/, 220, 7],
  [/samosa/, 260, 4], [/momos?/, 45, 2], [/noodles|maggi|chow ?mein/, 380, 9], [/pasta/, 420, 13], [/pizza/, 285, 12], [/burger/, 480, 20], [/sandwich/, 300, 11], [/wrap|\broll\b|frankie/, 380, 14], [/fries/, 320, 4], [/salad/, 150, 5], [/soup/, 120, 5],
  [/oats|porridge/, 220, 8], [/cornflakes|cereal|muesli/, 240, 7], [/toast|bread/, 80, 3], [/protein shake|whey/, 150, 25], [/smoothie/, 230, 7],
  [/banana/, 105, 1], [/apple/, 95, 0], [/mango/, 150, 1], [/\bfruits?\b/, 100, 1], [/almonds|nuts|cashew/, 165, 6], [/biscuits?|cookies?/, 60, 1], [/chocolate/, 210, 3], [/ice ?cream|kulfi/, 210, 4], [/gulab jamun|rasgulla|jalebi|sweet/, 150, 2], [/cake|pastry/, 320, 4],
  [/\b(chai|tea)\b/, 80, 2], [/cappuccino|latte/, 140, 8], [/coffee/, 60, 2], [/\bmilk\b/, 150, 8], [/juice/, 120, 1], [/coke|pepsi|cola|soft drink/, 140, 0],
];
const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, half: 0.5, couple: 2 };

export function estimateFood(what: string): { kcal: number; protein: number } | null {
  let kcal = 0; let protein = 0; let known = false;
  for (const part of what.toLowerCase().split(/,|\band\b|\bwith\b|\+|&/)) {
    const food = FOODS.find(([p]) => p.test(part));
    if (!food) continue;
    const amount = /\b(\d+(?:\.\d+)?)\b/.exec(part)?.[1];
    const word = Object.keys(WORDS).find((w) => new RegExp(`\\b${w}\\b`).test(part));
    const times = Math.min(12, amount ? Number(amount) : word ? WORDS[word]! : 1);
    kcal += food[1] * times; protein += food[2] * times; known = true;
  }
  return known ? { kcal: Math.round(kcal / 10) * 10, protein: Math.round(protein) } : null;
}
