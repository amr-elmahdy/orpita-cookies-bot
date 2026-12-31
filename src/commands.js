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
  { name: "profile", description: "See a profile", options: [
    { name: "user", description: "Whose profile (default yours)", type: 6, required: false },
  ] },
];
