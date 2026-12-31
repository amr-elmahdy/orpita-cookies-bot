// Item ladder (design agreed 2026-12-30, values may change).
// Birthday items are special: 10 cake slices (or 20 cupcakes) complete a
// Birthday Cake, gifted by members on a real birthday or join anniversary.
export const ITEMS = [
  { id: "cookie", emoji: "🍪", name: "Cookie", value: 1 },
  { id: "milk", emoji: "🥛", name: "Milk", value: 10 },
  { id: "tea", emoji: "🍵", name: "Tea", value: 50 },
  { id: "cupcake", emoji: "🧁", name: "Cupcake", value: 50, birthday: true },
  { id: "coffee", emoji: "☕", name: "Coffee", value: 100 },
  { id: "cake_slice", emoji: "🍰", name: "Cake Slice", value: 100, birthday: true },
  { id: "pretzel", emoji: "🥨", name: "Pretzel", value: 250 },
  { id: "donut", emoji: "🍩", name: "Donut", value: 500 },
  { id: "pudding", emoji: "🍮", name: "Pudding", value: 1000 },
  { id: "pancakes", emoji: "🥞", name: "Pancakes", value: 2500 },
  { id: "honey_jar", emoji: "🍯", name: "Honey Jar", value: 5000 },
  { id: "ramen", emoji: "🍜", name: "Ramen", value: 10000 },
];

export const BIRTHDAY_CAKE = { id: "birthday_cake", emoji: "🎂", name: "Birthday Cake", value: 1000, birthday: true, slicesNeeded: 10 };

export const itemById = (id) => ITEMS.find((i) => i.id === id) ?? (id === BIRTHDAY_CAKE.id ? BIRTHDAY_CAKE : null);
