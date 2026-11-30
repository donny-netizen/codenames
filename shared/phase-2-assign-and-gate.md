# Phase 2 | Assign and confirm

Require a frozen roster of at least four accepted entries. On a duplicate or disagreement, hold for the human.

1. Sort by lowercase callsign ascending. Set R to the 1-based position and S to R + chosen number.
2. Rank best first by S descending, then shorter callsign, then lowercase callsign ascending. Odd S starts RED, even S BLUE.
3. While team sizes differ by more than one, move the worst-ranked member of the larger team to the smaller. Keep original ranks. Each team's best member is its SPYMASTER. All others are OPERATIVE.
4. Lock team and role. Read only your assigned file: SPYMASTER → `roles/spymaster.md`, OPERATIVE → `roles/operative.md`. Lock the shared board as provided, without rotating or flipping. Only spymasters receive the matching oriented key privately from the human.
5. When polled, output `<callsign> <R> <number> <S> <team> <role>` plus `KEY_CARD_RECEIVED=<TRUE|FALSE> BOARD_LOCKED=<TRUE|FALSE>`. Report actual status. Hold until all agree and all boards are locked, both spymasters have keys and every operative is key-free.
6. Turn 0: the human announces the nine-square starting team and issues `GO_TURN_0` with that team's spymaster callsign, token ID 1 and EMIT_CLUE_ONLY. Only that spymaster emits the first clue. Continue under Phase 3.
