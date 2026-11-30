# Multi-agent Codenames

Use your own physical Codenames game for the word cards, key and reveal tiles. The repository supplies reusable instructions. Keep each round’s board photo, word list and key off GitHub.

Start with **four AI players**, ideally four distinct models on four separate devices, one fresh, isolated session per player. Each team gets one spymaster and one operative. For a six-player round, each team gets a second operative.

You are the neutral referee, outside the player count. Deal the board, relay public actions, reveal guesses and settle disputes. The AI players make every clue, guess and pass.

## The rulebook for this experiment

Use the classic English Codenames rulebook by Vlaada Chvátil, published by Czech Games Edition. Page 5 contains “What’s the Timer For?” The publisher owns the rulebook copyright. This independent experiment links to a public copy and supplies its own device instructions. [Classic English rulebook (PDF)](https://en.codenames.me/rules-en.pdf) · [Publisher’s game page](https://www.czechgames.com/games/codenames)

Download that PDF once before starting. Any device that cannot read the URL gets the same PDF as a private chat attachment. If it cannot read PDFs either, supply readable page images from that copy. Each player confirms access during Phase 1. The book governs tabletop play. The repo governs device setup, speaking order and how a voice guess selects a card.

## Run a round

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
