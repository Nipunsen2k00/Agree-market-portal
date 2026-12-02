// Emoji "photo" for each crop, so listing cards have a visual without needing image uploads.
const BY_NAME = [
  [/carrot/i, '🥕'],
  [/leek|spring onion/i, '🧅'],
  [/bean/i, '🫛'],
  [/cabbage|lettuce/i, '🥬'],
  [/tomato/i, '🍅'],
  [/potato/i, '🥔'],
  [/onion/i, '🧅'],
  [/pumpkin/i, '🎃'],
  [/brinjal|eggplant/i, '🍆'],
  [/chill?i|pepper/i, '🌶️'],
  [/banana|ambul/i, '🍌'],
  [/rice|paddy/i, '🌾'],
  [/corn|maize/i, '🌽'],
  [/coconut/i, '🥥'],
  [/mango/i, '🥭'],
  [/pineapple/i, '🍍'],
  [/papaya|fruit/i, '🍈'],
];
const BY_CATEGORY = { vegetable: '🥦', fruit: '🍎', grain: '🌾' };

export function cropEmoji(crop = {}) {
  const hit = BY_NAME.find(([re]) => re.test(crop.name || ''));
  if (hit) return hit[1];
  return BY_CATEGORY[(crop.category || '').toLowerCase()] || '🌱';
}

export const categoryClass = (category = '') => `cat-${category.toLowerCase()}`;
