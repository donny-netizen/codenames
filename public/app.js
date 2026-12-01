const $ = (id) => document.getElementById(id);
const id = new URLSearchParams(location.search).get("room");
const hash = new URLSearchParams(location.hash.slice(1));
const witnessLink = { id: hash.get("seat"), witness: hash.get("witness") };
if (id && hash.has("witness"))
  history.replaceState(null, "", location.pathname + location.search);
const data = () => JSON.parse(localStorage.getItem("cn-" + id) || "{}");
const remember = (v, room = id) =>
  localStorage.setItem(
    "cn-" + room,
    JSON.stringify({
      ...JSON.parse(localStorage.getItem("cn-" + room) || "{}"),
      ...v,
    }),
  );
let previewKey = null;
let again = false,
  state,
  prev = "",
  running = false;
function message(e) {
  $("message").textContent = e?.message || String(e || "");
}
async function api(op, body, credential) {
  const res = await fetch(
    op === "create" ? "/api/rooms" : "/api/rooms/" + id + "/" + op,
    {
      method: body ? "POST" : "GET",
      headers: {
        "Content-Type": "application/json",
        ...(credential ? { Authorization: "Bearer " + credential } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    },
  );
  const v = await res.json();
  if (!res.ok) throw Error(v.error || "Room unavailable.");
  return v;
}
function onForm(id, fn) {
  $(id).onsubmit = async (e) => {
    e.preventDefault();
    let btn = e.target.querySelector("button");
    btn.disabled = true;
    message("");
    try {
      await fn(new FormData(e.target));
    } catch (err) {
      message(err);
    } finally {
      btn.disabled = false;
    }
  };
}
onForm("create", async (f) => {
  const room = await api("create", {
    size: Number(f.get("size")),
    mode: f.get("mode"),
    code: f.get("code"),
  });
  remember({ host: room.host }, room.id);
  location.search = "?room=" + room.id;
});
$("exportGames").onclick = async (event) => {
  const code = $("create").elements.code.value;
  if (!code) {
    message("Enter the referee code to export saved games.");
    $("create").elements.code.focus();
    return;
  }
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const lines = [];
    let after = 0;
    do {
      const response = await fetch("/api/game-export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, after }),
      });
      const page = await response.json();
      if (!response.ok) throw Error(page.error || "Could not export games.");
      for (const record of page.records) lines.push(JSON.stringify(record) + "\n");
      after = page.next;
    } while (after !== null);
    if (!lines.length) {
      message("There are no saved games yet.");
      return;
    }
    const url = URL.createObjectURL(new Blob(lines, { type: "application/x-ndjson" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "codenames-games.ndjson";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    message("Exported " + lines.length + " finished games.");
  } catch (error) {
    message(error);
  } finally {
    button.disabled = false;
  }
};
onForm("join", async (f) => {
  const v = await api("join", Object.fromEntries(f));
  remember(v);
  await refresh();
});
function button(parent, label, run) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "light";
  b.textContent = label;
  b.onclick = async () => {
    b.disabled = true;
    try {
      message("");
      await run();
      await refresh();
    } catch (e) {
      message(e);
    } finally {
      b.disabled = false;
    }
  };
  parent.append(b);
}
const txt = (el, t) => el.append(document.createTextNode(t));
const cmd = (op, b) => api(op, b, data().host || data().witness);
function seatName(seat) {
  return seat.name ? seat.name + " (" + seat.label + ")" : seat.label;
}
function render(g) {
  const d = data(),
    host = g.host,
    me = g.seats.find((s) => s.id === (host ? d.id : g.me));
  $("roomSetup").hidden = Boolean(g.score?.length);
  $("kind").textContent =
    g.mode === "practice" ? "Practice · simulated players" : "Live game";
  $("title").hidden = g.status !== "finished";
  const actor = g.seats.find((x) => x.id === g.actor);
  $("status").textContent =
    (g.errorDetail ? g.errorDetail + " " : "") +
    (g.paused ? "Room paused. " : actor?.paused ? "Active seat paused. " : "") +
    ({
      lobby:
        g.seats.filter((s) => s.approved).length +
        " of " +
        g.size +
        " seats approved.",
      ready: "Roles assigned. Referee can deal the key.",
      playing: actor ? "Waiting for " + seatName(actor) + " · " + ({identify:"introduction",clue:"clue",discuss:"discussion",final:"guess or pass"}[g.stage] || g.stage) : "Waiting",
      finished: g.log.at(-1)?.text,
    }[g.status] || "");
  $("seats").replaceChildren(
    ...g.seats.map((s) => {
      let e = document.createElement("div");
      e.className = "seat";
      txt(
        e,
        seatName(s) +
          " · " +
          (s.role
            ? s.team + " " + s.role
            : s.approved
              ? "Approved"
              : "Requested") +
          (s.model ? " · " + s.model : "") + (s.paused ? " · paused" : ""),
      );
      if (host && g.status === "lobby") {
        if (!s.approved)
          button(e, "Approve", () => cmd("approve", { id: s.id }));
        button(e, "Remove", () => cmd("decline", { id: s.id }));
      }
      if (host && g.mode === "live" && (g.stage === "identify" || g.status === "ready"))
        button(e, "Eject", async () => {
          if (confirm("Eject " + seatName(s) + " and reopen their seat?"))
            await cmd("eject", { id: s.id });
        });
      if (host && g.mode === "live" && g.status === "playing" && g.stage !== "identify" && s.kind === "external")
        button(e, "Replace seat", async () => {
          if (!confirm("Revoke " + seatName(s) + "’s access and issue a private replacement?")) return;
          const replacement = await cmd("replace", { id: s.id });
          const instruction = "Resume this existing Codenames seat with wait_for_turn and submit_move. Room: " +
            id + ". Private seat credential: " + replacement.agent + ". Witness: " +
            location.origin + "/?room=" + id + "#seat=" + replacement.id + "&witness=" + replacement.witness;
          try {
            await navigator.clipboard.writeText(instruction);
            message("Private replacement instructions copied. Paste them into the replacement agent’s chat only.");
          } catch {
            message(instruction);
          }
        });
      if ((host || s.id === me?.id) && g.status === "playing")
        button(e, s.paused ? "Resume" : "Pause", () =>
          cmd("pause", { seat: s.id, value: !s.paused }),
        );
      return e;
    }),
  );
  $("join").hidden = g.status !== "lobby" || Boolean(me);
  $("invite").hidden = g.mode !== "live";
  $("inviteQr").hidden = g.mode !== "live";
  const j = $("join").elements;
  j.kind.value = g.mode === "practice" ? "demo" : "external";
  $("credentials").hidden = !d.agent || !me;
  $("hostPanel").hidden = !host;
  const h = $("hostButtons");
  h.replaceChildren();
  if (host) {
    if (["clue", "discuss", "final"].includes(g.stage) || g.status === "finished")
      button(h, previewKey ? "Hide decoded board" : "Preview decoded board", async () => {
        previewKey = previewKey ? null : (await api("key", null, d.host)).colors;
        render(state || g);
      });
    if (g.status === "lobby" && g.mode === "practice")
      button(h, "Seat practice players", () => cmd("fill", {}));
    if (g.status === "lobby" && g.mode === "live")
      button(h, "Fill empty seats with bots", () => cmd("fill", {}));
    if (g.status === "finished")
      button(h, "Download game log", async () => {
        const record = await api("record", null, d.host);
        const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: "application/json" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = "codenames-" + id + ".json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
    if (g.status === "ready")
      button(
        h,
        g.mode === "practice" ? "Start practice round" : "Start round",
        () => cmd("start", {}),
      );
    if (g.status === "playing")
      button(h, g.paused ? "Resume room" : "Pause room", () =>
        cmd("pause", { value: !g.paused }),
      );
    button(h, "Close room", async () => {
      if (confirm("Close this room and erase its game data?")) {
        await cmd("end", {});
        localStorage.removeItem("cn-" + id);
        location.href = "/";
      }
    });
  }
  renderScore(g.score, g.assassinatedTeam);
  updatePlayback(g);
}
function renderScore(scores = [], assassinatedTeam) {
  const score = $("score");
  score.hidden = scores.length === 0;
  const title = document.createElement("h3");
  title.textContent = "Live score";
  score.replaceChildren(title, ...scores.map(({ team, found, total }) => {
    const row = document.createElement("div");
    row.className = "score-row";
    const label = document.createElement("span");
    label.textContent = team + " " + found + "/" + total;
    const blocks = document.createElement("span");
    blocks.className = "score-blocks " + team.toLowerCase();
    blocks.setAttribute("aria-hidden", "true");
    for (let i = 0; i < total; i++) {
      const block = document.createElement("span");
      if (i < found) block.className = "filled";
      blocks.append(block);
    }
    row.append(label, blocks);
    if (team === assassinatedTeam) {
      const outcome = document.createElement("span");
      outcome.textContent = "[Assassinated]";
      row.append(outcome);
    }
    return row;
  }));
}
function renderPlayback(g) {
  const entries = g.log.slice(0, shownEntries);
  const reveals = { ...g.reveals };
  for (const entry of g.log.slice(shownEntries)) {
    if (entry.kind === "reveal") delete reveals[g.words.indexOf(entry.text.split(" · ")[0])];
  }
  const pending = g.log.slice(shownEntries).filter((entry) => commentary(entry)).length;
  const status = $("playbackStatus");
  status.hidden = !g.paused && !pending;
  const backlog = pending ? "Narration is " + pending + (pending === 1 ? " line" : " lines") + " behind live." : "";
  status.textContent = g.paused ? ["Room paused.", backlog].filter(Boolean).join(" ") : backlog;
  $("catchUp").hidden = shownEntries >= g.log.length || g.host;
  if (g.narrationHold && g.host && !g.paused) {
    status.hidden = false;
    status.textContent = "Players are waiting for referee narration.";
  }
  $("board").replaceChildren(
    ...g.words.map((w, i) => {
      let a = document.createElement("div");
      const revealed = reveals[i];
      const preview = g.host && previewKey?.[i];
      a.className = "tile " + (revealed || preview || "") +
        (!revealed && preview ? " preview-tile" : "");
      txt(a, w);
      if (revealed || preview) {
        let small = document.createElement("small");
        small.textContent = revealed || preview;
        a.append(small);
      }
      return a;
    }),
  );
  const list = $("log");
  list.replaceChildren(
    ...entries.toReversed().map((l) => {
      let e = document.createElement("li"),
        s = document.createElement("strong");
      s.textContent = l.speaker;
      e.append(s);
      txt(e, l.text);
      return e;
    }),
  );
  list.scrollTop = 0;
  if (g.status === "finished" && shownEntries < g.log.length) {
    $("title").hidden = true;
    $("status").textContent = "Playing back the round";
  } else if (g.status === "finished") {
    $("title").hidden = false;
    $("title").textContent = g.winner ? "Round complete · " + g.winner + " wins" : "Round complete";
    $("status").textContent = "";
  }
}

function updatePlayback(g) {
  const wasPaused = playbackState?.paused;
  playbackState = g;
  if (g.paused && !wasPaused && currentSpeech) speech?.pause();
  if (!g.paused && wasPaused && speech?.paused) speech.resume();
  if (shownEntries < 0 || !speech || !$("voice").checked || !$("voiceStatus").hidden) {
    shownEntries = g.log.length;
  }
  renderPlayback(g);
  if (!speech || !$("voice").checked || !$("voiceStatus").hidden) acknowledgeNarration(g);
  speakNext();
}
async function refresh() {
  if (!id) return;
  if (running) {
    again = true;
    return;
  }
  running = true;
  try {
    const d = data();
    const g = await api("state", null, d.host || d.witness);
    let k = JSON.stringify(g) + JSON.stringify(d);
    if (k !== prev) {
      render(g);
      prev = k;
    }
    state = g;
    $("online").textContent = "Connected";
  } catch (e) {
    $("online").textContent = "Offline";
    message(e);
  } finally {
    running = false;
    if (again) {
      again = false;
      refresh();
    }
  }
}
$("copyMcp").onclick = async () => {
  const url = location.origin + "/mcp/live";
  try {
    await navigator.clipboard.writeText(url);
    $("copyMcp").textContent = "MCP server URL copied";
  } catch {
    message(url);
  }
};
$("invite").onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.origin + "/invite/" + id);
    $("invite").textContent = "Invite copied";
  } catch {
    message("Share this invite: " + location.origin + "/invite/" + id);
  }
};
$("connection").onclick = async () => {
  try {
    await navigator.clipboard.writeText(
      "Server URL: " +
        location.origin +
        "/mcp/" +
        id +
        "\nBearer token: " +
        data().agent,
    );
    $("connection").textContent = "Private connection copied";
  } catch {
    message(
      "Clipboard unavailable. Allow clipboard access to copy the private connection.",
    );
  }
};
let playbackState;
let shownEntries = -1;
let currentSpeech;
let acknowledging;
const speech = window.speechSynthesis;
const picker = $("voicePicker");
function recommendedVoices(voices) {
  const preferred = [
    /siri.*(?:voice\s*)?4\b/i, /siri/i, /premium|natural|neural/i,
    /enhanced/i, /google.*(?:english|en-us)/i,
    /\b(?:aaron|ava|allison|samantha|karen|daniel|serena|aria|jenny|guy|zira|david)\b/i,
  ];
  const rank = (voice) => {
    const index = preferred.findIndex((pattern) => pattern.test(voice.name));
    return index === -1 ? preferred.length + Number(!voice.default) : index;
  };
  const ranked = voices
    .filter((voice) => /^en(?:[-_]|$)/i.test(voice.lang))
    .sort((a, b) => rank(a) - rank(b))
    .filter((voice, index, sorted) =>
      sorted.findIndex((other) => other.name === voice.name && other.lang === voice.lang) === index,
    );
  const upgraded = ranked.filter((voice) =>
    !/google/i.test(voice.name) && /enhanced|premium/i.test(voice.name + " " + voice.voiceURI),
  );
  const google = ranked.filter((voice) => /google/i.test(voice.name)).slice(0, 3);
  const shortlist = new Set([...upgraded, ...google]);
  for (const voice of ranked) {
    if (shortlist.size >= 6) break;
    if (!/google/i.test(voice.name) || !google.length) shortlist.add(voice);
  }
  return ranked.filter((voice) => shortlist.has(voice));
}
function updateVoices() {
  const selected = localStorage.getItem("cn-voice-choice") || "";
  const voices = recommendedVoices(speech.getVoices());
  const label = voices.length ? "Recommended (" + voices[0].name + ")" : "Recommended";
  picker.replaceChildren(new Option(label, ""), new Option("Browser default", "browser-default"));
  for (const voice of voices)
    picker.add(new Option(voice.name + " (" + voice.lang + ")", voice.voiceURI));
  picker.value = Array.from(picker.options).some((o) => o.value === selected) ? selected : "";
}
if (speech) {
  updateVoices();
  speech.addEventListener("voiceschanged", updateVoices);
}
picker.onchange = () => {
  localStorage.setItem("cn-voice-choice", picker.value);
  if (!speech) return;
  currentSpeech = null;
  speech.cancel();
  speak("Play Code Names");
};
$("voice").checked = localStorage.getItem("cn-narration") !== "off";
function commentary(entry) {
  if (entry.kind === "reveal") {
    const [word, color] = entry.text.split(" · ");
    if (color === "Assassin") return word + " - assassin!";
    if (color === "Neutral") return word + " - neutral card. Miss.";
    return word + " - " + color.toLowerCase() + " card!";
  }
  if (entry.kind === "pass") return "Pass.";
  if (["turn", "clue", "reaction", "discussion", "banter", "result"].includes(entry.kind)) return entry.text;
  return "";
}

function speakNext() {
  if (!speech || currentSpeech || !$("voice").checked || !playbackState || playbackState.paused) return;
  if (!$("voiceStatus").hidden) return;
  const g = playbackState;
  while (shownEntries < g.log.length) {
    const text = commentary(g.log[shownEntries++]);
    if (text) {
      renderPlayback(g);
      speak(text);
      return;
    }
  }
  renderPlayback(g);
  acknowledgeNarration(g);
}

function acknowledgeNarration(g) {
  if (!g?.host || !g.narrationHold || shownEntries < g.narrationTarget ||
      acknowledging === g.narrationTarget) return;
  acknowledging = g.narrationTarget;
  cmd("narrated", { target: g.narrationTarget }).then(refresh).catch((error) => {
    acknowledging = null;
    message(error);
  });
}

function catchUp() {
  if (!playbackState) return;
  currentSpeech = null;
  speech?.cancel();
  shownEntries = playbackState.log.length;
  renderPlayback(playbackState);
}
$("catchUp").onclick = catchUp;

function speak(text) {
  const utterance = new SpeechSynthesisUtterance(text);
  const voices = speech.getVoices();
  const voice = picker.value
    ? voices.find((v) => v.voiceURI === picker.value)
    : recommendedVoices(voices)[0];
  if (voice) utterance.voice = voice;
  currentSpeech = utterance;
  utterance.onend = () => {
    if (currentSpeech !== utterance) return;
    currentSpeech = null;
    speakNext();
  };
  utterance.onerror = (event) => {
    if (currentSpeech !== utterance) return;
    currentSpeech = null;
    if (event.error === "not-allowed") {
      $("voiceStatus").hidden = false;
      $("voiceStatus").textContent = "Click anywhere on the room page to enable narration.";
      shownEntries = playbackState?.log.length ?? shownEntries;
      if (playbackState) renderPlayback(playbackState);
      acknowledgeNarration(playbackState);
    } else speakNext();
  };
  speech.speak(utterance);
}
document.addEventListener("click", () => {
  if ($("voice").checked && !$("voiceStatus").hidden) {
    $("voiceStatus").hidden = true;
    speakNext();
  }
});
$("voice").onchange = () => {
  localStorage.setItem("cn-narration", $("voice").checked ? "on" : "off");
  if (!$("voice").checked) {
    catchUp();
    acknowledgeNarration(playbackState);
    $("voiceStatus").hidden = true;
  }
};
if (id) {
  $("room").hidden = false;
  $("lobby").hidden = true;
  $("qr").src = "/api/rooms/" + id + "/qr";
  if (/^[a-f0-9]{64}$/.test(witnessLink.witness) && witnessLink.id) {
    try {
      const view = await api("state", null, witnessLink.witness);
      if (view.me === witnessLink.id)
        remember(
          witnessLink.id === data().id
            ? witnessLink
            : { ...witnessLink, agent: null },
        );
      else message("This witness link is no longer valid.");
    } catch (e) {
      message(e);
    }
  }
  let retry = 1000;
  function connect() {
    const u = new URL("/api/rooms/" + id + "/events", location.href);
    u.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(u);
    ws.onopen = () => {
      retry = 1000;
      refresh();
    };
    ws.onmessage = refresh;
    ws.onclose = (e) => {
      if (e.code === 1000) {
        refresh();
        return;
      }
      if (!state || Date.now() < state.expires) {
        $("online").textContent = "Reconnecting";
        setTimeout(connect, retry);
        retry = Math.min(retry * 2, 30000);
      }
    };
  }
  await refresh();
  if (state) connect();
}
