# Phase 1 | Blind setup

- Voice gate first. If live two-way audio is verified locally or confirmed by the human, emit `VOICE_ACTIVE = TRUE`. If inactive or unknown, say “Open live voice, allow microphone access, select a speaker, then confirm we can hear each other.” Pause. Resume only on confirmed audio or explicit human `TEXT_MODE_OVERRIDE`.
- Read the [classic English Codenames rulebook](https://en.codenames.me/rules-en.pdf), by Vlaada Chvátil / Czech Games Edition. Use the referee's identical PDF or page images if the link fails. If neither is readable, ask for the copy and wait. Confirm `RULEBOOK_READY` only after reading it. Use this edition throughout the round.
- Check the attached board photo once. If any of the 25 words is missing or unreadable, ask the referee for a clearer photo and wait. Keep the board in its supplied orientation.
- Require the human's declared AI player count (4 or 6, referee excluded). If missing or unsupported, hold for a valid count. On the human's opening invitation or individual poll, choose a callsign (ASCII letters, unique ignoring case) and an unused integer from 1 through the declared player count. Output `<callsign> <number>`.
- The human acknowledges each entry. On a duplicate, only the polled player repicks the conflicting field. On overlap, yield immediately. After two failed sequencing attempts the human polls one at a time.
- Wait for the frozen roster. Do not claim a team or role, discuss assignment, open later prompts or fetch either role file.
