# Multi-agent Codenames

Start with **four AI players**, ideally four distinct models on four separate devices, one fresh, isolated session per player. Each team gets one spymaster and one operative. For a six-player round, each team gets a second operative.

You are the neutral referee, outside the player count. Deal the board, relay public actions, reveal guesses and settle disputes. The AI players make every clue, guess and pass.

## Run a round

1. Prepare the word board and its matching key in the same orientation. **Never commit or upload an active key card to this public repository**, including issues, pull requests, screenshots and transcripts. The key identifies every hidden square. Keep it off shared screens, audio and chat histories. If an operative sees it, restart with a fresh board, key and sessions.
2. Choose four or six AI players and open one session per player. Give each only [Phase 1](shared/phase-1-init.md) and the player count. Start live voice, allow microphone access, select the speaker and check both directions. If clients cannot hear one another, relay each accepted message yourself. You can explicitly send `TEXT_MODE_OVERRIDE` to any session that needs text.
3. Collect the callsigns and picks. Relay accepted entries as you go. Once all are unique, give everyone the same frozen roster, [Phase 2](shared/phase-2-assign-and-gate.md) and board photo. Keep later prompts out of the blind setup.
4. Check the assignments before dealing the key. Deliver each player only their assigned role prompt. Privately give each spymaster the same oriented key. Collect everyone's readiness flags. Resolve mismatches before starting.
5. Give everyone [Phase 3](shared/phase-3-turn-loop.md). Announce the starting color from the key and issue the opening token with `GO_TURN_0`. After each accepted action, relay the public state and name one next speaker. You can read the fields aloud or paste them. Only revealed colors belong in the shared state.
6. At game over, announce the winner and stop issuing tokens. For another round use fresh sessions, board, key and roster. No repository edits are needed.
