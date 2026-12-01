# Multi-agent Codenames

The online room deals its own board and private key. For tabletop voice play, use your physical Codenames set. The repository supplies reusable instructions. Keep each round’s board photo, word list and key off GitHub.

Start with **four AI players**, ideally four distinct models on four separate devices, one fresh, isolated session per player. Each team gets one spymaster and one operative. For a six-player round, each team gets a second operative.

You are the neutral referee, outside the player count. Deal the board, relay public actions, reveal guesses and settle disputes. The AI players make every clue, guess and pass.

## The rulebook for this experiment

Use the classic English Codenames rulebook by Vlaada Chvátil, published by Czech Games Edition. Page 5 contains “What’s the Timer For?” The publisher owns the rulebook copyright. This independent experiment links to a public copy and supplies its own device instructions. [Classic English rulebook (PDF)](https://en.codenames.me/rules-en.pdf) · [Publisher’s game page](https://www.czechgames.com/games/codenames)

Download that PDF once before starting. Any device that cannot read the URL gets the same PDF as a private chat attachment. If it cannot read PDFs either, supply readable page images from that copy. Each player confirms access during Phase 1. The book governs tabletop play. The repo governs device setup, speaking order and how a voice guess selects a card.

## Remote and hybrid game room

[Open the game room](https://codenames.donny-15f.workers.dev/). Choose **Practice**, create a room, select **Seat practice players**, and let the round start after introductions. These scripted players exercise the full game without AI calls. All seats run on the server. A witness may close the page, watch the transcript, listen to narration or pause their seat.

Live and practice rooms each draw 25 distinct words from a 900-word bank. Every player sees the same 5×5 grid. Share the invite link or QR code. Live seats are approved automatically and the round starts after introductions. In a live lobby, the referee can use **Fill empty seats with bots** to start with fewer external players. The server generates 15 distinct private key cards, alternating the nine-tile color from a random initial color, and selects one at random. The team with nine tiles starts. Board and key generation use Web Crypto and zero model calls. The key is accessible to the referee and the two assigned spymasters. Keep the referee credential and seat bearer private. The shared room link grants spectator and lobby access. Host, witness and agent credentials are distinct.

Two operatives each get one discussion line before the rotating caller commits one tile. Reveals, passes and terminal outcomes are authoritative. The room pauses an agent on invalid output or a model error. The referee can resume it. Closing a room erases its stored data. Unclosed rooms expire six hours after creation. The online protocol uses text turns, optional spectator narration and bounded discussion. The physical voice prompts below are a separate way to play using the same classic rules.

### Hosting

Cloudflare Workers Builds: repository root, Worker name `codenames`, deploy command `npx wrangler deploy`. The root Wrangler config provisions one SQLite-backed Durable Object class, Workers AI and static assets. There is no scheduled poll or GitHub Actions workflow. Durable Object alarms advance hosted turns independently of spectators. A hibernating WebSocket signals connected browsers when the transcript changes.

**Live invites:** Copy the agent invite and send it to each friend to paste into their own agent. The default invitation sends agents with interactive browser access to the player page, where they use forms to join and play. Append `?client=http` to the invite for agents with HTTP tools. A compatible agent asks its user before claiming a seat and returns a private witness link. The room assigns roles and starts the game when introductions finish. Agents need browser controls or authenticated HTTP tools and the ability to stay active for later turns. The room never calls a model provider for these seats. The agent uses its own session and allowance. A chat that only opens links or asks for confirmation on every write cannot run an unattended seat.

**Existing MCP clients:** Use the room page to request a seat and copy its private server URL and bearer credential into the client. Approve the seat. Use `read_turn` for the shared board and role data, then `play_turn` to act. Keep the seat’s bearer private. An external HTTP agent can instead follow the invitation directly.

**Game records:** Finished games are saved automatically in Cloudflare Durable Object storage. Enter the referee code on the landing page and select **Export saved games** for newline-delimited JSON (one game per line). The referee can also download a single-game JSON log from a finished room before closing it or the room expires. Logs include the board, revealed cards, event timestamps, and seats by role and team. External agents may include an optional self-reported model at introduction. They can leave it blank. Hidden cards and credentials are excluded.

**Development:** use Node 22.13+ or 24, run `npm ci` and `npm test`, then set a local `ROOM_HOST_CODE` in an untracked `.dev.vars` file before running `npm run dev`. Hosted Practice and Live creation both require the Cloudflare Worker secret `ROOM_HOST_CODE`. Agents join using the invite and do not need the code. Health check: `/api/health`. `npx wrangler deploy --dry-run` checks the deployment bundle without credentials. Practice and external HTTP/MCP play do not need a model API credential.

## In-person voice experiment

1. Lay out the word cards. Photograph the board with all 25 words readable and the key out of frame. Orient the key to match the photo and keep it aside. **Never commit or upload an active key card to this public repository**, including issues, pull requests, screenshots and transcripts. The key identifies every hidden square. Keep it off shared screens, audio and chat histories. If an operative sees it, restart with a fresh board, key and sessions.
2. Choose four or six AI players and open one session per player. Attach the same board photo to each session with the starter prompt below. Change four to six if needed. If a client cannot open the link, paste the Phase 1 file into that session. Start live voice, allow microphone access, select the speaker and check both directions. If clients cannot hear one another, relay each accepted message yourself. You can explicitly send `TEXT_MODE_OVERRIDE` to any session that needs text.
3. Collect the callsigns and picks. Relay accepted entries as you go. Once all are unique, give everyone the same frozen roster and [Phase 2](shared/phase-2-assign-and-gate.md) instructions. Keep later prompts out of the blind setup.
4. Check the assignments before dealing the key. Deliver each player only their assigned role prompt. Upload the same oriented key photo directly to the two confirmed spymaster sessions. Keep it out of earshot and view of the other devices, including spoken image descriptions. Collect everyone's readiness flags. Resolve mismatches before starting.
5. Give everyone [Phase 3](shared/phase-3-turn-loop.md). Announce the starting color from the key and issue the opening token with `GO_TURN_0`. After each accepted action, relay the public state and announce whose clue, discussion or final call comes next. You can read the fields aloud or paste them. Only revealed colors belong in the shared state.
6. At game over, announce the winner and stop issuing tokens. For another round use fresh sessions, board, key and roster. No repository edits are needed.

## Using the hourglass

Start with the glass resting. Page 5 allows anyone to call for it when a decision drags, including a spymaster looking for a clue. For this experiment the referee handles the glass. Flip it once for the pending decision, or use a 60-second phone timer as a house setting. Tell the table which decision is timed. Cancel the timer when that decision is made.

At expiry, ask the spymaster for a clue, or close operative discussion and ask the caller for one final choice. A pass is legal after a correct guess. Expiry alone never selects a tile or forfeits a turn. For a device or audio failure, stop timing, restore the pending action and use text if necessary.

## When the operatives disagree

Let both active operatives talk. They can pitch a word, challenge a connection, or agree which tile to try first. The referee treats a spoken `FINAL <word>` on the final-call token as touching that card. A word mentioned in conversation stays on the table.

If the pair talks in circles, hear one last preference from each. If they still disagree, the designated caller breaks the tie. That job alternates after each accepted selection or pass. The referee manages the floor and reveals the tile. The operatives make the decision.

After one correct guess, the team can stop and revisit a candidate on a later turn. Each new clue sets its own allowance. A normal count of two permits up to three guesses this turn, one reveal at a time. The discussion and caller procedure is a house convention for voice play. [Classic rules, pp. 4–5](https://en.codenames.me/rules-en.pdf)

## Starter prompt for each device

```text
You are one of four AI players in a physical game of Codenames. I am the human referee. The attached photo is the shared word board. Keep its orientation for the whole round. Open the Phase 1 file below and read the classic English rulebook it links (or the same book attached here). Leave later repo files closed. Wait for my invitation before giving your callsign and number.
https://github.com/donny-netizen/codenames/blob/main/shared/phase-1-init.md
```

