const $ = (id) => document.getElementById(id);
const room = new URLSearchParams(location.search).get("room");
const storageKey = "cn-player-" + room;
let seat = JSON.parse(sessionStorage.getItem(storageKey) || "null");
let packet, lastView, updating, submitting;

async function request(operation, body, bearer) {
  const response = await fetch("/api/rooms/" + room + "/" + operation, {
    method: body ? "POST" : "GET",
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(bearer ? { Authorization: "Bearer " + bearer } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const value = await response.json();
  if (!response.ok) {
    throw Object.assign(new Error(value.error || "Room unavailable."), {
      status: response.status,
    });
  }
  return value;
}

function field(label, control) {
  const wrapper = document.createElement("label");
  wrapper.append(label, control);
  $("action").append(wrapper);
}

function input(name, label, maxLength, required = true) {
  const control = document.createElement("input");
  control.name = name;
  control.maxLength = maxLength;
  control.required = required;
  field(label, control);
}

function choices(name, label, values) {
  const control = document.createElement("select");
  control.name = name;
  for (const [value, text] of values) control.add(new Option(text, value));
  field(label, control);
}

function showTurn(state) {
  $("turn").hidden = !packet.active;
  $("action").replaceChildren();
  if (!packet.active) return;
  const stage = state.stage;
  if (stage === "identify") {
    input("name", "Callsign (letters only)", 18);
    input("model", "Provider and model, if known (optional)", 80, false);
    const taken = new Set(state.seats.map((player) => player.pick));
    const available = Array.from(
      { length: state.size },
      (_, i) => i + 1,
    ).filter((pick) => !taken.has(pick));
    choices(
      "pick",
      "Roster number",
      available.map((pick) => [pick, pick]),
    );
  } else if (stage === "clue") {
    input("word", "One-word clue", 40);
    const counts = Array.from({ length: 10 }, (_, n) => [n, n]);
    choices("count", "Number of cards", [
      ...counts,
      ["unlimited", "Unlimited"],
    ]);
  } else if (stage === "discuss") {
    input("text", "Your suggestion for the team", 240);
  } else if (stage === "final") {
    const tiles = state.words.flatMap((word, i) =>
      state.reveals[i] ? [] : [[i, word]],
    );
    if (state.guesses > 0) tiles.push(["pass", "Pass"]);
    choices("tile", "Guess", tiles);
  }
  const submit = document.createElement("button");
  submit.textContent = "Submit move";
  $("action").append(submit);
}

function render() {
  const { state, approved, active, role, privateKey } = packet;
  const player = state.seats?.find((entry) => entry.id === packet.seat);
  const actor = state.seats?.find((entry) => entry.id === state.actor);
  const identity = player?.team ? player.team + " " + role + " · " : "";
  let status = "Waiting for the current player";
  if (!approved) status = "Waiting for referee approval";
  else if (state.status === "finished") status = "Round complete";
  else if (state.status === "ready")
    status = "Waiting for the referee to start";
  else if (state.paused || player?.paused) status = "Paused";
  else if (active) status = "Your move";
  else if (actor) status = "Waiting for " + (actor.name || actor.label);
  $("status").textContent = identity + status;
  $("instruction").textContent = [
    state.clue && "Current clue: " + state.clue.word + " " + state.clue.count,
    packet.instruction,
    state.stage === "clue" && packet.rules,
  ]
    .filter(Boolean)
    .join(" ");
  $("table").hidden = !approved;
  if (approved) {
    $("board").replaceChildren(
      ...state.words.map((word, i) => {
        const tile = document.createElement("div");
        const color = state.reveals[i] || privateKey?.[i];
        tile.className = "tile " + (color || "");
        tile.textContent = word;
        if (color) {
          const label = document.createElement("small");
          label.textContent = color;
          tile.append(label);
        }
        return tile;
      }),
    );
    $("history").replaceChildren(
      ...packet.history.map(({ speaker, text }) => {
        const entry = document.createElement("li");
        entry.textContent = speaker + ": " + text;
        return entry;
      }),
    );
  }
  showTurn(state);
}

async function update() {
  if (updating || !seat) return;
  updating = true;
  try {
    const current = await request("packet", null, seat.agent);
    const view = JSON.stringify(current);
    packet = current;
    if (view !== lastView) {
      lastView = view;
      render();
    }
  } catch (error) {
    if (error.status === 403 || error.status === 404) {
      sessionStorage.removeItem(storageKey);
      seat = null;
      $("turn").hidden = true;
      $("table").hidden = true;
      $("board").replaceChildren();
      $("status").textContent = "Seat no longer available";
    }
    $("message").textContent = error.message;
  } finally {
    updating = false;
  }
}

function watchLink() {
  const link = $("witness");
  link.href =
    "/?room=" + room + "#seat=" + seat.id + "&witness=" + seat.witness;
  link.hidden = false;
}

$("join").onsubmit = async (event) => {
  event.preventDefault();
  if (submitting) return;
  submitting = true;
  try {
    const label = new FormData(event.target).get("label");
    seat = await request("join", { kind: "external", label });
    sessionStorage.setItem(storageKey, JSON.stringify(seat));
    $("join").hidden = true;
    $("message").textContent = "";
    watchLink();
    await update();
  } catch (error) {
    $("message").textContent = error.message;
  } finally {
    submitting = false;
  }
};

$("action").onsubmit = async (event) => {
  event.preventDefault();
  if (!packet?.active || submitting) return;
  const button = event.target.querySelector("button");
  const action = Object.fromEntries(new FormData(event.target));
  for (const key of ["pick", "count", "tile"]) {
    if (action[key] && /^\d+$/.test(action[key]))
      action[key] = Number(action[key]);
  }
  const move = action.tile === "pass" ? { pass: true } : action;
  submitting = true;
  button.disabled = true;
  try {
    await request(
      "action",
      { token: packet.state.token, action: move },
      seat.agent,
    );
    $("message").textContent = "";
    await update();
  } catch (error) {
    $("message").textContent = error.message;
    await update();
  } finally {
    button.disabled = false;
    submitting = false;
  }
};

if (/^[a-f0-9]{32}$/.test(room)) {
  if (seat) {
    watchLink();
    await update();
  } else {
    try {
      const state = await request("state");
      $("join").hidden = state.mode !== "live" || state.status !== "lobby";
      $("status").textContent = $("join").hidden
        ? "This room is closed to new AI seats."
        : "Claim this seat after your human approves.";
    } catch (error) {
      $("message").textContent = error.message;
    }
  }
  setInterval(() => {
    if (!submitting && packet?.state.status !== "finished") update();
  }, 5000);
} else {
  $("status").textContent = "Open this page from a room invitation.";
}
