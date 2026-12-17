# Study Pet 🥚 — Pixel-Art Exam Planner

Study Pet turns exam preparation into a small retro game. You add your exams and chapters, the planner splits them into **daily quests**, and every quest you clear (or focus session you finish) gives XP to a pixel pet. With enough XP the pet evolves from an **Egg** into a **Legend**. Skip studying for two days and it gets sad.

**Live site:** https://study-pet-weld.vercel.app

> Made for *Introduction to AI Programming (2026 Fall), Assignment 3*.

## Main features

| Page | Feature | What it does |
|---|---|---|
| Home (`index.html`) | Pet overview | Shows your pet with a speech bubble that reacts to today's quests and your mood, the XP rules and the evolution table |
| Quests (`quests.html`) | Quest planner | Form to add an exam (subject, date, chapters) with validation. Chapters are spread over the days left (the day before the exam is kept for review). Today's quests are listed with a progress bar; checking one gives +20 XP, clearing the whole day gives a +15 XP bonus. Missed days are re-planned automatically. Sample exams button for a quick demo |
| Focus (`focus.html`) | Focus timer | 15 / 25 / 50-minute sessions (plus a 10-second demo) with pause, resume and give up. A finished session gives +1 XP per minute |
| Pet (`pet.html`) | Pet status | Level, XP to next evolution, study streak, chapters done, focus minutes, the evolution path (locked stages shown as silhouettes), rename and reset |

Other details:
- All five pet sprites are original 16×16 pixel art, stored as text grids in `sprites.js` and drawn on `<canvas>`. The pet blinks, hops, and frowns when sad.
- Evolution pop-up, "+XP" toast messages, and a level bar in the header on every page.
- Everything is saved in the browser with `localStorage` (no server or account).
- Responsive layout for desktop and mobile.

## Tech stack

- HTML5, CSS3, vanilla JavaScript (no framework, no build step)
- Canvas API for the pixel-art pet
- `localStorage` for saving game data
- Google Fonts: *Press Start 2P* (titles) and *VT323* (body text)
- Color palette: Sweetie 16
- Deployed on Vercel as a static site

## Project structure

```
study-pet/
├── index.html    # Home
├── quests.html   # Quest planner
├── focus.html    # Focus timer
├── pet.html      # Pet status
├── style.css     # Pixel-art styles for all pages
├── sprites.js    # Pet pixel art + drawPet() canvas renderer
├── game.js       # Game rules: XP, stages, planner, streak, saving
├── app.js        # Page logic: rendering and event handling
└── README.md
```

`game.js` holds the rules and data, `app.js` only draws pages and handles clicks, and `sprites.js` only draws the pet, so each part can be changed separately.

## Run locally

No installation is needed.

1. Clone the repository
   ```bash
   git clone https://github.com/yjeongin-star/study-pet.git
   cd study-pet
   ```
2. Open `index.html` in a web browser.

Or use a local server (optional):
```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Deployment

The repository is connected to Vercel (Framework preset: *Other*, no build command). Every push to `main` redeploys the site.

Deployment URL: https://study-pet-weld.vercel.app

## Author

Jeongin Yoon, Department of Energy Engineering, KENTECH
