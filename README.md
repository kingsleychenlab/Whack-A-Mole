# Whack

A polished, arcade-style **Whack-a-Mole** game built with plain **HTML, CSS, and vanilla JavaScript** — no frameworks, no build tools, no external assets. Just open `index.html` and play.

> Polished Whack-a-Mole game in vanilla JavaScript.

## Description

Moles pop out of a 3×3 grid of holes. Whack them before they duck back down to rack up points. Chain hits to build a combo multiplier, snag rare **golden moles** for big bonuses, and keep your fingers off the **bombs** — hitting one costs you. When the countdown hits zero, you get a full stats breakdown and a shot at the local high score.

## Features

- 3×3 grid with randomly spawning moles
- Live score, countdown timer, and high score
- **Combo multiplier** for consecutive hits (up to ×8)
- **Streak counter** and live **accuracy percentage**
- **Golden moles** — rare, worth bonus points
- **Bomb moles** — clearly different, subtract points
- **Miss penalty** for clicking empty holes while playing
- Start, Pause/Resume, and Restart controls (Space bar also pauses)
- Auto-pause when the browser tab loses focus
- **Difficulty selector**: Easy / Normal / Hard
- **High score** persisted with LocalStorage (degrades gracefully if unavailable)
- **Sound toggle** using the Web Audio API — no sound files
- **Theme selector** (Default / Candy / Mint), remembered between sessions
- Clean start, pause, and game-over overlays
- End-of-game stats: hits, misses, accuracy, best combo
- Full mouse **and** touch support — plays on desktop and mobile
- Respects `prefers-reduced-motion`

## Controls

| Action | How |
| --- | --- |
| Whack a mole | Click / tap it |
| Start | **Start Game** button on the start screen |
| Pause / Resume | **Pause** button, or press **Space** |
| Restart | **Restart** button (or **Play Again** after game over) |
| Change difficulty | Easy / Normal / Hard buttons (top-right) |
| Toggle sound | 🔊 button |
| Change theme | 🎨 button |
| Quit to menu | **Quit to Menu** on the pause overlay |

## Difficulty Modes

| Mode | Spawn rate | Mole visibility |
| --- | --- | --- |
| **Easy** | Slower | Longer — moles linger, easier to hit |
| **Normal** | Medium | Medium |
| **Hard** | Faster | Shorter — moles duck quickly |

Difficulty affects both how often moles appear and how long they stay up. Changing it mid-game takes effect on the next spawn.

## Scoring Rules

| Event | Points |
| --- | --- |
| Normal mole | +10 (× combo) |
| Golden mole | +30 (× combo) |
| Bomb mole | −20 and combo reset |
| Miss (empty hole) | −5 and combo reset |
| Missed mole (ducked away) | combo reset |

- **Combo multiplier**: each consecutive good hit raises the combo (×1 → ×8), adding +10% per level to points earned. Any miss, bomb, or ducked mole resets it.
- Score never drops below **0**.
- **Accuracy** = hits ÷ (hits + misses).

## How to Run Locally

No install, no server, no dependencies.

1. Download or clone this folder.
2. Double-click **`index.html`** (or right-click → open with your browser).

That's it. It runs entirely in the browser.

_Optional:_ to serve it over `http://` instead of `file://`, you can run any static server, e.g. `python3 -m http.server` in the project folder, then visit `http://localhost:8000`.

## File Structure

```
Whack-A-Mole/
├── index.html   # Markup: board, stats panel, overlays, controls
├── style.css    # Arcade styling, responsive layout, themes, animations
├── script.js    # Game logic: state, spawning, scoring, timers, storage
└── README.md    # This file
```

## Screenshots

_Add screenshots here._

| Start screen | Gameplay | Game over |
| --- | --- | --- |
| _`screenshots/start.png`_ | _`screenshots/play.png`_ | _`screenshots/over.png`_ |

## Future Improvements

- Larger / configurable grid sizes
- Multiple simultaneous moles at higher difficulties
- Power-ups (freeze time, double points)
- Per-difficulty high score tables
- Global leaderboard (would require a backend)
- Background music and richer sound design
- Haptic feedback on mobile
