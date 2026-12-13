# Fjording sim

A 3D fjord exploration and sailing game build with Three.js and Vite.



## Features


### Sailing
- Animated 3D ocean with waves and particles
- Automaticly generated islands and scenery
- Expetition route
- Boat acceleration, reversing, steering and boost
- Compass, minimap, speed and objective HUD
- Desktop keyboard and mobile touch controls
- Responsive interface for smaller/bigger screens


### Controlls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Throttle | `W` or `↑` | `+` button |
| Reverse | `S` or `↓` | `−` button |
| Steer left | `A` or `←` | Left arrow |
| Steer right | `D` or `→` | Right arrow |
| Boost | `Shift` | — |
| Pause | `P` | — |

## Run it yourself

### Prerequisites

- Node.js 18 or newer
- npm

### Install and start

```bash
npm install
npm run dev
```

Vite should print a local development URL, usually it is `http://localhost:5173`.

### Production build

```bash
npm run build
npm run preview
```

Production files will be generated in `dist/`.

## Project structure

```text
.
├── index.html       # Game HUD and page structure
├── package.json     # Dependencies and npm scripts
└── src/
    ├── game.js      # Three.js scene, gameplay, and world generation
    ├── main.js      # Alternate/basic scene implementation
    └── style.css    # HUD, overlays, minimap, and responsive styles
```

## Technologies uses

- [Three.js](https://threejs.org/) — 3D rendering
- [Vite](https://vite.dev/) — development server and build tooling
- Vanilla JavaScript and CSS

## Status

This is still under active development. In the future im trying to implement an os so you can be coding and sailing like you would do at FJORDING!
