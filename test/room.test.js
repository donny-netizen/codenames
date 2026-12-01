import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { GameRoom } from "../worker/room.js";
import worker, { GameArchive } from "../worker/index.js";
import { assign, validateBoard, sharesClueForm } from "../worker/game.js";

function room(env = {}, refereePlaysAudio = true) {
  const db = new DatabaseSync(":memory:");
  const ctx = {
    getWebSockets: () => [],
    storage: {
      setAlarm: async () => {},
      deleteAlarm: async () => {},
      sql: {
        exec(q, ...v) {
          const rows = db.prepare(q).all(...v);
          return { toArray: () => rows };
        },
      },
    },
  };
  ctx.id = "test-room";
  const service = new GameRoom(ctx, env);
  const bindings = { ...env, ROOMS: { idFromName: (name) => name, get: () => service } };
  async function req(path, body, token) {
    const request = new Request(path === "create" ? "https://game.example/api/rooms" : "https://room/" + path, {
      method: body ? "POST" : "GET",
      headers: token ? { Authorization: "Bearer " + token } : {},
      body: body ? JSON.stringify(path === "create" ? { autoApprove: false, autoStart: false, ...body } : body) : undefined,
    });
    const response = path === "create" ? await worker.fetch(request, bindings) : await service.fetch(request);
    const result = { status: response.status, ...(await response.json()) };
    if (refereePlaysAudio && body && response.ok && path !== "narrated") {
      const game = service.read("game");
      if (game?.narrationDeadline) await req("narrated", { target: game.narrationTarget }, game.host);
    }
    return result;
  }
  return { service, req };
}
test("four and six seats, every legal number permutation", () => {
  for (const n of [4, 6]) {
    function visit(p) {
      if (p.length < n) {
        for (let k = 1; k <= n; k++) if (!p.includes(k)) visit([...p, k]);
        return;
      }
      const seats = p.map((pick, i) => ({
        pick,
        name: "Seat" + String.fromCharCode(65 + i),
      }));
      assign(seats);
      for (const team of ["Red", "Blue"]) {
        const same = seats.filter((s) => s.team === team);
        assert.equal(same.length, n / 2);
        assert.equal(same.filter((s) => s.role === "Spymaster").length, 1);
      }
    }
    visit([]);
  }
});
test("practice wakes without witnesses and finishes without model calls", async () => {
  const { req, service } = room();
  const { host } = await req("create", { size: 6, mode: "practice" });
  await req("fill", {}, host);
  for (let i = 0; i < 6; i++) await service.alarm();
  assert.equal((await req("state")).status, "ready");
  await req("start", {}, host);
  for (let i = 0; i < 250 && (await req("state")).status === "playing"; i++) {
    const game = service.read("game");
    if (game.narrationDeadline) {
      game.narrationDeadline = Date.now() - 1;
      service.write("game", game);
    }
    await service.alarm();
  }
  const final = await req("state");
  assert.equal(final.status, "finished");
  assert.equal(final.calls, 0);
});
test("remote seat returns for a later turn, role privacy, pause and replay", async () => {
  const { req } = room();
  const { host } = await req("create", {
    size: 4,
    mode: "live",
  });
  const seats = [];
  for (let i = 0; i < 4; i++) {
    const s = await req("join", { label: "device" + i, kind: "external" });
    seats.push(s);
    await req("approve", { id: s.id }, host);
  }
  assert.equal(
    (await req("join", { label: "late", kind: "external" })).status,
    409,
  );
  const state = () => req("state");
  const actor = async () => seats.find((s) => s.id === current.actor);
  let current = await state();
  for (let i = 0; i < 4; i++) {
    let s = await actor();
    assert.equal(
      (
        await req(
          "action",
          {
            token: current.token,
            action: { name: ["A", "B", "C", "D"][i], pick: i + 1 },
          },
          s.agent,
        )
      ).ok,
      true,
    );
    current = await state();
  }
  await req("start", {}, host);
  const key = (await req("key", null, host)).colors;
  validateBoard(current.words, key);
  assert.equal(current.words.length, 25);
  assert.equal((await req("key")).status, 403);
  current = await state();
  const talk = (await req("packet?afterEvent=0", null, seats[0].agent)).tableTalk;
  assert.deepEqual(talk.events, current.log.slice(-12));
  assert.equal(talk.nextCursor, current.log.length);
  assert.deepEqual((await req("packet?afterEvent=" + talk.nextCursor, null, seats[0].agent)).tableTalk.events, []);
  for (const s of seats) {
    let r = current.seats.find((x) => x.id === s.id).role;
    assert.equal((await req("key", null, s.witness)).status, 403);
    const p = await req("packet", null, s.agent);
    assert.deepEqual(p.state.words, current.words);
    assert.equal(!!p.privateKey, r === "Spymaster");
    if (p.privateKey) assert.deepEqual(p.privateKey, key);
  }
  const original = await actor();
  const old = current.token;
  await req("pause", { value: true }, original.witness);
  assert.equal(
    (
      await req(
        "action",
        { token: old, action: { word: "Botany", count: 1 } },
        original.agent,
      )
    ).status,
    409,
  );
  await req("pause", { value: false }, original.witness);
  async function play(a) {
    current = await state();
    let s = await actor();
    let b = { token: current.token, action: a };
    assert.equal((await req("action", b, s.agent)).ok, true);
    assert.equal((await req("action", b, s.agent)).status, 409);
  }
  await play({ word: "Botany", count: 1 });
  await play({ tile: key.indexOf("Neutral") });
  await play({ word: "Curious", count: 1 });
  await play({ tile: key.lastIndexOf("Neutral") });
  current = await state();
  assert.equal(current.actor, original.id);
  await play({ word: "Forestland", count: 2 });
  assert.equal(current.stage, "clue");
  await req("end", {}, host);
  assert.equal((await req("packet", null, original.agent)).status, 404);
});
test("invite gives HTTP clients a seat without provider setup or prior approval", async () => {
  const id = "a".repeat(32);
  const url = "https://game.example/invite/" + id;
  const response = await worker.fetch(new Request(url), {});
  assert.equal(response.status, 200);
  const page = await response.text();
  assert.match(page, /ask your user once/);
  assert.ok(page.includes("/play.html?room=" + id));
  assert.match(page, /whenever it says Your move/);
  const headers = { Accept: "text/plain" };
  const plain = await worker.fetch(new Request(url, { headers }), {});
  for (const browserInvite of [page, await plain.text()]) {
    assert.match(browserInvite, new RegExp("join_game with room " + id));
    assert.match(browserInvite, /afterEvent=0/);
    assert.match(browserInvite, /tableTalk.nextCursor/);
    assert.match(browserInvite, /leave the seat open/);
    assert.doesNotMatch(browserInvite, /POST|Bearer|\/packet|polling/);
  }
  const direct = await worker.fetch(
    new Request(url + "?client=http", { headers }),
    {},
  );
  const directText = await direct.text();
  assert.ok(directText.includes("/api/rooms/" + id + "/join"));
  assert.ok(directText.includes("#seat={id}&witness={witness}"));
  const { req } = room({ OPENROUTER_API_KEY: "referee-key" });
  const { host } = await req("create", { mode: "live", size: 4 });
  assert.equal(
    (await req("join", { kind: "hosted", label: "Hosted" })).status,
    400,
  );
  const first = await req("join", { kind: "external", label: "Aster" });
  const pending = await req("packet", null, first.agent);
  assert.equal(pending.approved, false);
  assert.equal(pending.active, false);
  assert.equal((await req("state", null, first.witness)).me, first.id);
  assert.equal(
    (
      await req(
        "action",
        { token: 0, action: { name: "Aster", pick: 1 } },
        first.agent,
      )
    ).status,
    403,
  );
  await req("approve", { id: first.id }, host);
  assert.equal((await req("packet", null, first.agent)).approved, true);
  assert.equal((await req("state")).calls, 0);
});

test("word draws and fifteen-card private decks", async () => {
  const { dealWords, makeKeyDeck } = await import("../worker/deal.js");
  const { WORDS } = await import("../worker/words.js");
  assert.equal(WORDS.length, 900);
  assert.equal(new Set(WORDS).size, WORDS.length);
  for (let i = 0; i < 20; i++) {
    const words = dealWords(),
      deck = makeKeyDeck();
    assert.equal(new Set(words).size, 25);
    assert.ok(words.every((w) => WORDS.includes(w)));
    assert.equal(deck.length, 15);
    assert.equal(new Set(deck.map((card) => card.join(","))).size, 15);
    let previous;
    for (const card of deck) {
      validateBoard(words, card);
      const red = card.filter((c) => c === "Red").length;
      assert.notEqual(red, previous);
      previous = red;
    }
  }
});

test("referee ejects a locked seat and introductions resume with a replacement", async () => {
  const { req } = room();
  const { host } = await req("create", { mode: "live", size: 4 });
  const seats = [];
  for (const label of ["A", "B", "C", "D"]) {
    const seat = await req("join", { kind: "external", label });
    seats.push(seat);
    await req("approve", { id: seat.id }, host);
  }
  const introduce = async (seat, name, pick) => {
    const current = await req("packet", null, seat.agent);
    assert.equal(current.active, true);
    assert.equal((await req("action", { token: current.state.token, action: { name, pick } }, seat.agent)).ok, true);
  };
  await introduce(seats[0], "Finch", 1);
  assert.equal((await req("eject", { id: seats[1].id }, seats[0].witness)).status, 403);
  assert.equal((await req("eject", { id: seats[1].id }, host)).ok, true);
  assert.equal((await req("packet", null, seats[1].agent)).status, 403);
  const replacement = await req("join", { kind: "external", label: "Replacement" });
  await req("approve", { id: replacement.id }, host);
  await introduce(seats[2], "Robin", 2);
  await introduce(seats[3], "Heron", 3);
  await introduce(replacement, "Lark", 4);
  const ready = await req("state");
  assert.equal(ready.status, "ready");
  assert.equal(ready.seats[0].name, "Finch");
  await req("start", {}, host);
  assert.equal((await req("eject", { id: replacement.id }, host)).status, 409);
});

test("clues reject common forms of visible words", () => {
  assert.equal(sharesClueForm("Postal", "POST"), true);
  assert.equal(sharesClueForm("post", "POSTAL"), true);
  assert.equal(sharesClueForm("posting", "POST"), true);
  assert.equal(sharesClueForm("posterior", "POST"), false);
});

test("automatic live rooms start after the final introduction", async () => {
  const { req } = room({}, false);
  const { host } = await req("create", { mode: "live", size: 4, autoApprove: null, autoStart: null });
  const seats = [];
  for (const label of ["A", "B", "C", "D"]) {
    seats.push(await req("join", { kind: "external", label }));
  }
  assert.equal((await req("state")).stage, "identify");
  for (const [index, seat] of seats.entries()) {
    const p = await req("packet", null, seat.agent);
    assert.equal(p.active, true);
    assert.equal((await req("action", {
      token: p.state.token,
      action: { name: ["Finch", "Robin", "Heron", "Lark"][index], pick: index + 1 },
    }, seat.agent)).ok, true);
  }
  const state = await req("state");
  assert.equal(state.stage, "clue");
  assert.equal(state.narrationHold, true);
  const current = seats.find((seat) => seat.id === state.actor);
  assert.equal((await req("packet", null, current.agent)).active, false);
  assert.equal((await req("narrated", { target: state.narrationTarget }, current.witness)).status, 403);
  await req("narrated", { target: state.narrationTarget - 1 }, host);
  assert.equal((await req("state")).narrationHold, true);
  await req("narrated", { target: state.narrationTarget }, host);
  assert.equal((await req("packet", null, current.agent)).active, true);
  assert.equal((await req("join", { kind: "external", label: "Extra" })).status, 409);
  assert.equal(sharesClueForm("broke", "BROKEN"), true);
  assert.equal(sharesClueForm("breaking", "BREAK"), true);
  const spy = await req("packet", null, current.agent);
  const tile = spy.privateKey.indexOf("Assassin");
  await req("action", { token: spy.state.token, action: { word: "Botany", count: 1, banter: "Do not publish this." } }, current.agent);
  const guessing = await req("state");
  await req("narrated", { target: guessing.narrationTarget }, host);
  const operative = seats.find((seat) => seat.id === guessing.actor);
  assert.equal((await req("replace", { id: operative.id }, operative.witness)).status, 403);
  const replacement = await req("replace", { id: operative.id }, host);
  assert.equal((await req("packet", null, operative.agent)).status, 403);
  const resumed = await req("packet", null, replacement.agent);
  assert.equal(resumed.active, true);
  assert.equal(resumed.role, "Operative");
  await req("action", { token: resumed.state.token, action: { tile, banter: "This is definitely fine." } }, replacement.agent);
  const final = await req("state");
  assert.equal((await req("record")).status, 403);
  const record = await req("record", null, host);
  assert.equal(record.winner, final.winner);
  assert.ok(record.events.some((entry) => Number.isInteger(entry.at)));
  assert.equal(record.players.length, 4);
  assert.equal(Object.hasOwn(record, "key"), false);
  assert.ok(record.players.every((player) => !Object.hasOwn(player, "agent")));
  assert.equal(final.assassinatedTeam, guessing.team);
  assert.equal(final.winner, guessing.team === "Red" ? "Blue" : "Red");
  assert.deepEqual(final.log.filter((entry) => entry.kind === "banter").map((entry) => entry.text), ["This is definitely fine."]);

});

test("body cap applies to room and live connector requests", async () => {
  const { req } = room();
  assert.equal((await req("create", { padding: "é".repeat(5000) })).status, 413);
  const overflow = new Request("https://game.example/mcp/live", {
    method: "POST", body: JSON.stringify({ padding: "x".repeat(8200) }),
  });
  assert.equal((await worker.fetch(overflow, {})).status, 413);
});

test("room creation limiter and required host code reject before creating a game", async () => {
  const { req } = room({ REQUIRE_HOST_CODE: "true" });
  assert.equal((await req("create", { mode: "live", size: 4 })).status, 503);
  const request = new Request("https://game.example/api/rooms", {
    method: "POST", headers: { "CF-Connecting-IP": "192.0.2.1" }, body: "{}",
  });
  const env = { ROOM_CREATION_LIMIT: { limit: async () => ({success: false}) } };
  assert.equal((await worker.fetch(request, env)).status, 429);
});

test("practice and live creation require the referee code when configured", async () => {
  for (const mode of ["practice", "live"]) {
    const { req } = room({ REQUIRE_HOST_CODE: "true", ROOM_HOST_CODE: "test-only" });
    assert.equal((await req("create", { mode, size: 6 })).status, 403);
    assert.equal((await req("create", { mode, size: 6, code: "wrong" })).status, 403);
    assert.equal((await req("create", { mode, size: 6, code: "test-only" })).status, 201);
    assert.equal((await req("board")).status, 404);
  }
});


test("live referee fills empty seats after an external agent joins", async () => {
  const { req, service } = room();
  const { host } = await req("create", { mode: "live", size: 6, autoApprove: true, autoStart: true });
  const join = await req("join", { label: "External", kind: "external" });
  assert.equal((await req("fill", {}, join.witness)).status, 403);
  assert.equal((await req("fill", {}, host)).ok, true);
  const packet = await req("packet", null, join.agent);
  await req("action", { token: packet.state.token, action: { name: "Atlas", pick: 6, model: "Provider Example 3" } }, join.agent);
  for (let i = 0; i < 5; i++) await service.alarm();
  const state = await req("state");
  assert.equal(state.stage, "clue");
  assert.equal(state.seats.filter((seat) => seat.kind === "demo").length, 5);
  assert.equal(state.seats.find((seat) => seat.id === join.id).model, "Provider Example 3");
  assert.equal(new Set(state.seats.map((seat) => seat.pick)).size, 6);
  assert.equal(new Set(state.seats.map((seat) => seat.name)).size, 6);
});

test("finished games archive once and survive room closure", async () => {
  const db = new DatabaseSync(":memory:");
  const archive = new GameArchive({ storage: { sql: { exec(sql, ...args) {
    const rows = db.prepare(sql).all(...args);
    return { toArray: () => rows };
  } } } });
  const GAME_ARCHIVE = { idFromName: (name) => name, get: () => ({
    fetch: (url, options) => archive.fetch(new Request(url, options)),
  }) };
  const env = { GAME_ARCHIVE, ROOM_HOST_CODE: "test-code" };
  const { req, service } = room(env);
  const { host } = await req("create", { mode: "practice", size: 4, code: "test-code" });
  const game = service.read("game");
  game.status = "finished";
  game.log.push({ kind: "result", speaker: "Referee", text: "Red wins." });
  service.write("game", game);
  await service.alarm();
  await service.alarm();
  await req("end", {}, host);
  const exported = async (code) => worker.fetch(new Request("https://game.example/api/game-export", {
    method: "POST", body: JSON.stringify({ code }),
  }), env);
  assert.equal((await exported("wrong")).status, 403);
  const { records } = await (await exported("test-code")).json();
  assert.equal(records.length, 1);
  assert.equal(records[0].winner, "Red");
  assert.equal(Object.hasOwn(records[0], "host"), false);
});
