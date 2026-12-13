# Fjording Sim

A browser-based 3D fjord exploration game built with Three.js and Vite. The project includes an onboard desktop simulation called Fjord OS.

## Sailing features

- One continuous animated ocean surface with a shared opaque material
- Procedurally generated island chunks with shared geometry/material resources
- Camera-frustum and distance culling for island chunks and landmarks
- Motorboat acceleration, reversing, steering and boost
- AI motorboats, route checkpoints, minimap, compass and objective HUD
- Desktop keyboard and mobile touch controls
- Responsive interface

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Throttle | `W` or `↑` | `+` button |
| Reverse | `S` or `↓` | `−` button |
| Steer left | `A` or `←` | Left arrow |
| Steer right | `D` or `→` | Right arrow |
| Boost | `Shift` | — |
| Graphics settings | `P` | — |
| Open Fjord OS | `E` | — |
| Return to sailing | `Esc` | Desktop return button |

## Fjord OS 0.6.7

Press `E` while sailing to enter the onboard workstation. The boat coasts to a stop, the camera moves in, and Fjord OS displays a short startup sequence and sign-in before showing the desktop.

The desktop uses a classic Fjord OS desktop layout inspired by late-1990s PCs: a title strip, desktop shortcuts, a clock window and a full-width taskbar. Application windows use matching blue title bars and raised grey controls. The sailing HUD uses traditional instrument-panel styling with square frames, clear labels and restrained colors.

The desktop includes:

- Desktop shortcuts, Start menu search, right-click context menu and taskbar
- Draggable, resizable, minimizable and maximizable application windows, with animated open, restore, minimize and close transitions
- Code Studio with a real browser-based Python runtime (Pyodide) in a Web Worker
- Terminal with `pwd`, `ls`, `cd`, `mkdir`, `touch`, `write`, `cat`, `rm`, `date`, `whoami`, `neofetch` and `open`
- My Files with folders, nested navigation, text-file import/export and file editing
- Notes with autosave, Calculator, Calendar, Paint and Browser shortcuts
- Settings for theme, night light, display brightness and render quality
- Recycle Bin with restore and permanent-delete actions
- System Information and Task Manager panels
- Lock screen and quick settings

Fjord OS is an in-game desktop simulation, **not a real Windows/Linux virtual machine**. It runs inside the browser sandbox. Files are stored in browser local storage on the current device; clearing browser site data can remove them. Imported text files are limited to 512 KB each.

### Python runtime and memory limits

Code Studio uses Pyodide in a separate Web Worker. The first run downloads the Python runtime from the internet. To avoid large automatic package downloads, the lightweight runner uses the Python standard library and does not automatically install third-party packages. Code input is limited to 64 KB, execution is stopped after 12 seconds, output is capped at 64 KB, and the worker is terminated after 15 seconds idle or immediately when leaving Fjord OS.

### Graphics quality and memory

Press **P** while sailing to open the graphics panel. Changes apply immediately and are saved locally. The panel includes:

- **Memory Saver  -  55%** — smallest drawing buffer, shadows and anti-aliasing off
- **Performance  -  72%** — lower GPU cost with short render distance
- **Balanced  -  85%** — FXAA and medium shadows for a quality/performance compromise
- **Quality  -  100%** — full effective device pixel ratio (capped at 2× to protect GPU memory), FXAA, longer render distance and higher-resolution shadows
- Custom render resolution, render distance (140–420 m) and high-detail distance (55–260 m)
- FXAA anti-aliasing (a post-processing pass; not native MSAA), dynamic shadows and 256/512/1024 shadow-map resolution
- Camera-frustum culling and progressive nearby-sector preloading toggles

Islands switch to low-poly silhouettes beyond the selected high-detail distance. Chunks outside the render range or camera view are hidden; distant chunks are unloaded, per-chunk instancing buffers are disposed, and stale queued sectors are dropped when you travel away. Nearby procedural sectors are prepared in small batches to reduce one-frame generation spikes. Startup now generates the starting area, compiles visible shader variants and performs warm-up renders before dismissing the loading screen. Since most of the world is generated procedurally and there are no large world texture packs to download, this is local GPU/geometry preparation rather than downloading a complete map.

Memory Saver cuts drawing-buffer pixels to about 30% of full-resolution pixels at the same device-pixel ratio and disables shadow rendering. This does not mean total system RAM drops by 70%; the estimate excludes browser overhead, other tabs and driver allocations. These changes reduce rendering work and graphics-buffer size, but they do **not** establish a guaranteed total-RAM figure. Browser process memory and GPU-driver allocations are not fully exposed to web applications. Task Manager reports browser-supported JavaScript heap information (when available), Three.js resource counts and an estimate of CPU-side geometry arrays; it is not a full process-memory monitor.

## Run locally

### Requirements

- Node.js 18 or newer
- npm

### Install and start

```bash
npm install
npm run dev
```

Vite prints a local development URL, usually `http://localhost:5173`.

### Production build

```bash
npm run build
npm run preview
```

Production files are generated in `dist/`.

## Project structure

```text
.
├── index.html
├── package.json
└── src/
    ├── game.js          # Three.js scene, sailing, world generation and render loop
    ├── main.js          # Alternate/basic scene implementation
    ├── nord.js          # Fjord OS desktop and applications
    ├── python.worker.js # Isolated Pyodide runtime worker
    └── style.css        # Game HUD, transitions, desktop and app styling
```

## Technologies

- [Three.js](https://threejs.org/) — 3D rendering
- [Vite](https://vite.dev/) — development server and build tooling
- [Pyodide](https://pyodide.org/) — Python running in WebAssembly
- Vanilla JavaScript and CSS

## Fjord OS wallpaper credit

The Fjord OS desktop uses the photograph **“View over Geirangerfjorden, Møre og Romsdal, Norway”** by **Svein Magne Tunli** (tunliweb.no), sourced from [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:View_over_Geirangerfjorden,_M%C3%B8re_og_Romsdal,_Norway.jpg). The photograph is licensed under [Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/). The image loads from Wikimedia Commons at runtime, so an internet connection is needed to display it; the desktop falls back to its dark gradient when offline.


## Fjord OS 0.6.7 / Interface cleanup

- Balanced is now the default graphics profile for fresh settings.
- Water uses one continuous world-space animated mesh with a shared opaque material, removing per-chunk water shading seams. Its wave surface is re-sampled immediately after the mesh recenters under the boat.
- Fjord requires an explicit sign-in after the boot sequence; Enter is also supported.
- Removed the duplicate desktop top bar and kept one centered bottom taskbar.
- Added persistent wallpaper presets and compressed local image uploads in Settings.
- Improved the Start menu and Quick Settings panel so they stay inside the viewport and cannot overlap each other without dimming the desktop.
- Added a responsive calculator layout.
- Rebuilt Paint around a fixed offscreen artboard, so artwork survives window resizing; added pen, marker, eraser, line, rectangle, ellipse, fill, colour palette, undo/redo and PNG export.
- Replaced external-tab browser shortcuts with an embedded browser window featuring navigation history, reload and home controls. Some websites may still block iframe embedding through their own security headers.

- Removed decorative system-status slogans and excess branding from the desktop.
- Standardized classic window title bars, controls, desktop panels and boot/sign-in screens.
- Corrected title-bar dragging so windows track the pointer from the original grab point.
- Applied both desktop themes to the clock window and its controls.
- Restored the follow-camera position and look target when leaving the desktop.
