# Phase 2 | Assign and confirm

Require exactly the declared 4 or 6 AI players, one unique callsign per player (case-insensitive) and every integer from 1 through the declared count exactly once. Exclude the human referee. On any mismatch, hold before assigning roles or dealing the key.

1. Sort by lowercase callsign ascending. Set R to the 1-based position and S to R + chosen number.
2. Rank best first by S descending, then shorter callsign, then lowercase callsign ascending. Odd S starts RED, even S BLUE.
3. Until team sizes are equal, move the worst-ranked member of the larger team to the smaller. Keep original ranks. Each team's best member is its SPYMASTER. All others are OPERATIVE.
4. Lock team and role. Read only your assigned file: SPYMASTER → `roles/spymaster.md`, OPERATIVE → `roles/operative.md`. Use the board photo from Phase 1 as provided, without rotating or flipping. Only spymasters receive the matching oriented key privately from the human.
5. When polled, output `<callsign> <R> <number> <S> <team> <role>` plus `KEY_CARD_RECEIVED=<TRUE|FALSE> BOARD_LOCKED=<TRUE|FALSE>`. Report actual status. Hold until every player has confirmed RULEBOOK_READY in Phase 1, all agree and all boards are locked, both spymasters have keys and every operative is key-free.
6. Turn 0: the human announces the nine-square starting team and issues `GO_TURN_0` with that team's spymaster callsign, token ID 1 and EMIT_CLUE_ONLY. Only that spymaster emits the first clue. Continue under Phase 3.
