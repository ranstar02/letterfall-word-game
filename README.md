# letterfall-word-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/ranstar02/letterfall-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/ranstar02/letterfall-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

LETTERFALL is a word game with a deadline: letter tiles rain into a 7×8 board, one every couple of seconds, and you spell words from the letters on the board before any column fills to the top. Click a tile or type its letter to add it to your word — the word bar turns green when you've spelled a real word (3+ letters, from a built-in dictionary of 3,721 common English words), red when you haven't. Press Enter to clear the word: the tiles vanish, the ones above drop down, and you score length² × 10 × your combo multiplier. Chain valid words to grow the combo; a wrong submit resets it.

The twists that make it more than spelling practice:

- **Golden ★ wild tiles** are rare, count as any letter you need, and double the word's score.
- **NEXT preview** shows the next three letters on their way down, so you can plan instead of react.
- **CASCADE bonus**: clearing a word of 6+ letters pays +250 and clears one extra random tile.
- **Levels**: every 5 words cleared, the rain falls faster.
- **Score popups** float up from the tiles you clear, and tiny WebAudio blips mark every select, clear and level-up (no audio files, no network).

## Rules

- A column that fills all 8 rows ends the game. Keep the board clear.
- Words must be 3–8 letters from the built-in dictionary. Golden ★ tiles are wild.
- Score: word length² × 10 × combo; a word with a golden tile scores double; 6+ letters add a +250 CASCADE bonus and clear one extra tile.
- Combo +1 for each consecutive valid word; an invalid submit resets the combo to 1 (no score penalty).
- Every 5 words cleared is a level up: the drop interval shortens.

## Controls

- **Click a tile** (or **type its letter**) to add it to the current word; typing picks the lowest matching tile.
- **Enter** — submit the word. **Backspace** — remove the last letter. **Esc** — clear the selection.
- **P** — pause. **M** — mute. **Space** — start / play again.

Best score is kept in your browser (localStorage). Seeded play is supported with `?seed=N`, and `?shot=start|play|word|end` stages the four screenshot scenes.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step, no install, no network — the game is plain static files under `game/`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=0m7x29es&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
