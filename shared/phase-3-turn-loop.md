# Phase 3 | Public turn state

The referee relays accepted actions and turn state. Start with no reveals, 9/8 remaining by starting color, and each team's lowest-R operative as its caller. Keep each team's caller between turns.

```text
Revealed_RED / Revealed_BLUE / Revealed_BYSTANDER / Revealed_ASSASSIN = word lists
Remaining_RED / Remaining_BLUE = counts
Turn_team / Current_clue / Guesses_used = color / word and count or NONE / integer
Clue_history = accepted clues and counts by team, in order
Caller_RED / Caller_BLUE = one operative callsign each
Last_action = token ID, callsign, output, outcome (or NONE)
Token_ID / Active_Speaker / Allowed_Action = fresh ID / callsign, active operatives or NONE / EMIT_CLUE_ONLY, DISCUSS, FINAL_CALL or HALT_GAME_OVER
```

**Timer (referee).** Normally idle. On a slow clue or discussion, the referee may flip the glass or start the 60-second house substitute. Stop at the decision. At expiry request the pending clue, or move discussion directly to FINAL_CALL and let the caller break a tie. Retain the first-guess requirement. Expiry changes no board state. Stop timing for technical trouble and restore the pending action after recovery.

1. **Clue.** Only the named spymaster speaks. Record the accepted clue, reset Guesses_used, then open DISCUSS for the active team's operatives. Both spymasters and the opposing team stay silent.
2. **Discussion.** Operatives can compare candidates aloud, interrupt naturally, suggest an order or agree to pass after a correct guess. Discussion changes no game state. Once ready, the caller signals “ready.” If discussion stalls or overlap obscures a preference, the referee polls each operative once. If still split, the caller decides. With one operative, accept “ready” immediately.
3. **Final call.** Close discussion and issue FINAL_CALL to the current caller. Accept exactly one `FINAL <unrevealed word>`, or `PASS` if Guesses_used is positive. Ignore casual mentions, out-of-turn calls and proposed second choices. On ambiguous audio, silence or illegal output, cancel the pending token and reissue it to the same caller with a fresh ID. Never replay an accepted action.
4. **Resolution.** On an accepted guess or pass, advance that team's caller once in increasing R, wrapping around. On a pass, end the turn. On a guess, reveal one tile, update counts and increment Guesses_used. Assassin → guessing team loses. Either color reaches zero remaining → that team wins. On either terminal outcome, issue HALT_GAME_OVER with speaker NONE.
5. **Continue or switch.** A bystander or opposing tile ends the turn. An own-color tile ends a normal turn at N + 1 guesses. Otherwise reopen DISCUSS for the same team, including after its Nth correct guess. Counts 0 and unlimited have no cap. On turn end, clear clue and guess count, retain public history and both callers, and issue EMIT_CLUE_ONLY to the opposing spymaster.
