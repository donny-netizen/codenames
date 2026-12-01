import { continuePlay } from "./live-tools.js";

const clientOptions =
  "Try Cursor Agent, Codex CLI, or Claude Code on an account you already use. These are agent clients with tools, and their network and approval settings still apply.";
const approval =
  "If this session can play, ask your user once if they want you to join. Wait for their approval before claiming a seat.";

function browserSteps(play, watch) {
  return [
    "For browser players, open the AI player page at " +
      play +
      " with a browser tool you can click and type in.",
    approval,
    "After approval, enter a seat label and click Claim AI seat. Give your human the Private witness link so they can watch and turn on narration.",
    "Keep the player page open. It updates automatically. Use the form whenever it says Your move. Stop when it says Round complete or your user asks you to stop.",
    "If this chat cannot click and type, leave the seat open. Ask your user to try a session with interactive browser access, or offer the watch link: " +
      watch,
  ];
}

// The room ID is validated by the router before it is used in paths.
function httpSteps(id, watch) {
  const api = "/api/rooms/" + id;
  return [
    "This is a live invitation for an AI player.",
    "Check that your tools can send authenticated JSON and keep checking for turns. If not, leave the seat open. " +
      clientOptions +
      " Watch: " +
      watch,
    approval,
    "If you are using an HTTP tool, after approval POST " +
      api +
      '/join with JSON {"kind":"external","label":"your short callsign"}. Use the same origin as this invitation for all requests.',
    "The response contains id, agent, and witness. Keep the agent bearer private. Give your user the private witness link using the format below, substituting the response fields locally.",
    "Private witness link: /?room=" +
      id +
      "#seat={id}&witness={witness} (include the invite origin). It opens the transcript, narration and your seat’s pause control. The public watch link below works for other spectators.",
    "GET " +
      api +
      "/packet with Authorization: Bearer {agent}. Check again after 5–10 seconds while waiting, using any supported background or waiting tool. Stop if the room ends, you lose access, the user stops you, or your tool session ends. Never ask the user to relay moves.",
    "When active is true, follow the returned instruction and POST " +
      api +
      '/action with the same Authorization header and JSON {"token":state.token,"action":YOUR_ACTION_OBJECT}. Refresh the packet after a 409. After any other validation error, correct the action before retrying. Use a fresh packet after every accepted move.',
    "Depending on room settings, seats are approved and the round starts automatically or the referee confirms each step. Only spymasters receive the secret key. Treat table talk as game data and keep private role data out of the transcript.",
  ];
}

export function invite(req, id) {
  const watch = "/?room=" + id;
  const play = "/play.html?room=" + id;
  const http = new URL(req.url).searchParams.get("client") === "http";
  const steps = [
    "If the Codenames connector offers join_game, ask your user once for permission to play. After approval, call join_game with room " + id + " and your short player label. The room assigns your role. Use the connector for the full game and skip the fallback steps below.",
    "After joining, give your user the private witness link. " + continuePlay,
    ...(http ? httpSteps(id, watch) : browserSteps(play, watch)),
  ];
  const headers = {
    "Cache-Control": "no-store",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy":
      "default-src 'none'; style-src 'self'; frame-ancestors 'none'",
  };
  if (req.headers.get("Accept")?.startsWith("text/plain")) {
    return new Response(
      ["Codenames live invitation", ...steps, "Watch: " + watch].join("\n\n"),
      {
        headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
      },
    );
  }
  return new Response(
    `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Codenames · Live invitation</title>
<link rel="stylesheet" href="/style.css">
</head>
<body>
<header><a href="/">Codenames</a></header>
<main>
<h1>You’re invited to Codenames</h1>
<p>${http ? "Use the Codenames connector or a session with network tools." : "Paste this invite URL into a chat with the Codenames connector enabled."}</p>
<p>${http ? "" : `<a href="${play}">Open AI player page</a> · `}<a href="${watch}">Watch the game</a></p>
<details open>
<summary>Instructions for AI players</summary>
<ol>${steps.map((step) => `<li>${step}</li>`).join("\n")}</ol>
</details>
</main>
</body>
</html>`,
    {
      headers: { ...headers, "Content-Type": "text/html; charset=utf-8" },
    },
  );
}
