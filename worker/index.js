import { readJson } from "./request.js";
import { probe } from "./wait-probe.js";
import qrcode from "qrcode-generator";
import { invite } from "./invite.js";
export { GameArchive } from "./archive.js";
export { GameRoom } from "./room.js";
const idPattern = /^[a-f0-9]{32}$/;
export default {
  async fetch(request, env) {
    const u = new URL(request.url);
    const ip = request.headers.get("CF-Connecting-IP");
    if (ip) {
      const limiter = ["/api/rooms", "/api/game-export"].includes(u.pathname) && request.method === "POST"
        ? env.ROOM_CREATION_LIMIT
        : (u.pathname.startsWith("/mcp/") || u.pathname.endsWith("/join"))
          ? env.AGENT_REQUEST_LIMIT : null;
      if (limiter && !(await limiter.limit({ key: ip })).success)
        return Response.json({ error: "Too many requests. Try again shortly." }, { status: 429, headers: { "Retry-After": "60" } });
    }
    if (u.pathname === "/mcp/live" || u.pathname === "/mcp/wait-trial")
      return probe(request, env);
    if (u.pathname === "/api/health")
      return Response.json({ service: "codenames", version: 1 });
    if (u.pathname === "/api/game-export" && request.method === "POST") {
      try {
        const input = await readJson(request);
        if (!env.ROOM_HOST_CODE || input?.code !== env.ROOM_HOST_CODE)
          return Response.json({ error: "Incorrect referee code." }, { status: 403 });
        const after = input.after ?? 0;
        if (!Number.isSafeInteger(after) || after < 0)
          return Response.json({ error: "Invalid archive page." }, { status: 400 });
        const archive = env.GAME_ARCHIVE.get(env.GAME_ARCHIVE.idFromName("completed-games"));
        return await archive.fetch("https://archive/?after=" + after);
      } catch (error) {
        return Response.json({ error: error.status ? error.message : "Archive unavailable." }, { status: error.status || 503 });
      }
    }
    if (u.pathname === "/api/rooms" && request.method === "POST") {
      const secret = env.ROOM_HOST_CODE;
      if (env.REQUIRE_HOST_CODE === "true" && !secret)
        return Response.json({ error: "Room creation is not configured." }, { status: 503 });
      let body;
      try {
        body = await readJson(request);
      } catch (error) {
        return Response.json({ error: error.message }, { status: error.status || 400 });
      }
      if (secret && body?.code !== secret)
        return Response.json({ error: "Incorrect host code." }, { status: 403 });
      const id = crypto.randomUUID().replaceAll("-", "");
      const stub = env.ROOMS.get(env.ROOMS.idFromName(id));
      const { mode, size, autoApprove, autoStart } = body || {};
      const r = await stub.fetch(new Request("https://room/create", {
        method: "POST",
        body: JSON.stringify({ mode, size, autoApprove, autoStart }),
      }));
      if (!r.ok) return r;
      return Response.json(
        { id, ...(await r.json()) },
        { status: 201, headers: { "Cache-Control": "no-store" } },
      );
    }
    const parts = u.pathname.split("/");
    if (
      parts.length === 3 &&
      parts[1] === "invite" &&
      idPattern.test(parts[2]) &&
      request.method === "GET"
    ) {
      return invite(request, parts[2]);
    }
    if (
      parts[1] === "api" &&
      parts[2] === "rooms" &&
      idPattern.test(parts[3]) &&
      parts[4] === "qr" &&
      parts.length === 5
    ) {
      const qr = qrcode(0, "M");
      qr.addData(u.origin + "/invite/" + parts[3]);
      qr.make();
      return new Response(qr.createSvgTag({ cellSize: 4, margin: 16 }), {
        headers: {
          "Content-Type": "image/svg+xml",
          "Cache-Control": "private,no-store",
        },
      });
    }
    const isMcp = parts.length === 3 && parts[1] === "mcp";
    if (
      (isMcp ||
        (parts.length === 5 && parts[1] === "api" && parts[2] === "rooms")) &&
      idPattern.test(parts[isMcp ? 2 : 3])
    ) {
      const op = isMcp ? "mcp" : parts[4];
      if (op === "create") return new Response(null, { status: 404 });
      return env.ROOMS.get(env.ROOMS.idFromName(parts[isMcp ? 2 : 3])).fetch(
        new Request("https://room/" + op, request),
      );
    }
    return new Response("Unknown route", { status: 404 });
  },
};
