# World Tycoon: Global Edition

[![Three.js](https://img.shields.io/badge/Three.js-0.169-black?style=for-the-badge&logo=three.js)](https://threejs.org/)
[![Svelte 5](https://img.shields.io/badge/Svelte-5-FF3E00?style=for-the-badge&logo=svelte)](https://svelte.dev/)
[![WebRTC](https://img.shields.io/badge/WebRTC-PeerJS-339933?style=for-the-badge&logo=webrtc)](https://peerjs.com/)
[![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-3.4-38B2AC?style=for-the-badge&logo=tailwind-css)](https://tailwindcss.com/)

A 3D isometric Monopoly-style board game built with Three.js, Svelte 5, WebRTC (PeerJS), and Tailwind CSS. Play live in the browser at **[worldtycoon.vercel.app](https://worldtycoon.vercel.app)** — solo against AI bots or online with friends using a 4-character room code.

---

## Features

- **2–8 Players & 4v4 Team Mode**: Play Solo Free-For-All or Team Mode (2v2, 3v3, 4v4) with shared color-set monopolies, teammate rent immunity, and team bailouts.
- **P2P Multiplayer**: Share a 4-character room code or invite link to play with friends over WebRTC with automatic host/guest state sync and reconnect recovery.
- **Two 3D Board Editions**: Switch between **World Edition** (including `BALI` and `RIVIERA` resorts) and **Rajasthan Edition** (`MOUNT ABU` and `SAM DUNES`), with Day, Sunset, Night, and Cyberpunk lighting themes.
- **Hostile Buyouts, Auctions & Landmarks**: Complete color sets, upgrade cities into immune Skyscraper Landmarks, execute 2× Hostile Buyouts on rival cities, and bid in Public Auctions. Resorts are immune to hostile buyouts and can only be acquired from another player when sold at auction.
- **Desktop & Mobile Landscape UI**: Adaptive HUD with fullscreen toggle, touch pinch-to-zoom, live Empire Standings & Net Worth Trajectory chart, and automatic match resume across refreshes.
- **Synthesized Audio**: Procedural Web Audio sound effects and adaptive music for dice rolls, token hops, auctions, and victories.

---

## Controls

| Action | Input |
| :--- | :--- |
| Roll dice / Confirm turn | `Space` or click **Roll** |
| Inspect / Upgrade a city | Click the city tile directly on the 3D board |
| Rotate camera | Right-click + drag, Middle-click + drag, or top-right camera controls |
| Pan camera | Left-click + drag |
| Zoom | Mouse wheel or two-finger pinch on mobile |

---

## Local Development

```bash
cd world-tycoon
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

### Useful Scripts

```bash
cd world-tycoon
npm test       # Run Node unit test suites
npm run build  # Compile Tailwind CSS and build production bundle to dist/
```

---

## License

MIT
