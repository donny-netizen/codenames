import { WORDS } from "./words.js";

// Rejection sampling avoids giving low indices extra weight.
function randomIndex(length) {
  const range = 2 ** 32;
  const limit = range - (range % length);
  const value = new Uint32Array(1);
  do {
    crypto.getRandomValues(value);
  } while (value[0] >= limit);
  return value[0] % length;
}

function draw(pool, count) {
  const copy = [...pool];
  for (let i = 0; i < count; i++) {
    const j = i + randomIndex(copy.length - i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

export function dealWords() {
  return draw(WORDS, 25);
}

export function makeKeyDeck() {
  const cards = [];
  const seen = new Set();
  const offset = randomIndex(2);
  while (cards.length < 15) {
    const blueStarts = (cards.length + offset) % 2 === 0;
    const colors = [
      ...Array(blueStarts ? 9 : 8).fill("Blue"),
      ...Array(blueStarts ? 8 : 9).fill("Red"),
      ...Array(7).fill("Neutral"),
      "Assassin",
    ];
    const card = draw(colors, 25);
    const signature = card.join(",");
    if (seen.has(signature)) continue;
    seen.add(signature);
    cards.push(card);
  }
  return cards;
}

export function dealKey() {
  const cards = makeKeyDeck();
  return cards[randomIndex(cards.length)];
}
