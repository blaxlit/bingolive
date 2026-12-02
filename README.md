# BingoLive

https://bingolive-ogfk.onrender.com/

A clean, real-time Kahoot-style multiplayer Bingo web app built with **React + TypeScript + Tailwind CSS v4 + Express + Socket.IO**.

## Features

- **Host / Projector View**: Room PIN, QR Code join (auto-detects LAN IP on localhost for phone testing), live lobby player roster, slot-reel ball spotlight (`Space` shortcut + optional Auto-draw), 5×15 master tracker board, and win-pattern selector (`Any Line`, `4 Corners`, `Blackout`).
- **Player Phone View**: Zero-scroll mobile-first 5×5 card with `FREE` center tile, tap-to-mark persistence, called-numbers history sheet, and automatic reconnection via `localStorage`.
- **Server-Authoritative Validation**: Cards, shuffled 75-ball decks, and `BINGO!` claims are verified server-side against actually called numbers.
- **Audio & Visual Polish**: Synthesized Web Audio ticks/chimes (no external audio files), `canvas-confetti` celebration overlay with verified winning card preview, and light/dark mode toggle.

## Quick Start for fastest way

```bash
npm install
npm run dev
```

- Frontend (Vite): `http://localhost:5173`
- Backend (Express + Socket.IO): `http://localhost:3000`

## Production Build & Deploy

```bash
npm run build
npm start
```

Deploy directly to **Render**, **Railway**, or **Fly.io** with Build Command `npm install && npm run build` and Start Command `npm start`.
