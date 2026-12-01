export function check(ok, message, status = 400) {
  if (!ok) throw Object.assign(new Error(message), { status });
}
export function validateBoard(words, key) {
  check(
    Array.isArray(words) &&
      words.length === 25 &&
      words.every(
        (w) => typeof w === "string" && w.trim() && w.trim().length <= 40,
      ),
    "Enter 25 board words.",
  );
  check(
    new Set(words.map((w) => w.trim().toUpperCase())).size === 25,
    "Each tile must have a different word.",
  );
  check(Array.isArray(key) && key.length === 25, "Enter all 25 key colors.");
  let counts = ["Red", "Blue", "Neutral", "Assassin"].map(
    (c) => key.filter((x) => x === c).length,
  );
  check(
    Math.min(counts[0], counts[1]) === 8 &&
      Math.max(counts[0], counts[1]) === 9 &&
      counts[2] === 7 &&
      counts[3] === 1,
    "Key needs 9 starting, 8 opposing, 7 neutral and 1 assassin.",
  );
}
export function assign(seats) {
  const sorted = [...seats].sort((a, b) =>
    a.name.toLowerCase().localeCompare(b.name.toLowerCase(), "en"),
  );
  sorted.forEach((s, i) => {
    s.rank = i + 1;
    s.score = s.rank + s.pick;
    s.team = s.score % 2 ? "Red" : "Blue";
  });
  const best = [...sorted].sort(
    (a, b) =>
      b.score - a.score || a.name.length - b.name.length || a.rank - b.rank,
  );
  for (const team of ["Red", "Blue"]) {
    const members = best.filter((s) => s.team === team);
    while (members.length > seats.length / 2) members.pop().team = other(team);
  }
  for (const team of ["Red", "Blue"])
    best
      .filter((s) => s.team === team)
      .forEach((s, i) => (s.role = i ? "Operative" : "Spymaster"));
}
export const other = (t) => (t === "Red" ? "Blue" : "Red");
const operatives = (g) =>
  g.seats
    .filter((s) => s.team === g.team && s.role === "Operative")
    .sort((a, b) => a.rank - b.rank);
export function log(g, kind, speaker, text) {
  g.log.push({ kind, speaker, text });
}
export function begin(g) {
  g.team = g.key.filter((c) => c === "Red").length === 9 ? "Red" : "Blue";
  g.cursors = { Red: 0, Blue: 0 };
  g.reveals = {};
  g.token = 0;
  g.status = "playing";
  newTurn(g);
}
function newTurn(g) {
  g.guesses = 0;
  g.clue = null;
  g.stage = "clue";
  g.actor = g.seats.find((s) => s.team === g.team && s.role === "Spymaster").id;
  const announcements = [
    g.team + "’s turn. Go!",
    "Okay, " + g.team + ", you’re up.",
    "Over to " + g.team + ".",
  ];
  const turn = g.log.filter((entry) => entry.kind === "turn").length;
  log(g, "turn", "Referee", announcements[turn % announcements.length]);
  g.token++;
}
function decision(g) {
  const ops = operatives(g);
  g.talk = 0;
  g.stage = ops.length === 2 ? "discuss" : "final";
  g.actor = ops[g.cursors[g.team]].id;
  g.token++;
}
// Catch common inflections and derivatives without rejecting every shared substring.
const clueSuffixes = ["s", "es", "ed", "ing", "er", "ers", "al", "ly", "less", "ful", "ness"];
export function sharesClueForm(clue, tile) {
  const a = clue.toLowerCase();
  const b = tile.toLowerCase();
  if (a === b) return true;
  const breakForms = ["break", "breaks", "broke", "broken", "breaking", "breakage"];
  if (breakForms.includes(a) && breakForms.includes(b)) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  return short.length >= 3 && long.startsWith(short) &&
    clueSuffixes.includes(long.slice(short.length));
}

export function act(g, id, token, a) {
  check(
    g.status === "playing" &&
      !g.paused &&
      !g.seats.some((s) => s.id === g.actor && s.paused),
    "Game or seat paused, or round complete.",
    409,
  );
  check(
    g.actor === id && g.token === token,
    "That turn is no longer available.",
    409,
  );
  check(a && typeof a === "object", "Action required.");
  const seat = g.seats.find((s) => s.id === id);
  if (g.stage === "clue") {
    check(
      typeof a.word === "string" &&
        /^[A-Za-z]{1,40}$/.test(a.word) &&
        !g.words.some(
          (w, i) =>
            g.reveals[i] === undefined &&
            sharesClueForm(a.word, w),
        ),
      "Give one English clue word without using a visible tile or a form of it.",
    );
    check(
      a.count === "unlimited" ||
        (Number.isInteger(a.count) && a.count >= 0 && a.count <= 9),
      "Invalid clue count.",
    );
    g.clue = { word: a.word, count: a.count };
    log(g, "clue", seat.name, a.word + " " + a.count);
    decision(g);
    return;
  }
  if (g.stage === "discuss") {
    check(
      typeof a.text === "string" && a.text.trim() && a.text.length <= 240,
      "Use one short discussion line.",
    );
    log(g, "discussion", seat.name, a.text.trim());
    const ops = operatives(g);
    g.talk++;
    g.token++;
    if (g.talk === 1) g.actor = ops[(g.cursors[g.team] + 1) % ops.length].id;
    else {
      g.actor = ops[g.cursors[g.team]].id;
      g.stage = "final";
    }
    return;
  }
  const banter = typeof a.banter === "string" ? a.banter.trim() : "";
  check(a.banter === undefined || (typeof a.banter === "string" && banter.length <= 120),
    "Optional banter must be at most 120 characters.");
  const pass = a.pass === true;
  let color;
  if (pass) check(g.guesses > 0, "Make one guess before passing.");
  else {
    check(
      Number.isInteger(a.tile) &&
        a.tile >= 0 &&
        a.tile < 25 &&
        g.reveals[a.tile] === undefined,
      "Choose an unrevealed tile.",
    );
    color = g.key[a.tile];
    g.reveals[a.tile] = color;
    g.guesses++;
  }
  log(
    g,
    pass ? "pass" : "reveal",
    seat.name,
    pass ? "Pass" : g.words[a.tile] + " · " + color,
  );
  if (banter && !g.log.slice(-6).some((entry) => entry.kind === "banter"))
    log(g, "banter", seat.name, banter);
  if (!pass && color !== g.team) {
    const speakerTeam = color === "Neutral" ? g.team : other(g.team);
    const spymaster = g.seats.find(
      (player) => player.team === speakerTeam && player.role === "Spymaster",
    );
    const lines = color === "Neutral"
      ? ["That tile had other plans.", "The civilians would like to be left out of this.", "Well, that was a scenic detour.", "A civilian. We’ve interrupted someone’s lunch.", "Let’s call that a field trip."]
      : color === "Assassin"
        ? ["Bold strategy. Very short strategy.", "The assassin appreciates the house call.", "Well, that escalated efficiently."]
        : ["Thanks for doing our paperwork.", "We usually have to find our own agents.", "Much obliged. We’ll take it from here.", "Do you offer delivery for the rest?", "That one comes with our compliments."];
    const recent = g.log.slice(-8);
    const used = new Set(g.log.filter((entry) => entry.kind === "reaction").map((entry) => entry.text));
    const line = lines.find((text) => !used.has(text));
    if (line && (color === "Assassin" || !recent.some((entry) => entry.kind === "reaction")))
      log(g, "reaction", spymaster.name, line);
  }
  const ops = operatives(g);
  g.cursors[g.team] = (g.cursors[g.team] + 1) % ops.length;
  const winner =
    color === "Assassin"
      ? other(g.team)
      : ["Red", "Blue"].find((t) =>
          g.key.every((c, i) => c !== t || g.reveals[i] === t),
        );
  if (winner) {
    g.status = "finished";
    g.winner = winner;
    g.assassinatedTeam = color === "Assassin" ? g.team : null;
    g.actor = null;
    g.token++;
    log(g, "result", "Referee", winner + " wins.");
    return;
  }
  if (
    pass ||
    color !== g.team ||
    (Number(g.clue.count) > 0 && g.guesses === g.clue.count + 1)
  ) {
    g.team = other(g.team);
    newTurn(g);
  } else decision(g);
}
