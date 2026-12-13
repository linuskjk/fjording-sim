<div align="center">

# Fjording-sim

**A 3D browser game designed to simulate "Fjording".**  
*Steer your motor boat through Norwegian fjords, then step into your onboard workstation and start programming.*

<br />

<a href="https://fjording.linuskjk.hackclub.app/" target="_blank">
  <img src="https://img.shields.io/badge/PLAY-0284c7?style=for-the-badge&logoColor=white" alt="Play Live" />
</a>


</div>

---

## About the Project

<div align="center"> 
  <img src="assets/output.gif" alt="Fjording-sim gameplay preview" width="85%" />
</div>



## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Throttle | `W` or `↑` | `+` button |
| Reverse | `S` or `↓` | `−` button |
| Steer left | `A` or `←` | Left arrow |
| Steer right | `D` or `→` | Right arrow |
| Boost | `Shift` | - |
| Graphics settings | `P` | - |
| Open Fjord OS | `E` | - |
| Return to sailing | `Esc` | Desktop return button |

## Fjord OS

Press `E` while sailing to enter the workstation. The boat coasts to a stop, then the camera moves in, and Fjord OS displays a short boot sequence and signing in progress before showing the desktop. Press `Esc` to return to sailing.

The desktop includes:

- Code Studio with a real browser based Python runtime (Pyodide) in a Web Worker
- Terminal with `pwd`, `ls`, `cd`, `mkdir`, `touch`, `write`, `cat`, `rm`, `date`, `whoami`, `neofetch` and `open`
- My Files with folders, nested navigation, text-file import/export and file editing

### Python runtime and memory limits

Code Studio uses Pyodide in a separate Web Worker. The first run downloads the Python runtime from the internet. To avoid large automatic package downloads, the lightweight runner uses the Python standard library and does not automatically install third party packages. Code input is limited to 64 KB, execution is stopped after 12 seconds, output is capped at 64 KB, and the worker is terminated after 15 seconds idle or immediately when leaving Fjord OS.

### Graphics quality and memory

Press **P** while sailing to open the graphics panel. Changes apply immediately and are saved locally. The panel includes:

- **Memory Saver  -  55%** - smallest drawing buffer, shadows and anti-aliasing off
- **Performance  -  72%** - lower GPU cost with short render distance
- **Balanced  -  85%** - FXAA and medium shadows for a quality/performance compromise
- **Quality  -  100%** - full effective device pixel ratio (capped at 2× to protect GPU memory), FXAA, longer render distance and higher-resolution shadows

Islands switch to low-poly silhouettes beyond the selected high-detail distance. Chunks outside the render range or camera view are hidden; distant chunks are unloaded, per-chunk instancing buffers are disposed, and stale queued sectors are dropped when you travel away. Nearby procedural sectors are prepared in small batches to reduce one-frame generation spikes. Startup now generates the starting area, compiles visible shader variants and performs warm-up renders before dismissing the loading screen. Since most of the world is generated procedurally and there are no large world texture packs to download, this is local GPU/geometry preparation rather than downloading a complete map.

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

## Images

### Sailing
<img width="2510" height="1303" alt="grafik" src="https://github.com/user-attachments/assets/7fa4ecec-3e25-454c-a10d-6b520f0e20cd" />

### Fjord OS
<img width="2511" height="1296" alt="grafik" src="https://github.com/user-attachments/assets/c1050018-1005-44c6-b401-17e7e16c3f88" />
<img width="2507" height="1301" alt="grafik" src="https://github.com/user-attachments/assets/7db8205a-91a4-4fd7-b304-a2d1088aeac9" />



## Technologies

- [Three.js](https://threejs.org/) - 3D rendering
- [Vite](https://vite.dev/) - development server and build tooling
- [Pyodide](https://pyodide.org/) - Python running in WebAssembly
- Vanilla JavaScript and CSS

## Fjord OS wallpaper credit

The Fjord OS desktop uses the photograph **“View over Geirangerfjorden, Møre og Romsdal, Norway”** by **Svein Magne Tunli** (tunliweb.no), sourced from [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:View_over_Geirangerfjorden,_M%C3%B8re_og_Romsdal,_Norway.jpg). The photograph is licensed under [Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/). The image loads from Wikimedia Commons at runtime, so an internet connection is needed to display it; the desktop falls back to its dark gradient when offline.
