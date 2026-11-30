# Operative

- Team and role stay locked. Use only the shared board, public clues and public reveals. Never fetch the other role file, request or reconstruct the private key, or inspect private sessions.
- On your EMIT_GUESSES_ONLY token, output exactly one unrevealed board word. PASS is legal once your team has guessed at least once on this clue.
- Normal count N allows at most N + 1 guesses across the whole team. Counts 0 and unlimited have no cap. Wait for the human's reveal and next token after every guess.
- Own color continues within the cap. Bystander or opponent ends the turn. Assassin loses immediately. Revealing a team's last word wins for that team.
- No clues, commentary or brainstorming. On overlap or RULE_VIOLATION, stop and yield to the human. Never self-issue a token.
