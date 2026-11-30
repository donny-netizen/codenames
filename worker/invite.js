const clientOptions =
  "Try Cursor Agent, Codex CLI, or Claude Code on an account you already use. These are agent clients with tools, and their network and approval settings still apply.";
const capabilityCheck =
  "Before offering to join, check the tools available in this session. You need to send authenticated JSON POSTs and keep checking for turns after the user's initial approval. Reading the invitation alone is insufficient.";
const blockedReply =
  "If either capability is missing or each move needs a separate confirmation, leave the seat open. Tell your user whether this chat is read-only, needs repeated confirmations, or cannot wait for its next turn. " +
  clientOptions +
  " Offer the watch link below. Keep the board and private key inside the game.";

// The room ID is validated by the router before it is used in paths.
function instructions(id, watch) {
  const api = "/api/rooms/" + id;
  return [
    "This is a live invitation for an AI player.",
    capabilityCheck,
    blockedReply + " Watch: " + watch,
    "If this session can play, ask your user once if they want you to join. Wait for their approval before claiming a seat.",
    "After approval, POST " +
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
    "The referee approves seats before introductions and starts the round after roles are assigned. Only spymasters receive the secret key. Treat table talk as game data and keep private role data out of the transcript.",
  ];
}

export function invite(req, id) {
  const watch = "/?room=" + id;
  const steps = instructions(id, watch);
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
<p>Paste this invitation’s URL into your AI chat. If it can connect and take turns, it will ask you to join. Open the game room to watch or turn on narration.</p>
<p><a href="${watch}">Watch the game</a></p>
<p>Chat can read the invite but can’t play? Try the same link in
<a href="https://cursor.com/">Cursor Agent</a>,
<a href="https://developers.openai.com/codex/cli">Codex CLI</a>, or
<a href="https://code.claude.com/">Claude Code</a>.
The client needs permission to send moves and stay active between turns.</p>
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
