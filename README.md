# Whack

A polished, arcade-style **Whack-a-Mole** game built with plain HTML, CSS, and vanilla JavaScript.

## Install

No install, no dependencies, no build step.

1. Download or clone this folder.
2. Double-click **`index.html`** to open it in your browser.

That's it — it runs entirely in the browser.

_Optional:_ to serve it over `http://`, run `python3 -m http.server` in the project folder and visit `http://localhost:8000`.

## How to Play

Moles pop out of the holes — **click or tap** them before they duck back down to score points. Chain hits to build your combo multiplier, grab **golden moles** for bonus points, and avoid the **bombs**.

| Mole | Points |
| --- | --- |
| 🟤 Normal | +10 (× combo) |
| 🟡 Golden | +30 (× combo) |
| 💣 Bomb | −20 (resets combo) |
| Empty hole (miss) | −5 (resets combo) |

- **Combo** rises with each good hit (up to ×8) and resets on a miss, a bomb, or a mole you let escape.
- Beat the clock before the 30-second timer runs out, then check your hits, misses, accuracy, and best combo.
- Your **high score** is saved automatically.

### Controls

| Action | How |
| --- | --- |
| Whack a mole | Click / tap it |
| Start | **Start Game** button |
| Pause / Resume | **Pause** button, or press **Space** |
| Restart | **Restart** or **Play Again** |
| Difficulty | Easy / Normal / Hard (Easy = slower, longer moles; Hard = faster, shorter) |
| Sound | 🔊 button |
| Theme | 🎨 button |
