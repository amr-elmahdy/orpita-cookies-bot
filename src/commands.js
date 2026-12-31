import { ITEMS } from "./items.js";

export const commands = [
  { name: "ping", description: "Check if the bot is alive" },
  {
    name: "give",
    description: "Give an item to someone",
    options: [
      { name: "user", description: "Who to give to", type: 6, required: true },
      { name: "quantity", description: "How many (default 1)", type: 4, required: false, min_value: 1 },
      {
        name: "item", description: "Which item (default Cookie)", type: 3, required: false,
        choices: ITEMS.map((i) => ({ name: `${i.emoji} ${i.name}`, value: i.id })),
      },
    ],
  },
  { name: "balance", description: "See what you have" },
  { name: "daily", description: "Claim your daily cookies" },
  { name: "leaderboard", description: "Weekly leaderboard" },
  { name: "shop", description: "Buy and sell items", options: [
    { name: "action", description: "What to do", type: 3, required: false, choices: [
      { name: "buy", value: "buy" }, { name: "sell", value: "sell" },
    ] },
    { name: "item", description: "Which item", type: 3, required: false,
      choices: ITEMS.map((i) => ({ name: `${i.emoji} ${i.name}`, value: i.id })) },
    { name: "quantity", description: "How many (default 1)", type: 4, required: false, min_value: 1 },
  ] },
  { name: "steal", description: "Try to steal an item", options: [
    { name: "user", description: "Who to steal from", type: 6, required: true },
    { name: "item", description: "Which item", type: 3, required: true,
      choices: ITEMS.filter((i) => !i.birthday && i.value <= 250).map((i) => ({ name: `${i.emoji} ${i.name}`, value: i.id })) },
  ] },
  { name: "birthday", description: "Set your birthday or contribute to a cake", options: [
    { name: "action", description: "What to do", type: 3, required: true, choices: [
      { name: "set", value: "set" }, { name: "contribute", value: "contribute" },
    ] },
    { name: "day", description: "Day of month", type: 4, required: false, min_value: 1, max_value: 31 },
    { name: "month", description: "Month", type: 4, required: false, min_value: 1, max_value: 12 },
    { name: "user", description: "Whose cake", type: 6, required: false },
    { name: "item", description: "Cupcake (50) or Cake Slice (100)", type: 3, required: false, choices: [
      { name: "🧁 Cupcake — 50", value: "cupcake" }, { name: "🍰 Cake Slice — 100", value: "cake_slice" },
    ] },
  ] },
  { name: "grant", description: "Board: grant a reward", options: [
    { name: "user", description: "Who gets it", type: 6, required: true },
    { name: "item", description: "Which item", type: 3, required: true,
      choices: ITEMS.filter((i) => !i.birthday).map((i) => ({ name: `${i.emoji} ${i.name} — ${i.value}`, value: i.id })) },
    { name: "reason", description: "Why", type: 3, required: true },
    { name: "quantity", description: "How many", type: 4, required: false, min_value: 1, max_value: 100 },
    { name: "silent", description: "No announcement, moderation log only", type: 5, required: false },
  ] },
  { name: "deduct", description: "Board: deduct an item", options: [
    { name: "user", description: "Who loses it", type: 6, required: true },
    { name: "item", description: "Which item", type: 3, required: true,
      choices: ITEMS.map((i) => ({ name: `${i.emoji} ${i.name} — ${i.value}`, value: i.id })) },
    { name: "reason", description: "Why", type: 3, required: true },
    { name: "quantity", description: "How many", type: 4, required: false, min_value: 1, max_value: 100 },
  ] },
  { name: "drop", description: "Board: drop a cookie here", options: [
    { name: "item", description: "Which item (default Cookie)", type: 3, required: false,
      choices: ITEMS.filter((i) => !i.birthday).map((i) => ({ name: `${i.emoji} ${i.name}`, value: i.id })) },
  ] },
  { name: "wipe-data", description: "Founder only: wipe ALL bot data", options: [
    { name: "password", description: "Type the confirmation password", type: 3, required: true },
  ] },
  { name: "profile", description: "See a profile", options: [
    { name: "user", description: "Whose profile (default yours)", type: 6, required: false },
  ] },
];
