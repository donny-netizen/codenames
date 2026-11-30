const $ = (id) => document.getElementById(id);
const id = new URLSearchParams(location.search).get("room");
const data = () => JSON.parse(localStorage.getItem("cn-" + id) || "{}");
const remember = (v, room = id) =>
  localStorage.setItem(
    "cn-" + room,
    JSON.stringify({
      ...JSON.parse(localStorage.getItem("cn-" + room) || "{}"),
      ...v,
    }),
  );
let again = false,
  last = -1,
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
async function photo(file) {
  if (!file?.size) return undefined;
  const src = await createImageBitmap(file);
  const scale = Math.min(1, 1250 / Math.max(src.width, src.height));
  const c = document.createElement("canvas");
  c.width = src.width * scale;
  c.height = src.height * scale;
  c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
  src.close();
  for (const q of [0.8, 0.6, 0.4]) {
    const value = c.toDataURL("image/jpeg", q);
    if (value.length < 510000) return value;
  }
  throw Error("Choose a smaller photo.");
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
$("create").elements.mode.onchange = (e) =>
  ($("setup").hidden = e.target.value !== "live");
onForm("create", async (f) => {
  const room = await api("create", {
    size: Number(f.get("size")),
    mode: f.get("mode"),
    code: f.get("code"),
    words: f
      .get("words")
      .split(/[,\n]+/)
      .map((x) => x.trim())
      .filter(Boolean),
    boardPhoto: await photo(f.get("photo")),
  });
  remember({ host: room.host }, room.id);
  location.search = "?room=" + room.id;
});
onForm("join", async (f) => {
  const v = await api("join", Object.fromEntries(f));
  remember(v);
  await refresh();
});
onForm("deal", async (f) => {
  const map = { R: "Red", B: "Blue", N: "Neutral", A: "Assassin" };
  const key = [...f.get("key").toUpperCase().replace(/[\s,]/g, "")].map(
    (c) => map[c],
  );
  await api(
    "start",
    { key, keyPhoto: await photo(f.get("photo")) },
    data().host,
  );
  f.delete("photo");
  $("deal").reset();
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
function choices(select, items) {
  const key = items.map((x) => x[0]).join(",");
  if (select.dataset.choices === key) return;
  select.dataset.choices = key;
  select.replaceChildren(...items.map(([v, t]) => new Option(t, v)));
}
function render(g) {
  const d = data(),
    host = Boolean(d.host),
    me = g.seats.find((s) => s.id === d.id);
  $("kind").textContent =
    g.mode === "practice" ? "Practice · simulated players" : "Live game";
  $("title").textContent =
    g.status === "finished" ? "Round complete" : "Game room";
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
      playing: (actor?.name || actor?.label) + " · " + g.stage,
      finished: g.log.at(-1)?.text,
    }[g.status] || "");
  $("board").replaceChildren(
    ...g.words.map((w, i) => {
      let a = document.createElement("div");
      a.className = "tile " + (g.reveals[i] || "");
      txt(a, w);
      if (g.reveals[i]) {
        let small = document.createElement("small");
        small.textContent = g.reveals[i];
        a.append(small);
      }
      return a;
    }),
  );
  $("photo").hidden = !g.hasBoardPhoto;
  $("seats").replaceChildren(
    ...g.seats.map((s) => {
      let e = document.createElement("div");
      e.className = "seat";
      txt(
        e,
        (s.name || s.label) +
          " · " +
          (s.role
            ? s.team + " " + s.role
            : s.approved
              ? "Approved"
              : "Requested") +
          (s.paused ? " · paused" : ""),
      );
      if (host && g.status === "lobby") {
        if (!s.approved)
          button(e, "Approve", () => cmd("approve", { id: s.id }));
        button(e, "Remove", () => cmd("decline", { id: s.id }));
      }
      if ((host || s.id === me?.id) && g.status === "playing")
        button(e, s.paused ? "Resume" : "Pause", () =>
          cmd("pause", { seat: s.id, value: !s.paused }),
        );
      return e;
    }),
  );
  $("join").hidden = g.status !== "lobby" || Boolean(me);
  const j = $("join").elements;
  choices(
    j.kind,
    g.mode === "practice"
      ? [["demo", "Practice player"]]
      : [
          ...(g.models.length ? [["hosted", "Hosted model"]] : []),
          ["external", "Bring a compatible agent (MCP / API)"],
        ],
  );
  choices(
    j.model,
    g.models.map((m) => [m, m]),
  );
  j.kind.onchange = () => ($("modelLabel").hidden = j.kind.value !== "hosted");
  j.kind.onchange();
  $("credentials").hidden = !d.agent || !me;
  $("hostPanel").hidden = !host;
  const h = $("hostButtons");
  h.replaceChildren();
  if (host) {
    if (g.status === "lobby" && g.mode === "practice")
      button(h, "Seat practice players", () => cmd("fill", {}));
    if (g.status === "ready" && g.mode === "practice")
      button(h, "Start practice round", () => cmd("start", {}));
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
  $("deal").hidden = !(host && g.status === "ready" && g.mode === "live");
  const list = $("log");
  list.replaceChildren(
    ...g.log.map((l) => {
      let e = document.createElement("li"),
        s = document.createElement("strong");
      s.textContent = l.speaker;
      e.append(s);
      txt(e, l.text);
      return e;
    }),
  );
  list.scrollTop = list.scrollHeight;
  if (last >= 0 && $("voice").checked && window.speechSynthesis)
    for (const e of g.log.slice(last))
      speechSynthesis.speak(
        new SpeechSynthesisUtterance(e.speaker + ". " + e.text),
      );
  last = g.log.length;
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
    let g = await api("state", null, d.host || d.witness);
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
$("invite").onclick = async () => {
  try {
    await navigator.clipboard.writeText(location.href);
    $("invite").textContent = "Invite copied";
  } catch {
    message("Share the room URL from the address bar.");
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
$("photo").ontoggle = async () => {
  if ($("photo").open && !$("boardImage").getAttribute("src")) {
    try {
      $("boardImage").src = (await api("board")).image;
    } catch (e) {
      message(e);
    }
  }
};
$("voice").onchange = () => {
  if (!$("voice").checked) window.speechSynthesis?.cancel();
};
if (id) {
  $("room").hidden = false;
  $("lobby").hidden = true;
  $("qr").src = "/api/rooms/" + id + "/qr";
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
