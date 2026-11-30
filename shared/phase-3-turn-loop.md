# Phase 3 | Public turn state

Human relays one authoritative snapshot to all sessions per action. Initialize with no reveals, 9/8 remaining by starting color, no clue, zero guesses. Preserve accepted reveals across turns.

```text
Revealed_RED / Revealed_BLUE / Revealed_BYSTANDER / Revealed_ASSASSIN = word lists
Remaining_RED / Remaining_BLUE = counts
Turn_team / Current_clue / Guesses_used = color / word and count or NONE / integer
Next_operative_RED / Next_operative_BLUE = callsigns in rotation
Last_action = token ID, callsign, output, outcome (or NONE)
Token_ID / Active_Speaker / Allowed_Action = increasing ID / one callsign or NONE / EMIT_CLUE_ONLY or EMIT_GUESSES_ONLY or HALT_GAME_OVER
```

Only the named speaker answers, once per fresh token. Speak one short utterance: clue and count, one guess, or PASS. Then wait silently. The human accepts each token at most once. Silent players never claim the floor.

- Clue accepted → store clue, reset Guesses_used to 0. Issue EMIT_GUESSES_ONLY to the next operative on that team. Cycle in increasing R, starting with the first operative on each team's first turn. Advance the team's cursor on each accepted guess or PASS and retain it between turns. An accepted miss advances it once: the next operative guesses first on that team's next turn. A sole operative cycles back to itself.
- Guess accepted → reveal that word once, update remaining counts and increment Guesses_used. Resolve terminal outcomes first: assassin → guessing team loses. Either team's remaining count reaches zero → that team wins, even on an opponent's guess. Set speaker NONE, HALT_GAME_OVER.
- Otherwise, bystander or opposing color → TURN_END_MISS. Own color at the normal clue count + 1 guesses → TURN_END_LIMIT. Legal PASS after at least one team guess → TURN_END_PASS. For any turn end, switch teams, clear clue and guesses, issue EMIT_CLUE_ONLY to the incoming spymaster.
- Otherwise, own color → CONTINUE_GUESSING. Issue EMIT_GUESSES_ONLY to the next operative. Counts 0 and unlimited have no guess cap.
- Overlap, silence, disputed or illegal output → stop speaking immediately and wait silently, even mid-utterance. A reply heard in full has no effect until the referee accepts it. Human cancels the unaccepted token and reissues the pending action to the same callsign with a fresh ID. Preserve state and cursor. If already accepted, relay the resulting snapshot. Ignore late or duplicate replies.
