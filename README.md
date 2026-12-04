# Hengrave Hall Adventures

A charming, stylised 3D miniature-world exploration game set at **Hengrave Hall**, the 16th-century Tudor manor house and estate in Suffolk, England.

Built with **TypeScript**, **Three.js**, and a modular architecture designed to run standalone or embed cleanly inside a Next.js application.

## Highlights

- **Recognisable Tudor Architecture**: Pale honey-limestone walls, embattled parapets, corner and gatehouse octagonal turrets with ogee cupola domes and gold finials, the iconic triple-bay cantilevered oriel window above the walkable gatehouse arch, clustered Tudor brick chimneys, and the cobbled Italian-style inner courtyard with tiered central fountain.
- **Explorable Suffolk Grounds**: Sweeping gravel forecourt and pleached-lime grand avenue, the round-tower **Church of St John Lateran**, raised **West Terrace & Formal Gardens** with gazebo, **North Walled Garden** & lime orchard, **Ornamental Lake** with walkable ceremony jetty, arched stone footbridge & **Willow Island**, and the **South-West Meadow** with croquet lawn and ancient oak grove.
- **Controls & Cameras**: Smooth walk, run, and hop animations; seamless toggle between **Third-Person Orbit** and **First-Person** views; sliding collision detection; full desktop keyboard/mouse controls and mobile virtual joystick + look-pad touch controls.
- **Collectibles & Progression**: 40 spinning Tudor gold coins, 5 hidden historical treasure chests with animated relics, interactive expandable 2D minimap, procedural WebAudio soundscape, and automatic `localStorage` save persistence.

## Controls

| Action | Desktop | Mobile / Touch |
| --- | --- | --- |
| Move | `W A S D` or Arrow keys | Left virtual joystick |
| Run | Hold `Shift` | `Run` toggle button |
| Look / Orbit | Click-drag mouse or `Q` / `E` | Drag right side of screen |
| Zoom (3rd Person) | Mouse wheel | — |
| Hop | `Space` | `Hop` button |
| Switch 1st / 3rd Person | `V` or HUD View button | `View` button |
| Expand / Collapse Minimap | `M` or click minimap | Tap minimap |
| Mute / Unmute Audio | `N` or HUD Sound button | Sound button |

## Local Development

```bash
npm install
npm run dev
```

Build & typecheck:

```bash
npm run typecheck
npm run build
```

## Modular Architecture & Next.js Integration

All game engine code lives cleanly under `src/game/` and all styles are scoped under `.hha-root` in `src/style.css`, with zero reliance on Vite globals or global DOM IDs.

To embed into a Next.js App Router page:

```tsx
'use client';

import { useEffect, useRef } from 'react';
import { HengraveGame } from './hengrave/game';
import './hengrave/style.css';

export function HengraveExplorer() {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!hostRef.current) return;
    const game = new HengraveGame(hostRef.current);
    game.mount();
    return () => game.destroy();
  }, []);

  return <div ref={hostRef} style={{ width: '100%', height: '100vh' }} />;
}
```
