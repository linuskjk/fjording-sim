const STORAGE_KEYS = {
  notes: 'nord.os.notes.v1',
  code: 'nord.os.code.v1',
  files: 'nord.os.files.v1',
  theme: 'nord.os.theme.v1',
  brightness: 'nord.os.brightness.v1',
  nightLight: 'nord.os.nightlight.v1',
  renderScale: 'nord.os.renderScale.v2',
  folders: 'nord.os.folders.v1',
  wallpaper: 'nord.os.wallpaper.v1'
};

const DEFAULT_CODE = `# Fjord OS\n# Files are saved in this browser.\n\ndef greet(name):\n    return f"Hello, {name}!"\n\nprint(greet("Captain"))\n`;

const DEFAULT_FOLDERS = ['Documents', 'Projects', 'Downloads', 'Pictures'];
const DEFAULT_FILES = [
  { name: 'Welcome.txt', path: 'Documents', type: 'text', content: 'Welcome to Fjord OS.\n\nYour Notes and Code Studio documents are saved in this browser.' },
  { name: 'fjording_sim.py', path: 'Projects', type: 'python', content: DEFAULT_CODE },
  { name: 'Project Ideas.txt', path: 'Documents', type: 'text', content: 'Fjording Sim ideas\n\n- Explore the coastline\n- Improve the boat interior\n- Add more wildlife\n- Keep improving Fjord OS' },
  { name: 'Read Me.md', path: 'Documents', type: 'markdown', content: '# Fjord OS\n\nA desktop built into Fjording Sim.' }
];

const APP_INFO = {
  code: { title: 'Code Studio', subtitle: 'TEXT EDITOR', icon: '&lt;/&gt;', className: 'code' },
  terminal: { title: 'Terminal', subtitle: 'COMMAND LINE', icon: '$_', className: 'terminal' },
  files: { title: 'My Files', subtitle: 'FILE EXPLORER', icon: '▰', className: 'folder' },
  notes: { title: 'Notes', subtitle: 'QUICK NOTES', icon: '▤', className: 'notes' },
  browser: { title: 'Browser', subtitle: 'WEB BROWSER', icon: '◉', className: 'browser' },
  calculator: { title: 'Calculator', subtitle: 'CALCULATOR', icon: '＋', className: 'calculator' },
  settings: { title: 'Settings', subtitle: 'SYSTEM PREFERENCES', icon: '⚙', className: 'settings' },
  taskmanager: { title: 'Task Manager', subtitle: 'SYSTEM MONITOR', icon: '▥', className: 'taskmanager' },
  paint: { title: 'Paint', subtitle: 'CANVAS STUDIO', icon: '✎', className: 'paint' },
  calendar: { title: 'Calendar', subtitle: 'PERSONAL CALENDAR', icon: '▦', className: 'calendar' },
  system: { title: 'System Information', subtitle: 'DEVICE DETAILS', icon: 'ⓘ', className: 'settings' },
  trash: { title: 'Recycle Bin', subtitle: 'DELETED FILES', icon: '♲', className: 'folder' }
};

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value;
  } catch {
    return fallback;
  }
}

function loadFiles() {
  try {
    const stored = JSON.parse(readStorage(STORAGE_KEYS.files, 'null'));
    if (!Array.isArray(stored)) return DEFAULT_FILES.map((file) => ({ ...file }));
    return stored.filter((file) => file && typeof file.name === 'string').map((file) => ({
      name: (file.name.toLowerCase() === 'fjordbound.py' ? 'fjording_sim.py' : file.name).slice(0, 120),
      type: ['python', 'markdown', 'text'].includes(file.type) ? file.type : 'text',
      content: typeof file.content === 'string' ? file.content : '',
      path: typeof file.path === 'string' ? file.path.slice(0, 180).replace(/^\/+|\/+$/g, '') : (file.type === 'python' ? 'Projects' : 'Documents'),
      updatedAt: Number.isFinite(file.updatedAt) ? file.updatedAt : 0,
      trashedAt: Number.isFinite(file.trashedAt) ? file.trashedAt : 0
    }));
  } catch {
    return DEFAULT_FILES.map((file) => ({ ...file }));
  }
}

function loadFolders() {
  try {
    const stored = JSON.parse(readStorage(STORAGE_KEYS.folders, 'null'));
    if (!Array.isArray(stored)) return [...DEFAULT_FOLDERS];
    const folders = stored.filter((path) => typeof path === 'string' && path.length <= 180);
    return [...new Set([...DEFAULT_FOLDERS, ...folders])];
  } catch { return [...DEFAULT_FOLDERS]; }
}

function saveFiles(files) {
  localStorage.setItem(STORAGE_KEYS.files, JSON.stringify(files));
}

function saveFolders(folders) {
  localStorage.setItem(STORAGE_KEYS.folders, JSON.stringify(folders));
}

function parentPath(path) {
  const parts = String(path || '').split('/').filter(Boolean);
  parts.pop();
  return parts.join('/');
}

export function initializeNordDesktop({ onExit, getSystemStats = () => ({}) }) {
  const overlay = document.querySelector('#computer-overlay');
  const windowsRoot = document.querySelector('#desktop-windows');
  const shortcuts = document.querySelector('#desktop-shortcuts');
  const startMenu = document.querySelector('#desktop-start-menu');
  const startSearch = document.querySelector('#start-search-input');
  const taskbarApps = document.querySelector('#taskbar-apps');
  const lockScreen = document.querySelector('#computer-lock-screen');
  const quickPanel = document.querySelector('#quick-settings-panel');
  const desktopShell = document.querySelector('.desktop-shell');
  const desktopContextMenu = document.querySelector('#desktop-context-menu');
  const panelBackdrop = document.querySelector('#desktop-panel-backdrop');
  const wallpaperCredit = document.querySelector('.wallpaper-credit');
  const WALLPAPER_FJORD_URL = 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/View_over_Geirangerfjorden%2C_M%C3%B8re_og_Romsdal%2C_Norway.jpg/1280px-View_over_Geirangerfjorden%2C_M%C3%B8re_og_Romsdal%2C_Norway.jpg';
  const WALLPAPER_PRESETS = {
    fjord: `url("${WALLPAPER_FJORD_URL}")`,
    midnight: 'linear-gradient(145deg, #293d47 0%, #172b35 48%, #091820 100%)',
    pine: 'linear-gradient(145deg, #51675b 0%, #273f38 46%, #102720 100%)',
    dusk: 'linear-gradient(145deg, #9b7869 0%, #4f5361 46%, #182b3b 100%)'
  };
  let selectedWallpaper = readStorage(STORAGE_KEYS.wallpaper, 'fjord');
  let isLocked = false;
  const windowRegistry = new Map();
  let highestZIndex = 20;
  let activeDrag = null;
  let pythonWorker = null;
  let pythonRequestId = 0;
  let activePythonRun = null;
  let pythonIdleTimer = null;

  const syncPanelBackdrop = () => {
    if (!panelBackdrop) return;
    const startOpen = Boolean(startMenu && !startMenu.hidden);
    const quickOpen = Boolean(quickPanel && !quickPanel.hidden);
    panelBackdrop.hidden = !(startOpen || quickOpen);
  };
  const closeStartMenu = () => {
    if (startMenu) startMenu.hidden = true;
    syncPanelBackdrop();
  };
  const closeQuickPanel = () => {
    if (quickPanel) quickPanel.hidden = true;
    syncPanelBackdrop();
  };

  function wallpaperCss(value) {
    if (typeof value === 'string' && value.startsWith('data:image/')) return `url("${value}")`;
    return WALLPAPER_PRESETS[value] || WALLPAPER_PRESETS.fjord;
  }

  function applyWallpaper(value, persist = true) {
    selectedWallpaper = typeof value === 'string' && (value.startsWith('data:image/') || WALLPAPER_PRESETS[value]) ? value : 'fjord';
    desktopShell?.style.setProperty('--nord-wallpaper-image', wallpaperCss(selectedWallpaper));
    if (wallpaperCredit) wallpaperCredit.hidden = selectedWallpaper !== 'fjord';
    document.querySelectorAll('[data-wallpaper-choice]').forEach((button) => {
      const active = selectedWallpaper === button.dataset.wallpaperChoice;
      button.classList.toggle('selected', active);
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    if (persist) {
      try { localStorage.setItem(STORAGE_KEYS.wallpaper, selectedWallpaper); }
      catch {
        const status = document.querySelector('#wallpaper-status');
        if (status) status.textContent = 'Could not save this wallpaper. Browser storage may be full.';
      }
    }
  }

  async function importWallpaper(file, windowEl) {
    const status = windowEl.querySelector('#wallpaper-status');
    if (!file) return;
    if (!file.type.startsWith('image/')) { if (status) status.textContent = 'Choose an image file.'; return; }
    if (file.size > 12 * 1024 * 1024) { if (status) status.textContent = 'Image is too large. Choose a file under 12 MB.'; return; }
    if (status) status.textContent = 'Preparing image…';
    let objectUrl = null;
    try {
      objectUrl = URL.createObjectURL(file);
      const image = new Image();
      image.src = objectUrl;
      await image.decode();
      const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) throw new Error('Canvas is unavailable');
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      let dataUrl = canvas.toDataURL('image/jpeg', 0.78);
      if (dataUrl.length > 900000) dataUrl = canvas.toDataURL('image/jpeg', 0.64);
      if (dataUrl.length > 1300000) throw new Error('Compressed image is still too large. Choose a smaller image.');
      try { localStorage.setItem(STORAGE_KEYS.wallpaper, dataUrl); }
      catch { throw new Error('Browser storage is full. Choose a smaller image or remove old site data.'); }
      applyWallpaper(dataUrl, false);
      if (status) status.textContent = 'Wallpaper saved.';
      canvas.width = 0; canvas.height = 0;
    } catch (error) {
      if (status) status.textContent = error?.message || 'Could not use that image.';
    } finally {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    }
  }
  const updateQuickSettings = () => {
    const themeButton = document.querySelector('#quick-theme-button');
    if (themeButton?.querySelector('small')) themeButton.querySelector('small').textContent = overlay?.classList.contains('nord-light') ? 'Light theme' : 'Dark theme';
    const brightness = Math.round(Number(overlay?.style.getPropertyValue('--nord-brightness') || 1) * 100);
    const lightTheme = overlay?.classList.contains('nord-light') ?? false;
    const themeToggle = document.querySelector('#theme-toggle');
    if (themeToggle) themeToggle.textContent = lightTheme ? 'USE DARK' : 'USE LIGHT';
    const nightEnabled = overlay?.classList.contains('nord-night-light') ?? false;
    const nightButton = document.querySelector('#quick-night-button');
    nightButton?.classList.toggle('active', nightEnabled);
    const nightToggle = document.querySelector('#settings-night-toggle');
    if (nightToggle) nightToggle.textContent = nightEnabled ? 'TURN OFF' : 'TURN ON';
    const settingsBrightness = document.querySelector('#settings-brightness');
    const settingsBrightnessValue = document.querySelector('#settings-brightness-value');
    if (settingsBrightness) settingsBrightness.value = String(brightness);
    if (settingsBrightnessValue) settingsBrightnessValue.textContent = `${brightness}%`;
    const brightnessSlider = document.querySelector('#quick-brightness-slider');
    const brightnessLabel = document.querySelector('#brightness-value');
    if (brightnessSlider) brightnessSlider.value = String(brightness);
    if (brightnessLabel) brightnessLabel.textContent = `${brightness}%`;
    const memoryButton = document.querySelector('#quick-memory-button');
    const renderPreset = readStorage(STORAGE_KEYS.renderScale, 'balanced');
    memoryButton?.classList.toggle('active', renderPreset === 'memorySaver');
    const memoryLabel = memoryButton?.querySelector('small');
    if (memoryLabel) memoryLabel.textContent = renderPreset === 'memorySaver' ? 'On - 55% render scale' : 'Graphics profile';
  };
  const lockComputer = () => {
    if (isLocked) return;
    isLocked = true;
    closeStartMenu();
    closeQuickPanel();
    overlay?.classList.add('computer-locked');
    if (lockScreen) lockScreen.hidden = false;
    updateClock();
  };
  const unlockComputer = () => {
    if (!isLocked) return;
    isLocked = false;
    overlay?.classList.remove('computer-locked');
    if (lockScreen) lockScreen.hidden = true;
  };

  const toggleStartMenu = () => {
    if (!startMenu) return;
    closeQuickPanel();
    startMenu.hidden = !startMenu.hidden;
    syncPanelBackdrop();
    if (!startMenu.hidden) {
      if (startSearch) {
        startSearch.value = '';
        startSearch.focus();
      }
      filterStartApps('');
    }
  };

  function filterStartApps(value) {
    const query = value.trim().toLowerCase();
    startMenu?.querySelectorAll('[data-open-app]').forEach((button) => {
      const info = APP_INFO[button.dataset.openApp];
      button.hidden = Boolean(query) && !info?.title.toLowerCase().includes(query);
    });
  }

  function focusWindow(windowEl) {
    if (!windowEl) return;
    highestZIndex += 1;
    windowEl.style.zIndex = String(highestZIndex);
    windowRegistry.forEach((entry) => entry.taskButton?.classList.toggle('active', entry.element === windowEl));
  }

  function minimizeWindow(windowEl, taskButton) {
    if (!windowEl || windowEl.hidden) return;
    clearTimeout(windowEl._minimizeTimer);
    clearTimeout(windowEl._closeTimer);
    clearTimeout(windowEl._restoreTimer);
    windowEl.classList.remove('window-restoring', 'window-closing');
    windowEl.classList.add('window-minimizing');
    taskButton?.classList.remove('active');
    windowEl._minimizeTimer = window.setTimeout(() => {
      if (!windowEl.classList.contains('window-minimizing')) return;
      windowEl.hidden = true;
      windowEl.classList.remove('window-minimizing');
    }, 170);
  }

  function restoreWindow(windowEl) {
    if (!windowEl) return;
    clearTimeout(windowEl._minimizeTimer);
    clearTimeout(windowEl._closeTimer);
    clearTimeout(windowEl._restoreTimer);
    windowEl.classList.remove('window-minimizing', 'window-closing', 'window-restoring');
    windowEl.hidden = false;
    void windowEl.offsetWidth;
    windowEl.classList.add('window-restoring');
    windowEl._restoreTimer = window.setTimeout(() => windowEl.classList.remove('window-restoring'), 240);
  }

  function setTaskbarButton(appId, info, windowEl) {
    let taskButton = taskbarApps?.querySelector(`[data-task-app="${appId}"]`);
    if (!taskButton && taskbarApps) {
      taskButton = document.createElement('button');
      taskButton.type = 'button';
      taskButton.className = 'taskbar-app-button';
      taskButton.dataset.taskApp = appId;
      taskButton.innerHTML = `<span class="taskbar-app-glyph ${info.className}">${info.icon}</span><span>${escapeHtml(info.title)}</span>`;
      taskbarApps.append(taskButton);
      taskButton.addEventListener('click', () => {
        const entry = windowRegistry.get(appId);
        if (!entry) return;
        const isFocused = !entry.element.hidden && !entry.element.classList.contains('window-minimizing') && !entry.element.classList.contains('window-closing') && Number(entry.element.style.zIndex || 0) === highestZIndex;
        if (isFocused) {
          minimizeWindow(entry.element, taskButton);
          return;
        }
        restoreWindow(entry.element);
        focusWindow(entry.element);
      });
    }
    return taskButton;
  }

  function makeWindow(appId) {
    const info = APP_INFO[appId];
    const windowEl = document.createElement('section');
    windowEl.className = `os-window os-window-${appId}`;
    windowEl.dataset.app = appId;
    windowEl.setAttribute('aria-label', info.title);
    windowEl.innerHTML = `
      <header class="os-window-titlebar" data-window-drag-handle>
        <div class="os-window-title"><span class="os-window-icon ${info.className}">${info.icon}</span><span>${escapeHtml(info.title)}</span><small>${escapeHtml(info.subtitle)}</small></div>
        <div class="os-window-controls">
          <button type="button" data-window-action="minimize" aria-label="Minimize">−</button>
          <button type="button" data-window-action="maximize" aria-label="Maximize">□</button>
          <button type="button" data-window-action="close" aria-label="Close">×</button>
        </div>
      </header>
      <div class="os-window-body">${buildAppContent(appId)}</div>
      <footer class="os-window-status"><span>${escapeHtml(info.title)}</span><span>Ready</span></footer>
    `;
    windowEl.addEventListener('pointerdown', () => focusWindow(windowEl));
    windowEl.querySelector('[data-window-drag-handle]')?.addEventListener('dblclick', (event) => {
      if (event.target.closest('button')) return;
      windowEl.classList.toggle('maximized');
    });
    windowsRoot.append(windowEl);
    const taskButton = setTaskbarButton(appId, info, windowEl);
    windowRegistry.set(appId, { element: windowEl, taskButton });
    focusWindow(windowEl);
    attachAppBehavior(appId, windowEl);
    return windowEl;
  }

  function buildAppContent(appId) {
    if (appId === 'notes') {
      const saved = readStorage(STORAGE_KEYS.notes, '');
      return `<div class="notes-app"><div class="app-toolbar"><span>PERSONAL NOTES</span><span id="notes-save-status">ALL CHANGES SAVED</span></div><textarea id="notes-editor" spellcheck="true" placeholder="Write down an idea...">${escapeHtml(saved)}</textarea><div class="app-hint">Notes are saved automatically in this browser.</div></div>`;
    }

    if (appId === 'code') {
      const code = readStorage(STORAGE_KEYS.code, DEFAULT_CODE).replaceAll('Welcome to Fjord OS Code Studio', 'Fjord OS Code Studio');
      return `<div class="code-app"><div class="code-toolbar"><div><span class="code-file-dot"></span><span>fjording_sim.py</span><small>PYTHON</small></div><div><button type="button" class="code-run-button" data-code-action="run">▶ RUN PYTHON</button><button type="button" data-code-action="stop" disabled>STOP</button><button type="button" data-code-action="copy">COPY</button><button type="button" data-code-action="save">SAVE FILE</button></div></div><textarea id="code-editor" data-file-name="fjording_sim.py" data-file-path="Projects" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Python code editor">${escapeHtml(code)}</textarea><div class="code-output"><div class="code-output-heading"><span>PYTHON CONSOLE</span><small id="python-runtime-status">RUNTIME NOT STARTED</small></div><pre id="code-output-text">Ready. Press RUN PYTHON to execute this file.\nThe first run loads Python from the internet. Standard library only in low-memory mode. 12-second limit; output capped at 64 KB.</pre></div></div>`;
    }

    if (appId === 'terminal') {
      return `<div class="terminal-app"><pre id="terminal-output" class="terminal-output">Command Prompt\nType <span>help</span> to see available commands.\n</pre><form id="terminal-form" class="terminal-input-row"><label>C:\\&gt;</label><input id="terminal-input" type="text" autocomplete="off" spellcheck="false" aria-label="Terminal command" autofocus></form></div>`;
    }

    if (appId === 'files') {
      return `<div class="files-app"><aside class="files-sidebar"><button type="button" data-folder-shortcut="">⌂ &nbsp; Home</button><button type="button" class="files-side-active" data-folder-shortcut="Documents">▰ &nbsp; Documents</button><button type="button" data-folder-shortcut="Projects">⌘ &nbsp; Projects</button><button type="button" data-folder-shortcut="Downloads">↓ &nbsp; Downloads</button><button type="button" data-folder-shortcut="Pictures">▧ &nbsp; Pictures</button><button type="button" data-open-app="trash">♲ &nbsp; Recycle Bin</button><div class="files-sidebar-footer">LOCAL DRIVE<br><strong>Local Disk (C:)</strong></div></aside><div class="files-main"><div class="files-toolbar"><div class="files-location-wrap"><button type="button" id="files-back-button" aria-label="Go up one folder">←</button><div><small>LOCATION</small><strong id="files-location">Local Disk (C:) / Documents</strong></div></div><div class="files-toolbar-actions"><button type="button" data-file-action="import">↑ IMPORT</button><button type="button" data-file-action="new-folder">＋ NEW FOLDER</button><button type="button" data-file-action="new">＋ NEW FILE</button><input id="files-import-input" type="file" accept=".txt,.py,.md,.json,.csv,.html,.css,.js" hidden></div></div><label class="files-search"><span>⌕</span><input id="files-search-input" type="search" placeholder="Search this folder" autocomplete="off"></label><div class="files-list-heading"><span>NAME</span><span>TYPE</span><span>LOCATION</span></div><div id="files-list" class="files-list">${renderFileList(loadFiles(), loadFolders(), 'Documents')}</div><div id="file-preview" class="file-preview" hidden></div></div></div>`;
    }

    if (appId === 'browser') {
      return `<div class="browser-app">
        <div class="browser-toolbar">
          <div class="browser-nav-buttons"><button type="button" id="browser-back" aria-label="Back" disabled>‹</button><button type="button" id="browser-forward" aria-label="Forward" disabled>›</button><button type="button" id="browser-reload" aria-label="Reload">↻</button><button type="button" id="browser-home-button" aria-label="Home">⌂</button></div>
          <form id="browser-form"><span class="browser-lock">⌑</span><input id="browser-url" type="text" placeholder="Search or enter a web address" autocomplete="url"><button type="submit">GO</button></form>
        </div>
        <div class="browser-home" id="browser-home"><div class="browser-home-mark">F</div><h2>Where to next?</h2><p>Browse documentation, references and websites from here.</p><div class="browser-links"><button type="button" data-browser-url="https://developer.mozilla.org/">MDN Web Docs</button><button type="button" data-browser-url="https://www.python.org/">Python</button><button type="button" data-browser-url="https://docs.python.org/3/">Python Docs</button></div><small>Some websites prevent embedded viewing. Those sites may show a blank or blocked page.</small></div>
        <iframe id="browser-frame" class="browser-frame" title="Browser web page" sandbox="allow-forms allow-scripts allow-same-origin allow-popups allow-downloads" referrerpolicy="no-referrer" loading="lazy" hidden></iframe>
        <div class="browser-status" id="browser-status">Ready</div>
      </div>`;
    }

    if (appId === 'calculator') {
      return `<div class="calculator-app"><output id="calculator-display" aria-live="polite">0</output><div class="calculator-grid">${['C','⌫','÷','×','7','8','9','−','4','5','6','+','1','2','3','=','0','.'].map((key) => `<button type="button" data-calc-key="${key}" class="${['+','−','×','÷','='].includes(key) ? 'operator' : ''} ${key === '=' ? 'equals' : ''}">${key}</button>`).join('')}</div></div>`;
    }

    if (appId === 'settings') {
      return `<div class="settings-app">
        <div class="settings-page-heading"><span>PERSONALIZATION & SYSTEM</span><h2>Settings</h2><p>Make this workstation feel like yours.</p></div>
        <div class="settings-section-label">WALLPAPER</div>
        <div class="wallpaper-picker">
          <button type="button" class="wallpaper-choice wallpaper-choice-fjord" data-wallpaper-choice="fjord"><span>Fjord</span></button>
          <button type="button" class="wallpaper-choice wallpaper-choice-midnight" data-wallpaper-choice="midnight"><span>Midnight</span></button>
          <button type="button" class="wallpaper-choice wallpaper-choice-pine" data-wallpaper-choice="pine"><span>Pine</span></button>
          <button type="button" class="wallpaper-choice wallpaper-choice-dusk" data-wallpaper-choice="dusk"><span>Dusk</span></button>
        </div>
        <div class="wallpaper-upload-row"><label class="settings-action-button" for="wallpaper-upload-input">UPLOAD IMAGE</label><input id="wallpaper-upload-input" type="file" accept="image/*" hidden><span id="wallpaper-status" role="status">Choose a photo from your device. It is resized before saving.</span></div>
        <div class="settings-section-label">APPEARANCE</div>
        <div class="settings-group"><div class="settings-icon setting-display" aria-hidden="true"></div><div><strong>Colour theme</strong><p>Switch between the light and dark desktop.</p></div><button type="button" id="theme-toggle">${overlay?.classList.contains('nord-light') ? 'USE DARK' : 'USE LIGHT'}</button></div>
        <div class="settings-group"><div class="settings-icon setting-night" aria-hidden="true"></div><div><strong>Night light</strong><p>Apply a warmer tint to the desktop display.</p></div><button type="button" id="settings-night-toggle">${overlay?.classList.contains('nord-night-light') ? 'TURN OFF' : 'TURN ON'}</button></div>
        <div class="settings-group settings-brightness-row"><div class="settings-icon setting-brightness" aria-hidden="true"></div><div><strong>Display brightness</strong><p>Adjust the simulated workstation display.</p></div><label><input id="settings-brightness" type="range" min="65" max="100" value="${Math.round(Number(overlay?.style.getPropertyValue('--nord-brightness') || 1) * 100)}"><small id="settings-brightness-value">${Math.round(Number(overlay?.style.getPropertyValue('--nord-brightness') || 1) * 100)}%</small></label></div>
        <div class="settings-section-label">SYSTEM</div>
        <div class="settings-group settings-graphics-group"><div class="settings-icon setting-graphics" aria-hidden="true"></div><div><strong>Graphics quality</strong><p>Changes apply when you return to sailing.</p></div><select id="render-scale-select"><option value="memorySaver" ${readStorage(STORAGE_KEYS.renderScale, 'balanced') === 'memorySaver' ? 'selected' : ''}>Memory Saver  -  55%</option><option value="performance" ${readStorage(STORAGE_KEYS.renderScale, 'balanced') === 'performance' ? 'selected' : ''}>Performance  -  72%</option><option value="balanced" ${readStorage(STORAGE_KEYS.renderScale, 'balanced') === 'balanced' ? 'selected' : ''}>Balanced  -  85%</option><option value="quality" ${readStorage(STORAGE_KEYS.renderScale, 'balanced') === 'quality' ? 'selected' : ''}>Quality  -  100%</option></select></div>
        <div class="settings-group"><div class="settings-icon setting-storage" aria-hidden="true"></div><div><strong>Storage</strong><p>Notes, code and files are saved in this browser on this device.</p></div><span class="settings-value">LOCAL</span></div>
        <div class="settings-group"><div class="settings-icon setting-keyboard" aria-hidden="true"></div><div><strong>Keyboard shortcuts</strong><p>Ctrl + Alt + L: lock  -  Ctrl + Alt + M: Task Manager  -  Ctrl + Alt + N: Notes  -  Ctrl + Alt + I: System Information  -  Ctrl + Enter: run Python  -  Ctrl + S: save code.</p></div><span class="settings-value">SHORTCUTS</span></div>
        <div class="settings-about">Fjord OS</div>
      </div>`;
    }

    if (appId === 'taskmanager') {
      return `<div class="taskmanager-app">
        <div class="system-overview"><div class="system-metric"><span>JAVASCRIPT HEAP</span><strong id="sys-heap">—</strong><small id="sys-heap-detail">Browser-reported memory</small></div><div class="system-metric"><span>GEOMETRY DATA</span><strong id="sys-geometry-data">—</strong><small>Approx. CPU-side vertex/index data</small></div><div class="system-metric"><span>SCENE MESHES</span><strong id="sys-meshes">—</strong><small>Objects with geometry</small></div><div class="system-metric"><span>WEBGL GEOMETRIES</span><strong id="sys-geometries">—</strong><small>Active GPU geometry resources</small></div><div class="system-metric"><span>WEBGL TEXTURES</span><strong id="sys-textures">—</strong><small>Active GPU texture resources</small></div><div class="system-metric"><span>DRAW CALLS</span><strong id="sys-drawcalls">—</strong><small>Last sailing frame</small></div><div class="system-metric"><span>RENDERED TRIANGLES</span><strong id="sys-triangles">—</strong><small>Last sailing frame</small></div><div class="system-metric"><span>ISLAND CHUNKS</span><strong id="sys-chunks">—</strong><small>Generated world sectors</small></div><div class="system-metric"><span>OCEAN SURFACE</span><strong id="sys-ocean">—</strong><small>One continuous animated mesh</small></div><div class="system-metric"><span>RENDER SCALE</span><strong id="sys-scale">—</strong><small>Device pixel ratio cap</small></div><div class="system-metric"><span>DRAWING BUFFER</span><strong id="sys-buffer">—</strong><small>Estimated color + depth buffer</small></div></div>
        <div class="system-section-title">PROCESSES</div><div class="process-list"><div class="process-row process-heading"><span>NAME</span><span>STATUS</span><span>DETAIL</span></div><div class="process-row"><span>Desktop</span><span class="process-active">Running</span><span>Desktop session</span></div><div class="process-row"><span>Three.js Renderer</span><span class="process-active">Suspended</span><span>Resumes on return to sailing</span></div><div class="process-row"><span>Python Runtime</span><span id="sys-python-status">Not loaded</span><span>Loads when needed, unloads after 15s idle</span></div><div class="process-row"><span>Local Workspace</span><span class="process-active">Ready</span><span>Browser storage</span></div></div>
        <div class="system-monitor-footer"><span id="sys-memory-note">Browser tab heap is not total process RAM. Use OS Task Manager for total memory.</span><button type="button" id="sys-refresh">REFRESH</button></div>
      </div>`;
    }

    if (appId === 'system') {
      return `<div class="system-info-app"><div class="system-info-banner"><span>F</span><div><strong>Fjord OS</strong><small>Desktop information</small></div></div><div class="system-info-grid"><section><small>OPERATING SYSTEM</small><strong>Fjord OS</strong><span>64-bit browser environment</span></section><section><small>DEVICE</small><strong id="device-platform">Detecting device…</strong><span id="device-cpu">Checking available browser information</span></section><section><small>DISPLAY</small><strong id="device-display">—</strong><span id="device-language">—</span></section><section><small>LOCAL STORAGE</small><strong id="device-storage">Checking…</strong><span id="device-storage-detail">Browser storage estimate</span></section></div><div class="system-info-footer"><span>System information</span><button type="button" id="system-info-refresh">CHECK AGAIN</button></div><p class="system-info-note">Fjord OS is an in-game desktop simulation. It uses your browser's sandboxed storage and Python WebAssembly runtime; it is not a guest operating system or a virtual machine.</p></div>`;
    }

    if (appId === 'paint') {
      return `<div class="paint-app">
        <div class="paint-toolbar">
          <label>TOOL<select id="paint-tool"><option value="pen">Pen</option><option value="marker">Marker</option><option value="eraser">Eraser</option><option value="line">Line</option><option value="rectangle">Rectangle</option><option value="ellipse">Ellipse</option></select></label>
          <label>COLOUR<input id="paint-color" type="color" value="#243c46"></label>
          <div class="paint-palette" aria-label="Quick colours">${['#243c46','#e16f5b','#e2b45e','#426fae','#7c8dc2','#f4f1e8','#ffffff','#111820'].map((colour) => `<button type="button" data-paint-color="${colour}" style="--swatch:${colour}" aria-label="Use ${colour}"></button>`).join('')}</div>
          <label>SIZE<input id="paint-size" type="range" min="1" max="36" value="5"><small id="paint-size-label">5 px</small></label>
          <label class="paint-fill-option"><input id="paint-fill" type="checkbox"> FILL SHAPES</label>
          <div class="paint-actions"><button type="button" id="paint-undo" disabled>UNDO</button><button type="button" id="paint-redo" disabled>REDO</button><button type="button" id="paint-clear">CLEAR</button><button type="button" id="paint-save">EXPORT PNG</button></div>
        </div>
        <div class="paint-canvas-wrap"><canvas id="paint-canvas" aria-label="Drawing canvas"></canvas></div>
        <div class="paint-status"><span id="paint-status-text">Untitled canvas - 1280 × 800</span><span>Changes stay while this window is open</span></div>
      </div>`;
    }

    if (appId === 'calendar') {
      return `<div class="calendar-app"><div class="calendar-toolbar"><button type="button" id="calendar-prev" aria-label="Previous month">‹</button><strong id="calendar-month"></strong><button type="button" id="calendar-next" aria-label="Next month">›</button></div><div class="calendar-grid calendar-weekdays"><span>MON</span><span>TUE</span><span>WED</span><span>THU</span><span>FRI</span><span>SAT</span><span>SUN</span></div><div class="calendar-grid" id="calendar-days"></div><p class="calendar-note">Local calendar - dates are shown using your device's calendar.</p></div>`;
    }

    if (appId === 'trash') {
      const files = loadFiles();
      const rows = files.map((file, index) => ({ file, index })).filter(({ file }) => file.trashedAt).map(({ file, index }) => `<div class="trash-row"><div class="trash-file-icon">▤</div><div class="trash-file-info"><strong>${escapeHtml(file.name)}</strong><small>${escapeHtml(file.path || 'Local Disk (C:)')} - Deleted ${new Date(file.trashedAt).toLocaleDateString()}</small></div><button type="button" data-trash-action="restore" data-trash-index="${index}">RESTORE</button><button type="button" data-trash-action="delete" data-trash-index="${index}">DELETE</button></div>`).join('');
      return `<div class="trash-app"><div class="trash-heading"><div><span>LOCAL DRIVE  -  Local Disk (C:)</span><h2>Recycle Bin</h2><p>Deleted files stay here until you permanently remove them.</p></div><button type="button" id="trash-empty-button">EMPTY BIN</button></div><div id="trash-list">${rows || '<div class="files-empty-state">Recycle Bin is empty.</div>'}</div><div class="trash-footer" id="trash-status">${files.filter((file) => file.trashedAt).length} item(s)</div></div>`;
    }

    return '';
  }

  function renderFileList(files, folders, currentPath) {
    const childFolders = folders.filter((path) => parentPath(path) === currentPath).sort((a, b) => a.localeCompare(b));
    const folderRows = childFolders.map((path) => {
      const name = path.split('/').pop();
      return `<button class="file-row folder-row" type="button" data-folder-path="${escapeHtml(path)}"><span class="file-row-name"><span class="file-type-icon">▰</span>${escapeHtml(name)}</span><span>FOLDER</span><span>ONBOARD USER</span></button>`;
    }).join('');
    const fileRows = files.map((file, index) => ({ file, index })).filter(({ file }) => !file.trashedAt && (file.path ?? 'Documents') === currentPath).sort((a, b) => a.file.name.localeCompare(b.file.name)).map(({ file, index }) => `<button class="file-row" type="button" data-file-index="${index}"><span class="file-row-name"><span class="file-type-icon">${file.type === 'python' ? '⌘' : '▤'}</span>${escapeHtml(file.name)}</span><span>${escapeHtml(String(file.type || 'text').toUpperCase())}</span><span>ONBOARD USER</span></button>`).join('');
    return folderRows + fileRows || '<div class="files-empty-state">This folder is empty.</div>';
  }

  function getPythonWorker() {
    if (pythonIdleTimer) clearTimeout(pythonIdleTimer);
    pythonIdleTimer = null;
    if (pythonWorker) return pythonWorker;
    if (typeof Worker === 'undefined') throw new Error('This browser does not support Web Workers.');
    pythonWorker = new Worker(new URL('./python.worker.js', import.meta.url), { type: 'module' });
    return pythonWorker;
  }

  function stopPythonWorker() {
    if (pythonIdleTimer) clearTimeout(pythonIdleTimer);
    pythonIdleTimer = null;
    pythonWorker?.terminate();
    pythonWorker = null;
    activePythonRun = null;
  }

  function runPython(windowEl, source) {
    const runButton = windowEl.querySelector('[data-code-action="run"]');
    const stopButton = windowEl.querySelector('[data-code-action="stop"]');
    const output = windowEl.querySelector('#code-output-text');
    const status = windowEl.querySelector('#python-runtime-status');
    if (activePythonRun) {
      if (output) output.textContent = 'A Python task is already running.';
      return;
    }
    if (typeof source !== 'string' || source.length > 65536) {
      if (output) output.textContent = 'This script is too large for the lightweight workstation runner (64 KB maximum).';
      if (status) status.textContent = 'SOURCE TOO LARGE';
      return;
    }

    let worker;
    try {
      worker = getPythonWorker();
    } catch (error) {
      if (output) output.textContent = error.message;
      if (status) status.textContent = 'UNAVAILABLE';
      return;
    }

    const id = ++pythonRequestId;
    let loadTimer = null;
    let executionTimer = null;
    let finished = false;
    if (runButton) runButton.disabled = true;
    if (stopButton) stopButton.disabled = false;
    if (status) status.textContent = 'STARTING PYTHON';
    if (output) output.textContent = 'Starting the Python runtime…\nThe first launch downloads the runtime from the Pyodide CDN.';

    const cleanup = () => {
      if (loadTimer) clearTimeout(loadTimer);
      if (executionTimer) clearTimeout(executionTimer);
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      if (runButton) runButton.disabled = false;
      if (stopButton) stopButton.disabled = true;
      if (activePythonRun?.id === id) activePythonRun = null;
    };

    const finish = (message, label, resetWorker = false) => {
      if (finished) return;
      finished = true;
      cleanup();
      if (output?.isConnected) output.textContent = message;
      if (status?.isConnected) status.textContent = label;
      if (resetWorker) {
        stopPythonWorker();
      } else {
        // Pyodide is intentionally kept warm briefly for consecutive runs, then
        // its worker is terminated so the WASM runtime does not occupy RAM all session.
        if (pythonIdleTimer) clearTimeout(pythonIdleTimer);
        pythonIdleTimer = window.setTimeout(stopPythonWorker, 15000);
      }
    };

    const onMessage = (event) => {
      const data = event.data;
      if (!data || data.id !== id) return;
      if (data.type === 'status') {
        if (status?.isConnected) status.textContent = String(data.message || 'RUNNING').toUpperCase();
        if (data.message === 'PYTHON READY') {
          if (loadTimer) clearTimeout(loadTimer);
          executionTimer = setTimeout(() => {
            finish('Execution stopped after 12 seconds to keep the workstation responsive. The Python session was reset.', 'TIME LIMIT', true);
          }, 12000);
        }
        return;
      }
      if (data.type === 'result') {
        const lines = data.output || (data.ok ? '(No output)' : 'Python execution failed.');
        finish(lines, data.ok ? 'EXECUTION COMPLETE' : 'PYTHON ERROR');
      }
    };

    const onError = (event) => {
      const message = event.message || 'The Python worker failed to start. Check your internet connection and try again.';
      finish(`Python runtime error: ${message}`, 'RUNTIME ERROR', true);
    };

    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);
    loadTimer = setTimeout(() => {
      finish('The Python runtime took too long to load. Check your internet connection and try again.', 'LOAD TIMEOUT', true);
    }, 90000);
    activePythonRun = { id, windowEl, cancel: () => finish('Execution cancelled.', 'CANCELLED', true) };
    worker.postMessage({ id, python: source });
  }

  function attachAppBehavior(appId, windowEl) {
    if (appId === 'notes') {
      const editor = windowEl.querySelector('#notes-editor');
      const status = windowEl.querySelector('#notes-save-status');
      editor?.addEventListener('input', () => {
        try {
          localStorage.setItem(STORAGE_KEYS.notes, editor.value);
          if (status) status.textContent = 'SAVED';
        } catch {
          if (status) status.textContent = 'STORAGE FULL';
        }
      });
    }

    if (appId === 'code') {
      const editor = windowEl.querySelector('#code-editor');
      const saveCode = () => {
        try {
          const fileName = editor.dataset.fileName || 'fjording_sim.py';
          if (fileName === 'fjording_sim.py') localStorage.setItem(STORAGE_KEYS.code, editor.value);
          const files = loadFiles();
          const filePath = editor.dataset.filePath ?? 'Projects';
          const file = files.find((item) => !item.trashedAt && item.name === fileName && (item.path ?? 'Projects') === filePath);
          if (file) { file.content = editor.value; file.updatedAt = Date.now(); }
          else files.push({ name: fileName, path: filePath, type: 'python', content: editor.value, updatedAt: Date.now() });
          localStorage.setItem(STORAGE_KEYS.files, JSON.stringify(files));
          const output = windowEl.querySelector('#code-output-text');
          if (output) output.textContent = `Saved ${fileName} to your local workspace.`;
        } catch {
          const output = windowEl.querySelector('#code-output-text');
          if (output) output.textContent = 'Could not save: browser storage is unavailable or full.';
        }
      };
      windowEl.querySelector('[data-code-action="save"]')?.addEventListener('click', saveCode);
      windowEl.querySelector('[data-code-action="run"]')?.addEventListener('click', () => runPython(windowEl, editor.value));
      windowEl.querySelector('[data-code-action="stop"]')?.addEventListener('click', () => {
        if (activePythonRun?.windowEl === windowEl) activePythonRun.cancel();
      });
      editor?.addEventListener('keydown', (event) => {
        if (event.key === 'Tab') {
          event.preventDefault();
          const start = editor.selectionStart;
          const end = editor.selectionEnd;
          if (event.shiftKey) {
            const lineStart = editor.value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
            const spaces = editor.value.slice(lineStart, start).match(/^ {1,4}/)?.[0] || '';
            if (spaces) {
              editor.setRangeText('', lineStart, lineStart + spaces.length, 'end');
              editor.setSelectionRange(Math.max(lineStart, start - spaces.length), Math.max(lineStart, end - spaces.length));
            }
          } else {
            editor.setRangeText('    ', start, end, 'end');
          }
        }
        if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
          event.preventDefault();
          runPython(windowEl, editor.value);
        }
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
          event.preventDefault();
          saveCode();
        }
      });
      windowEl.querySelector('[data-code-action="copy"]')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(editor.value);
          windowEl.querySelector('#code-output-text').textContent = 'Code copied to clipboard.';
        } catch {
          windowEl.querySelector('#code-output-text').textContent = 'Clipboard access was denied by the browser.';
        }
      });
    }

    if (appId === 'terminal') {
      const form = windowEl.querySelector('#terminal-form');
      const input = windowEl.querySelector('#terminal-input');
      const output = windowEl.querySelector('#terminal-output');
      let cwd = 'Documents';
      const print = (text) => {
        output.insertAdjacentHTML('beforeend', `${escapeHtml(text)}\n`);
        output.scrollTop = output.scrollHeight;
      };
      const promptLabel = windowEl.querySelector('.terminal-input-row label');
      const updatePrompt = () => { if (promptLabel) { const folder = cwd ? cwd.replaceAll('/', '\\') : ''; promptLabel.textContent = `C:\\${folder}>`; } };
      const cleanName = (value) => value.trim().replace(/[\\/:*?"<>|]/g, '_').replace(/^\.+/, '').slice(0, 60);
      form?.addEventListener('submit', (event) => {
        event.preventDefault();
        const raw = input.value.trim();
        if (!raw) return;
        print(`${promptLabel?.textContent || 'C:\\>'} ${raw}`);
        input.value = '';
        const [command, ...parts] = raw.split(' ');
        const argument = parts.join(' ').trim();
        const files = loadFiles();
        const folders = loadFolders();
        switch (command.toLowerCase()) {
          case 'help':
            print('help  clear  date  whoami  pwd  ls  cd  mkdir  echo  cat  touch  write  rm  neofetch  open');
            print('Examples: mkdir Experiments | cd Experiments | touch test.py | write test.py print(2 + 2) | cat test.py');
            break;
          case 'clear': output.textContent = ''; break;
          case 'date': print(new Date().toString()); break;
          case 'whoami': print('captain'); break;
          case 'pwd': print(`/home/captain/${cwd}`); break;
          case 'ls': {
            const folderNames = folders.filter((path) => parentPath(path) === cwd).map((path) => `${path.split('/').pop()}/`);
            const fileNames = files.filter((file) => !file.trashedAt && (file.path ?? 'Documents') === cwd).map((file) => file.name);
            print([...folderNames, ...fileNames].join('    ') || '(empty folder)');
            break;
          }
          case 'cd': {
            if (!argument || argument === '.') break;
            if (argument === '/') { cwd = ''; updatePrompt(); break; }
            if (argument === '..') { cwd = parentPath(cwd); updatePrompt(); break; }
            const target = argument.startsWith('/') ? argument.replace(/^\/+/, '') : `${cwd ? `${cwd}/` : ''}${argument}`;
            if (folders.includes(target)) { cwd = target; updatePrompt(); }
            else print(`cd: ${argument}: folder not found`);
            break;
          }
          case 'mkdir': {
            const name = cleanName(argument);
            if (!name) { print('mkdir: missing folder name'); break; }
            const path = `${cwd ? `${cwd}/` : ''}${name}`;
            if (folders.includes(path)) { print(`mkdir: ${name}: folder already exists`); break; }
            folders.push(path);
            try { saveFolders(folders); print(`Created directory ${path}`); }
            catch { print('mkdir: could not save; browser storage may be full'); }
            break;
          }
          case 'echo': print(argument); break;
          case 'cat': {
            const file = files.find((item) => !item.trashedAt && item.path === cwd && item.name.toLowerCase() === argument.toLowerCase());
            print(file ? file.content : `cat: ${argument || 'missing filename'}: file not found`);
            break;
          }
          case 'touch': {
            const name = cleanName(argument);
            if (!name) { print('touch: missing filename'); break; }
            if (files.some((item) => !item.trashedAt && item.path === cwd && item.name.toLowerCase() === name.toLowerCase())) { print(`touch: ${name}: file already exists`); break; }
            files.push({ name, path: cwd, type: name.toLowerCase().endsWith('.py') ? 'python' : (name.toLowerCase().endsWith('.md') ? 'markdown' : 'text'), content: '', updatedAt: Date.now() });
            try { saveFiles(files); print(`Created ${name}`); } catch { print('touch: could not save; browser storage may be full'); }
            break;
          }
          case 'write': {
            const splitAt = argument.indexOf(' ');
            if (splitAt < 1) { print('Usage: write <filename> <text>'); break; }
            const name = cleanName(argument.slice(0, splitAt));
            const content = argument.slice(splitAt + 1);
            let file = files.find((item) => !item.trashedAt && item.path === cwd && item.name.toLowerCase() === name.toLowerCase());
            if (!file) { file = { name, path: cwd, type: name.toLowerCase().endsWith('.py') ? 'python' : 'text', content: '', updatedAt: Date.now() }; files.push(file); }
            file.content = content;
            file.updatedAt = Date.now();
            try { saveFiles(files); print(`Wrote ${name}`); } catch { print('write: could not save; browser storage may be full'); }
            break;
          }
          case 'rm': {
            const index = files.findIndex((item) => !item.trashedAt && item.path === cwd && item.name.toLowerCase() === argument.toLowerCase());
            if (index < 0) { print(`rm: ${argument || 'missing filename'}: file not found`); break; }
            files[index].trashedAt = Date.now();
            try { saveFiles(files); print(`Moved ${argument} to Recycle Bin`); } catch { print('rm: could not update local workspace'); }
            break;
          }
          case 'neofetch': print('     Fjord OS\n     Host: Fjording Sim\n     User: Captain\n     Shell: Command Prompt\n     Disk: Local Disk (C:)'); break;
          case 'open': {
            const match = Object.keys(APP_INFO).find((id) => id === argument.toLowerCase() || APP_INFO[id].title.toLowerCase() === argument.toLowerCase());
            if (match) openApp(match); else print(`open: application not found: ${argument}`);
            break;
          }
          default: print(`${command}: command not found. Type help to see available commands.`);
        }
      });
      windowEl.addEventListener('pointerdown', () => setTimeout(() => input?.focus(), 0));
    }

    if (appId === 'files') {
      const filesList = windowEl.querySelector('#files-list');
      const preview = windowEl.querySelector('#file-preview');
      const location = windowEl.querySelector('#files-location');
      let currentPath = 'Documents';
      const refreshList = () => {
        if (filesList) filesList.innerHTML = renderFileList(loadFiles(), loadFolders(), currentPath);
        if (location) location.textContent = currentPath ? `Local Disk (C:) / ${currentPath}` : 'Local Disk (C:)';
        windowEl.querySelector('#files-back-button').disabled = !currentPath;
        const query = windowEl.querySelector('#files-search-input')?.value.trim().toLowerCase() || '';
        filesList?.querySelectorAll('[data-file-index], [data-folder-path]').forEach((row) => {
          row.hidden = !row.textContent.toLowerCase().includes(query);
        });
        windowEl.querySelectorAll('[data-folder-shortcut]').forEach((button) => {
          button.classList.toggle('files-side-active', button.dataset.folderShortcut === currentPath);
        });
      };
      const cleanName = (value) => value.trim().replace(/[\\/:*?"<>|]/g, '_').replace(/^\.+/, '').slice(0, 60);
      windowEl.querySelector('#files-back-button')?.addEventListener('click', () => {
        currentPath = parentPath(currentPath);
        preview.hidden = true;
        refreshList();
      });
      windowEl.querySelectorAll('[data-folder-shortcut]').forEach((button) => button.addEventListener('click', () => {
        currentPath = button.dataset.folderShortcut;
        preview.hidden = true;
        refreshList();
      }));
      windowEl.querySelector('[data-open-app="trash"]')?.addEventListener('click', () => openApp('trash'));
      windowEl.querySelector('[data-file-action="new-folder"]')?.addEventListener('click', () => {
        const name = cleanName(prompt('Name your new folder') || '');
        if (!name) return;
        const folders = loadFolders();
        const path = `${currentPath ? `${currentPath}/` : ''}${name}`;
        if (folders.includes(path)) { alert('A folder with that name already exists here.'); return; }
        folders.push(path);
        try { saveFolders(folders); refreshList(); }
        catch { alert('Could not create the folder because browser storage is unavailable or full.'); }
      });
      windowEl.querySelector('[data-file-action="new"]')?.addEventListener('click', () => {
        const name = cleanName(prompt('Name your file (for example: ideas.txt or script.py)') || '');
        if (!name) return;
        const files = loadFiles();
        if (files.some((file) => !file.trashedAt && file.path === currentPath && file.name.toLowerCase() === name.toLowerCase())) {
          alert('A file with that name already exists in this folder.');
          return;
        }
        const type = name.toLowerCase().endsWith('.py') ? 'python' : (name.toLowerCase().endsWith('.md') ? 'markdown' : 'text');
        files.push({ name, path: currentPath, type, content: '', updatedAt: Date.now() });
        try { saveFiles(files); refreshList(); preview.hidden = true; }
        catch { alert('Could not create the file because browser storage is unavailable or full.'); }
      });
      const importInput = windowEl.querySelector('#files-import-input');
      windowEl.querySelector('[data-file-action="import"]')?.addEventListener('click', () => importInput?.click());
      importInput?.addEventListener('change', async () => {
        const imported = importInput.files?.[0];
        importInput.value = '';
        if (!imported) return;
        if (imported.size > 512 * 1024) { alert('Please import a text file smaller than 512 KB.'); return; }
        const name = cleanName(imported.name);
        if (!name) return;
        let content;
        try { content = await imported.text(); }
        catch { alert('Could not read that file.'); return; }
        const files = loadFiles();
        const existingIndex = files.findIndex((file) => !file.trashedAt && file.path === currentPath && file.name.toLowerCase() === name.toLowerCase());
        const type = name.toLowerCase().endsWith('.py') ? 'python' : (name.toLowerCase().endsWith('.md') ? 'markdown' : 'text');
        const importedFile = { name, path: currentPath, type, content, updatedAt: Date.now() };
        if (existingIndex >= 0) {
          if (!confirm(`${name} already exists in this folder. Replace it?`)) return;
          files[existingIndex] = importedFile;
        } else files.push(importedFile);
        try { saveFiles(files); refreshList(); }
        catch { alert('Could not import the file. Browser storage may be full.'); }
      });
      windowEl.querySelector('#files-search-input')?.addEventListener('input', (event) => {
        const query = event.target.value.trim().toLowerCase();
        filesList?.querySelectorAll('[data-file-index], [data-folder-path]').forEach((row) => {
          row.hidden = !row.textContent.toLowerCase().includes(query);
        });
      });
      filesList?.addEventListener('click', (event) => {
        const folderRow = event.target.closest('[data-folder-path]');
        if (folderRow) {
          currentPath = folderRow.dataset.folderPath;
          preview.hidden = true;
          refreshList();
          return;
        }
        const row = event.target.closest('[data-file-index]');
        if (!row || !preview) return;
        const index = Number(row.dataset.fileIndex);
        const file = loadFiles()[index];
        if (!file) return;
        preview.hidden = false;
        preview.dataset.fileIndex = String(index);
        preview.innerHTML = `<div class="file-preview-heading"><div><strong>${escapeHtml(file.name)}</strong><small>${escapeHtml(String(file.type || 'text').toUpperCase())}  - ${escapeHtml(file.path ?? 'Documents')}</small></div><button type="button" data-file-preview-close aria-label="Close preview">×</button></div><textarea id="file-preview-editor" spellcheck="true">${escapeHtml(file.content)}</textarea><div class="file-preview-actions">${file.type === 'python' ? '<button type="button" data-file-preview-code>OPEN IN CODE STUDIO</button>' : ''}<button type="button" data-file-preview-download>DOWNLOAD</button><button type="button" data-file-preview-save>SAVE CHANGES</button><button type="button" data-file-preview-delete>DELETE FILE</button></div>`;
      });
      preview?.addEventListener('click', (event) => {
        const index = Number(preview.dataset.fileIndex);
        if (event.target.closest('[data-file-preview-close]')) preview.hidden = true;
        if (event.target.closest('[data-file-preview-download]')) {
          const file = loadFiles()[index];
          if (!file) return;
          const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = file.name;
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        if (event.target.closest('[data-file-preview-code]')) {
          const file = loadFiles()[index];
          if (!file || file.type !== 'python') return;
          openApp('code');
          const codeWindow = windowRegistry.get('code')?.element;
          const editor = codeWindow?.querySelector('#code-editor');
          if (editor) {
            editor.value = file.content;
            editor.dataset.fileName = file.name;
            editor.dataset.filePath = file.path ?? 'Documents';
            const label = codeWindow.querySelector('.code-toolbar > div:first-child > span:nth-child(2)');
            if (label) label.textContent = file.name;
            const output = codeWindow.querySelector('#code-output-text');
            if (output) output.textContent = `Opened ${file.name}. Press RUN PYTHON to execute it.`;
          }
        }
        if (event.target.closest('[data-file-preview-save]')) {
          const files = loadFiles();
          if (!files[index]) return;
          files[index].content = windowEl.querySelector('#file-preview-editor')?.value ?? files[index].content;
          files[index].updatedAt = Date.now();
          try { saveFiles(files); preview.querySelector('.file-preview-heading small').textContent = `${files[index].type.toUpperCase()} - SAVED`; refreshList(); }
          catch { alert('Could not save this file. Browser storage may be full.'); }
        }
        if (event.target.closest('[data-file-preview-delete]')) {
          const files = loadFiles();
          if (!files[index] || !confirm(`Delete ${files[index].name}?`)) return;
          files[index].trashedAt = Date.now();
          try { saveFiles(files); preview.hidden = true; refreshList(); }
          catch { alert('Could not move the file to Recycle Bin.'); }
        }
      });
      refreshList();
    }

    if (appId === 'browser') {
      const frame = windowEl.querySelector('#browser-frame');
      const home = windowEl.querySelector('#browser-home');
      const address = windowEl.querySelector('#browser-url');
      const status = windowEl.querySelector('#browser-status');
      const backButton = windowEl.querySelector('#browser-back');
      const forwardButton = windowEl.querySelector('#browser-forward');
      const history = [];
      let historyIndex = -1;
      const syncNavigation = () => {
        if (backButton) backButton.disabled = historyIndex <= 0;
        if (forwardButton) forwardButton.disabled = historyIndex < 0 || historyIndex >= history.length - 1;
      };
      const normalizeUrl = (raw) => {
        let value = String(raw || '').trim();
        if (!value) throw new Error('Enter a website address.');
        if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) value = `https://${value}`;
        const parsed = new URL(value);
        if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Only http and https websites are supported.');
        return parsed.href;
      };
      const showUrl = (url, addHistory = true) => {
        let href;
        try { href = normalizeUrl(url); }
        catch (error) { if (status) status.textContent = error.message; return; }
        if (addHistory) {
          history.splice(historyIndex + 1);
          history.push(href);
          historyIndex = history.length - 1;
        }
        if (address) address.value = href;
        if (home) home.hidden = true;
        if (frame) { frame.hidden = false; frame.src = href; }
        if (status) status.textContent = `Loading ${new URL(href).hostname}…`;
        syncNavigation();
      };
      frame?.addEventListener('load', () => {
        if (frame.hidden || historyIndex < 0) return;
        if (status) status.textContent = 'Page loaded - some sites restrict embedded viewing';
      });
      windowEl.querySelector('#browser-form')?.addEventListener('submit', (event) => {
        event.preventDefault();
        showUrl(address?.value, true);
      });
      windowEl.querySelectorAll('[data-browser-url]').forEach((button) => button.addEventListener('click', () => showUrl(button.dataset.browserUrl, true)));
      backButton?.addEventListener('click', () => {
        if (historyIndex <= 0) return;
        historyIndex -= 1;
        showUrl(history[historyIndex], false);
      });
      forwardButton?.addEventListener('click', () => {
        if (historyIndex >= history.length - 1) return;
        historyIndex += 1;
        showUrl(history[historyIndex], false);
      });
      windowEl.querySelector('#browser-reload')?.addEventListener('click', () => {
        const current = history[historyIndex];
        if (!current || !frame) return;
        if (status) status.textContent = `Reloading ${new URL(current).hostname}…`;
        frame.src = current;
      });
      windowEl.querySelector('#browser-home-button')?.addEventListener('click', () => {
        if (frame) { frame.src = 'about:blank'; frame.hidden = true; }
        if (home) home.hidden = false;
        if (address) address.value = '';
        if (status) status.textContent = 'Home';
      });
      syncNavigation();
    }

    if (appId === 'calculator') attachCalculator(windowEl);

    if (appId === 'settings') {
      windowEl.querySelectorAll('[data-wallpaper-choice]').forEach((button) => button.addEventListener('click', () => {
        applyWallpaper(button.dataset.wallpaperChoice);
        const status = windowEl.querySelector('#wallpaper-status');
        if (status) status.textContent = `${button.dataset.wallpaperChoice[0].toUpperCase()}${button.dataset.wallpaperChoice.slice(1)} wallpaper selected.`;
      }));
      windowEl.querySelector('#wallpaper-upload-input')?.addEventListener('change', (event) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        importWallpaper(file, windowEl);
      });
      applyWallpaper(selectedWallpaper, false);
      windowEl.querySelector('#theme-toggle')?.addEventListener('click', (event) => {
        const light = overlay?.classList.toggle('nord-light') ?? false;
        try { localStorage.setItem(STORAGE_KEYS.theme, light ? 'light' : 'dark'); } catch { /* session setting is still applied */ }
        event.currentTarget.textContent = light ? 'USE DARK' : 'USE LIGHT';
        updateQuickSettings();
      });
      windowEl.querySelector('#settings-night-toggle')?.addEventListener('click', (event) => {
        const enabled = overlay?.classList.toggle('nord-night-light') ?? false;
        try { localStorage.setItem(STORAGE_KEYS.nightLight, enabled ? '1' : '0'); } catch { /* session setting */ }
        event.currentTarget.textContent = enabled ? 'TURN OFF' : 'TURN ON';
        updateQuickSettings();
      });
      windowEl.querySelector('#settings-brightness')?.addEventListener('input', (event) => {
        const value = Number(event.target.value) || 100;
        overlay?.style.setProperty('--nord-brightness', String(value / 100));
        try { localStorage.setItem(STORAGE_KEYS.brightness, String(value / 100)); } catch { /* session setting */ }
        const valueLabel = windowEl.querySelector('#settings-brightness-value');
        if (valueLabel) valueLabel.textContent = `${value}%`;
        const quickSlider = document.querySelector('#quick-brightness-slider');
        const quickLabel = document.querySelector('#brightness-value');
        if (quickSlider) quickSlider.value = String(value);
        if (quickLabel) quickLabel.textContent = `${value}%`;
      });
      windowEl.querySelector('#render-scale-select')?.addEventListener('change', (event) => {
        const preset = ['memorySaver', 'performance', 'balanced', 'quality'].includes(event.target.value) ? event.target.value : 'balanced';
        try { localStorage.setItem(STORAGE_KEYS.renderScale, preset); } catch { /* apply for this session */ }
        window.dispatchEvent(new CustomEvent('nord:render-scale-change', { detail: { preset } }));
      });
    }

    if (appId === 'trash') {
      const list = windowEl.querySelector('#trash-list');
      const status = windowEl.querySelector('#trash-status');
      const refreshTrash = () => {
        const files = loadFiles();
        const rows = files.map((file, index) => ({ file, index })).filter(({ file }) => file.trashedAt).map(({ file, index }) => `<div class="trash-row"><div class="trash-file-icon">▤</div><div class="trash-file-info"><strong>${escapeHtml(file.name)}</strong><small>${escapeHtml(file.path || 'Local Disk (C:)')} - Deleted ${new Date(file.trashedAt).toLocaleDateString()}</small></div><button type="button" data-trash-action="restore" data-trash-index="${index}">RESTORE</button><button type="button" data-trash-action="delete" data-trash-index="${index}">DELETE</button></div>`).join('');
        if (list) list.innerHTML = rows || '<div class="files-empty-state">Recycle Bin is empty.</div>';
        if (status) status.textContent = `${files.filter((file) => file.trashedAt).length} item(s)`;
      };
      windowEl._refreshApp = refreshTrash;
      list?.addEventListener('click', (event) => {
        const button = event.target.closest('[data-trash-action]');
        if (!button) return;
        const index = Number(button.dataset.trashIndex);
        const files = loadFiles();
        if (!Number.isInteger(index) || !files[index]?.trashedAt) return;
        if (button.dataset.trashAction === 'restore') {
          const duplicate = files.some((file, fileIndex) => fileIndex !== index && !file.trashedAt && file.name.toLowerCase() === files[index].name.toLowerCase() && (file.path ?? 'Documents') === (files[index].path ?? 'Documents'));
          if (duplicate) { alert('A file with that name already exists in its original folder. Rename or move the existing file before restoring this one.'); return; }
          delete files[index].trashedAt;
          try { saveFiles(files); refreshTrash(); } catch { alert('Could not restore this file.'); }
        } else if (button.dataset.trashAction === 'delete') {
          if (!confirm(`Permanently delete ${files[index].name}?`)) return;
          files.splice(index, 1);
          try { saveFiles(files); refreshTrash(); } catch { alert('Could not permanently delete this file.'); }
        }
      });
      windowEl.querySelector('#trash-empty-button')?.addEventListener('click', () => {
        const files = loadFiles();
        const count = files.filter((file) => file.trashedAt).length;
        if (!count) return;
        if (!confirm(`Permanently delete ${count} item(s)? This cannot be undone.`)) return;
        try { saveFiles(files.filter((file) => !file.trashedAt)); refreshTrash(); }
        catch { alert('Could not empty Recycle Bin.'); }
      });
    }

    if (appId === 'system') {
      const set = (id, value) => { const node = windowEl.querySelector(`#${id}`); if (node) node.textContent = value; };
      const refresh = async () => {
        const platform = navigator.userAgentData?.platform || navigator.platform || 'Browser device';
        const browser = navigator.userAgent.match(/(Firefox|Edg|Chrome|Safari)\/?([\d.]*)/i);
        set('device-platform', platform);
        set('device-cpu', `${navigator.hardwareConcurrency || 'Unknown'} logical cores - ${navigator.deviceMemory ? `${navigator.deviceMemory} GB reported RAM` : 'RAM details hidden by browser'}`);
        set('device-display', `${screen.width} × ${screen.height} - ${Math.round((devicePixelRatio || 1) * 100)}% display scale`);
        set('device-language', `${navigator.language || 'Unknown language'} - ${browser ? `${browser[1]} ${browser[2]}` : 'Web browser'}`);
        try {
          const estimate = await navigator.storage?.estimate?.();
          if (estimate) {
            const used = (estimate.usage || 0) / (1024 * 1024);
            const quota = (estimate.quota || 0) / (1024 * 1024);
            set('device-storage', `${used.toFixed(1)} MB used`);
            set('device-storage-detail', quota ? `Browser quota approximately ${quota.toFixed(0)} MB` : 'Quota not reported by this browser');
          } else {
            set('device-storage', 'Not reported');
            set('device-storage-detail', 'This browser does not expose storage estimates');
          }
        } catch {
          set('device-storage', 'Unavailable');
          set('device-storage-detail', 'Storage estimate permission was unavailable');
        }
      };
      windowEl.querySelector('#system-info-refresh')?.addEventListener('click', refresh);
      refresh();
    }

    if (appId === 'taskmanager') {
      const refresh = () => updateSystemMonitor(windowEl);
      windowEl.querySelector('#sys-refresh')?.addEventListener('click', refresh);
      refresh();
    }

    if (appId === 'paint') {
      const cleanup = attachPaint(windowEl);
      const entry = windowRegistry.get(appId);
      if (entry && cleanup) entry.cleanup = cleanup;
    }
    if (appId === 'calendar') attachCalendar(windowEl);
  }

  function updateSystemMonitor(windowEl) {
    const stats = getSystemStats() || {};
    const set = (id, value) => {
      const node = windowEl.querySelector(`#${id}`);
      if (node) node.textContent = value;
    };
    set('sys-heap', stats.jsHeapUsedMb == null ? 'Not exposed' : `${stats.jsHeapUsedMb.toFixed(1)} MB`);
    set('sys-heap-detail', stats.jsHeapTotalMb == null
      ? 'Browser does not expose tab heap metrics'
      : `Allocated heap ${stats.jsHeapTotalMb.toFixed(1)} MB - limit ${stats.jsHeapLimitMb == null ? 'unknown' : `${stats.jsHeapLimitMb.toFixed(0)} MB`}`);
    set('sys-geometry-data', stats.geometryDataMb == null ? '—' : `${stats.geometryDataMb.toFixed(1)} MB`);
    set('sys-meshes', stats.meshObjects ?? '—');
    set('sys-geometries', stats.geometries ?? '—');
    set('sys-textures', stats.textures ?? '—');
    set('sys-drawcalls', stats.drawCalls ?? '—');
    set('sys-triangles', stats.triangles == null ? '—' : Number(stats.triangles).toLocaleString());
    set('sys-chunks', stats.islandChunks ?? '—');
    set('sys-ocean', stats.oceanTiles ?? '—');
    set('sys-scale', stats.pixelRatio == null ? '—' : `${stats.pixelRatio.toFixed(2)}×`);
    set('sys-buffer', stats.drawingBufferEstimateMb == null ? '—' : `${stats.drawingBufferEstimateMb.toFixed(1)} MB`);
    set('sys-python-status', pythonWorker ? 'Loaded' : 'Not loaded');
    set('sys-memory-note', stats.jsHeapUsedMb == null
      ? 'This browser does not expose JavaScript heap size. WebGL counts are reported separately.'
      : 'Heap is JavaScript memory only; geometry data is an estimate. Browser process RAM and GPU driver memory are not exposed here.');
  }

  function attachPaint(windowEl) {
    const canvas = windowEl.querySelector('#paint-canvas');
    const displayContext = canvas?.getContext('2d');
    if (!canvas || !displayContext) return;

    // Keep artwork on a fixed-size offscreen canvas. Resizing the OS window only
    // redraws this artboard into the visible canvas, so no strokes are lost.
    const artboard = document.createElement('canvas');
    artboard.width = 1280;
    artboard.height = 800;
    const ctx = artboard.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.fillStyle = '#fbfaf6';
    ctx.fillRect(0, 0, artboard.width, artboard.height);

    const history = [];
    const redoHistory = [];
    const maxHistory = 7;
    let drawing = false;
    let startPoint = null;
    let snapshot = null;
    let activePointerId = null;

    const toolInput = windowEl.querySelector('#paint-tool');
    const colorInput = windowEl.querySelector('#paint-color');
    const sizeInput = windowEl.querySelector('#paint-size');
    const sizeLabel = windowEl.querySelector('#paint-size-label');
    const fillInput = windowEl.querySelector('#paint-fill');
    const undoButton = windowEl.querySelector('#paint-undo');
    const redoButton = windowEl.querySelector('#paint-redo');
    const statusText = windowEl.querySelector('#paint-status-text');

    const updateHistoryButtons = () => {
      if (undoButton) undoButton.disabled = history.length === 0;
      if (redoButton) redoButton.disabled = redoHistory.length === 0;
    };
    const pushHistory = () => {
      history.push(ctx.getImageData(0, 0, artboard.width, artboard.height));
      if (history.length > maxHistory) history.shift();
      redoHistory.length = 0;
      updateHistoryButtons();
    };
    const restoreImage = (imageData) => {
      ctx.putImageData(imageData, 0, 0);
      renderDisplay();
    };
    const renderDisplay = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = Math.max(1, Math.round(rect.width * ratio));
      const height = Math.max(1, Math.round(rect.height * ratio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      displayContext.setTransform(1, 0, 0, 1, 0, 0);
      displayContext.fillStyle = '#d7ddd8';
      displayContext.fillRect(0, 0, width, height);
      displayContext.drawImage(artboard, 0, 0, width, height);
    };
    const getPoint = (event) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: Math.max(0, Math.min(artboard.width, (event.clientX - rect.left) / rect.width * artboard.width)),
        y: Math.max(0, Math.min(artboard.height, (event.clientY - rect.top) / rect.height * artboard.height))
      };
    };
    const getBrushSize = () => {
      const rect = canvas.getBoundingClientRect();
      const displaySize = Number(sizeInput?.value || 5);
      return displaySize * (artboard.width / Math.max(1, rect.width));
    };
    const drawShape = (from, to) => {
      const tool = toolInput?.value || 'pen';
      const fill = Boolean(fillInput?.checked);
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = colorInput?.value || '#243c46';
      ctx.fillStyle = colorInput?.value || '#243c46';
      ctx.lineWidth = getBrushSize();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (tool === 'line') {
        ctx.moveTo(from.x, from.y);
        ctx.lineTo(to.x, to.y);
        ctx.stroke();
      } else if (tool === 'rectangle') {
        const x = Math.min(from.x, to.x), y = Math.min(from.y, to.y);
        const width = Math.abs(to.x - from.x), height = Math.abs(to.y - from.y);
        if (fill) ctx.fillRect(x, y, width, height);
        else ctx.strokeRect(x, y, width, height);
      } else if (tool === 'ellipse') {
        const rx = Math.abs(to.x - from.x) / 2;
        const ry = Math.abs(to.y - from.y) / 2;
        ctx.ellipse((from.x + to.x) / 2, (from.y + to.y) / 2, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
        if (fill) ctx.fill(); else ctx.stroke();
      }
      ctx.restore();
    };

    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(renderDisplay) : null;
    resizeObserver?.observe(canvas);
    requestAnimationFrame(renderDisplay);

    sizeInput?.addEventListener('input', () => {
      if (sizeLabel) sizeLabel.textContent = `${sizeInput.value} px`;
    });
    windowEl.querySelectorAll('[data-paint-color]').forEach((button) => {
      button.addEventListener('click', () => {
        if (colorInput) colorInput.value = button.dataset.paintColor;
        windowEl.querySelectorAll('[data-paint-color]').forEach((item) => item.classList.toggle('selected', item === button));
      });
    });

    canvas.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 && event.pointerType === 'mouse') return;
      event.preventDefault();
      pushHistory();
      drawing = true;
      activePointerId = event.pointerId;
      canvas.setPointerCapture?.(event.pointerId);
      startPoint = getPoint(event);
      snapshot = ctx.getImageData(0, 0, artboard.width, artboard.height);
      const tool = toolInput?.value || 'pen';
      if (tool === 'pen' || tool === 'marker' || tool === 'eraser') {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = tool === 'eraser' ? '#fbfaf6' : (colorInput?.value || '#243c46');
        ctx.globalAlpha = tool === 'marker' ? 0.42 : 1;
        ctx.lineWidth = getBrushSize() * (tool === 'marker' ? 2.6 : 1);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(startPoint.x, startPoint.y);
        ctx.lineTo(startPoint.x + 0.01, startPoint.y + 0.01);
        ctx.stroke();
        ctx.restore();
        renderDisplay();
      }
    });

    canvas.addEventListener('pointermove', (event) => {
      if (!drawing || event.pointerId !== activePointerId) return;
      const point = getPoint(event);
      const tool = toolInput?.value || 'pen';
      if (tool === 'pen' || tool === 'marker' || tool === 'eraser') {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = tool === 'eraser' ? '#fbfaf6' : (colorInput?.value || '#243c46');
        ctx.globalAlpha = tool === 'marker' ? 0.42 : 1;
        ctx.lineWidth = getBrushSize() * (tool === 'marker' ? 2.6 : 1);
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(startPoint.x, startPoint.y);
        ctx.lineTo(point.x, point.y);
        ctx.stroke();
        ctx.restore();
        startPoint = point;
      } else if (snapshot) {
        ctx.putImageData(snapshot, 0, 0);
        drawShape(startPoint, point);
      }
      renderDisplay();
    });

    const stopDrawing = (event) => {
      if (!drawing || (event && event.pointerId !== activePointerId)) return;
      if (event && snapshot && ['line', 'rectangle', 'ellipse'].includes(toolInput?.value)) {
        ctx.putImageData(snapshot, 0, 0);
        drawShape(startPoint, getPoint(event));
      }
      drawing = false;
      activePointerId = null;
      snapshot = null;
      renderDisplay();
      updateHistoryButtons();
    };
    canvas.addEventListener('pointerup', stopDrawing);
    canvas.addEventListener('pointercancel', stopDrawing);
    canvas.addEventListener('lostpointercapture', () => { if (drawing) stopDrawing(); });

    undoButton?.addEventListener('click', () => {
      if (!history.length) return;
      redoHistory.push(ctx.getImageData(0, 0, artboard.width, artboard.height));
      restoreImage(history.pop());
      updateHistoryButtons();
    });
    redoButton?.addEventListener('click', () => {
      if (!redoHistory.length) return;
      history.push(ctx.getImageData(0, 0, artboard.width, artboard.height));
      if (history.length > maxHistory) history.shift();
      restoreImage(redoHistory.pop());
      updateHistoryButtons();
    });
    windowEl.querySelector('#paint-clear')?.addEventListener('click', () => {
      pushHistory();
      ctx.fillStyle = '#fbfaf6';
      ctx.fillRect(0, 0, artboard.width, artboard.height);
      renderDisplay();
      if (statusText) statusText.textContent = 'Canvas cleared';
    });
    windowEl.querySelector('#paint-save')?.addEventListener('click', () => {
      const link = document.createElement('a');
      link.download = 'fjording-sim-sketch.png';
      link.href = artboard.toDataURL('image/png');
      link.click();
      if (statusText) statusText.textContent = 'PNG exported - 1280 × 800';
    });

    updateHistoryButtons();
    return () => resizeObserver?.disconnect();
  }

  function attachCalendar(windowEl) {
    const monthNode = windowEl.querySelector('#calendar-month');
    const daysNode = windowEl.querySelector('#calendar-days');
    let shown = new Date();
    shown.setDate(1);
    const render = () => {
      if (!monthNode || !daysNode) return;
      monthNode.textContent = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(shown);
      daysNode.replaceChildren();
      const firstDay = new Date(shown.getFullYear(), shown.getMonth(), 1);
      const offset = (firstDay.getDay() + 6) % 7;
      const daysInMonth = new Date(shown.getFullYear(), shown.getMonth() + 1, 0).getDate();
      const today = new Date();
      for (let i = 0; i < offset; i++) {
        const blank = document.createElement('span');
        blank.className = 'calendar-empty';
        daysNode.append(blank);
      }
      for (let day = 1; day <= daysInMonth; day++) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'calendar-day';
        button.textContent = String(day);
        if (day === today.getDate() && shown.getMonth() === today.getMonth() && shown.getFullYear() === today.getFullYear()) button.classList.add('today');
        button.addEventListener('click', () => {
          daysNode.querySelectorAll('.selected').forEach((node) => node.classList.remove('selected'));
          button.classList.add('selected');
        });
        daysNode.append(button);
      }
    };
    windowEl.querySelector('#calendar-prev')?.addEventListener('click', () => { shown.setMonth(shown.getMonth() - 1); render(); });
    windowEl.querySelector('#calendar-next')?.addEventListener('click', () => { shown.setMonth(shown.getMonth() + 1); render(); });
    render();
  }

  function attachCalculator(windowEl) {
    const display = windowEl.querySelector('#calculator-display');
    let current = '0';
    let stored = null;
    let operator = null;
    let replaceCurrent = false;
    const render = () => { display.textContent = current; };
    windowEl.querySelector('.calculator-grid')?.addEventListener('click', (event) => {
      const button = event.target.closest('[data-calc-key]');
      if (!button) return;
      const key = button.dataset.calcKey;
      if (key === 'C') { current = '0'; stored = null; operator = null; replaceCurrent = false; }
      else if (key === '⌫') current = current.length > 1 ? current.slice(0, -1) : '0';
      else if (['+','−','×','÷'].includes(key)) { stored = Number(current); operator = key; replaceCurrent = true; }
      else if (key === '=') {
        if (operator && stored !== null) {
          const right = Number(current);
          const result = operator === '+' ? stored + right : operator === '−' ? stored - right : operator === '×' ? stored * right : (right === 0 ? NaN : stored / right);
          current = Number.isFinite(result) ? String(Number(result.toFixed(8))) : 'Error';
          stored = null; operator = null; replaceCurrent = true;
        }
      } else if (key === '.') {
        if (replaceCurrent) { current = '0'; replaceCurrent = false; }
        if (!current.includes('.')) current += '.';
      } else {
        if (current === '0' || replaceCurrent || current === 'Error') current = key;
        else if (current.length < 14) current += key;
        replaceCurrent = false;
      }
      render();
    });
  }


  function openApp(appId) {
    if (!APP_INFO[appId]) return;
    closeStartMenu();
    closeQuickPanel();
    if (desktopContextMenu) desktopContextMenu.hidden = true;
    const existing = windowRegistry.get(appId);
    if (existing) {
      restoreWindow(existing.element);
      focusWindow(existing.element);
      existing.element._refreshApp?.();
      return;
    }
    makeWindow(appId);
  }

  // Desktop shortcuts and Start menu both open the same application windows.
  shortcuts?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-open-app]');
    if (button) openApp(button.dataset.openApp);
  });
  desktopShell?.addEventListener('contextmenu', (event) => {
    if (event.target.closest('.os-window, .desktop-topbar, .legacy-topbar, .desktop-taskbar, #desktop-start-menu, #quick-settings-panel')) return;
    event.preventDefault();
    closeStartMenu();
    closeQuickPanel();
    if (!desktopContextMenu) return;
    const width = 218;
    const height = 178;
    desktopContextMenu.style.left = `${Math.max(8, Math.min(event.clientX, innerWidth - width - 8))}px`;
    desktopContextMenu.style.top = `${Math.max(55, Math.min(event.clientY, innerHeight - height - 70))}px`;
    desktopContextMenu.hidden = false;
  });
  desktopContextMenu?.addEventListener('click', (event) => {
    const action = event.target.closest('[data-context-action]');
    const appButton = event.target.closest('[data-open-app]');
    desktopContextMenu.hidden = true;
    if (action?.dataset.contextAction === 'refresh') {
      updateClock();
      updateQuickSettings();
      return;
    }
    if (appButton) openApp(appButton.dataset.openApp);
  });
  startMenu?.addEventListener('click', (event) => {
    const action = event.target.closest('[data-system-action]');
    if (action?.dataset.systemAction === 'lock') { lockComputer(); return; }
    const button = event.target.closest('[data-open-app]');
    if (button) openApp(button.dataset.openApp);
  });
  document.querySelector('#taskbar-start-button')?.addEventListener('click', toggleStartMenu);
  const restoreDesktopButton = document.querySelector('#desktop-restore-button');
  document.querySelector('#legacy-desktop-minimize')?.addEventListener('click', () => {
    windowRegistry.forEach((entry) => minimizeWindow(entry.element, entry.taskButton));
    desktopShell?.classList.add('legacy-minimized');
    if (restoreDesktopButton) restoreDesktopButton.hidden = false;
  });
  restoreDesktopButton?.addEventListener('click', () => {
    desktopShell?.classList.remove('legacy-minimized');
    restoreDesktopButton.hidden = true;
  });
  document.querySelector('#legacy-desktop-maximize')?.addEventListener('click', () => {
    desktopShell?.classList.toggle('legacy-restored');
    const button = document.querySelector('#legacy-desktop-maximize');
    if (button) button.textContent = desktopShell?.classList.contains('legacy-restored') ? '▣' : '□';
  });
  document.querySelector('#legacy-desktop-close')?.addEventListener('click', () => {
    closeStartMenu();
    if (activePythonRun) activePythonRun.cancel();
    stopPythonWorker();
    onExit?.();
  });
  document.querySelector('#desktop-clock-close')?.addEventListener('click', () => {
    const clockWidget = document.querySelector('.desktop-welcome-widget');
    if (clockWidget) clockWidget.hidden = true;
  });
  document.querySelector('#taskbar-quick-button')?.addEventListener('click', () => {
    closeStartMenu();
    if (quickPanel) quickPanel.hidden = !quickPanel.hidden;
    syncPanelBackdrop();
    updateQuickSettings();
  });
  panelBackdrop?.addEventListener('click', () => { closeStartMenu(); closeQuickPanel(); });
  document.querySelector('#quick-theme-button')?.addEventListener('click', () => {
    const light = overlay?.classList.toggle('nord-light') ?? false;
    try { localStorage.setItem(STORAGE_KEYS.theme, light ? 'light' : 'dark'); } catch { /* keep the session setting */ }
    updateQuickSettings();
  });
  document.querySelector('#quick-night-button')?.addEventListener('click', () => {
    const enabled = overlay?.classList.toggle('nord-night-light') ?? false;
    try { localStorage.setItem(STORAGE_KEYS.nightLight, enabled ? '1' : '0'); } catch { /* session-only setting */ }
    updateQuickSettings();
  });
  document.querySelector('#quick-memory-button')?.addEventListener('click', () => {
    const current = readStorage(STORAGE_KEYS.renderScale, 'balanced');
    const preset = current === 'memorySaver' ? 'performance' : 'memorySaver';
    try { localStorage.setItem(STORAGE_KEYS.renderScale, preset); } catch { /* session setting */ }
    window.dispatchEvent(new CustomEvent('nord:render-scale-change', { detail: { preset } }));
    const scaleSelect = document.querySelector('#render-scale-select');
    if (scaleSelect) scaleSelect.value = preset;
    updateQuickSettings();
  });
  document.querySelector('#quick-brightness-slider')?.addEventListener('input', (event) => {
    const value = Number(event.target.value) || 100;
    overlay?.style.setProperty('--nord-brightness', String(value / 100));
    try { localStorage.setItem(STORAGE_KEYS.brightness, String(value / 100)); } catch { /* session-only setting */ }
    const label = document.querySelector('#brightness-value');
    if (label) label.textContent = `${value}%`;
  });
  document.querySelector('#quick-open-settings')?.addEventListener('click', () => { closeQuickPanel(); openApp('settings'); });
  document.querySelector('#unlock-computer-button')?.addEventListener('click', unlockComputer);
  startSearch?.addEventListener('input', () => filterStartApps(startSearch.value));
  document.addEventListener('pointerdown', (event) => {
    if (desktopContextMenu && !desktopContextMenu.hidden && !event.target.closest('#desktop-context-menu')) desktopContextMenu.hidden = true;
    if (!startMenu || startMenu.hidden) return;
    if (event.target.closest('#desktop-start-menu, #desktop-start-button, #taskbar-start-button')) return;
    closeStartMenu();
  });
  document.addEventListener('pointerdown', (event) => {
    if (!quickPanel || quickPanel.hidden) return;
    if (event.target.closest('#quick-settings-panel, #taskbar-quick-button')) return;
    closeQuickPanel();
  });

  // Window chrome: focus, drag, minimize, maximize and close.
  windowsRoot?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-window-action]');
    if (!button) return;
    const windowEl = button.closest('.os-window');
    const appId = windowEl?.dataset.app;
    if (!windowEl || !appId) return;
    const action = button.dataset.windowAction;
    if (action === 'minimize') {
      minimizeWindow(windowEl, windowRegistry.get(appId)?.taskButton);
    }
    if (action === 'maximize') windowEl.classList.toggle('maximized');
    if (action === 'close') {
      clearTimeout(windowEl._minimizeTimer);
      clearTimeout(windowEl._closeTimer);
      clearTimeout(windowEl._restoreTimer);
      windowEl.classList.remove('window-restoring', 'window-minimizing');
      windowEl.classList.add('window-closing');
      windowEl._closeTimer = window.setTimeout(() => {
        if (!windowEl.classList.contains('window-closing')) return;
        windowRegistry.get(appId)?.cleanup?.();
        if (appId === 'code') {
          if (activePythonRun) activePythonRun.cancel();
          stopPythonWorker();
        }
        windowEl.remove();
        windowRegistry.delete(appId);
        taskbarApps?.querySelector(`[data-task-app="${appId}"]`)?.remove();
      }, 170);
    }
  });

  windowsRoot?.addEventListener('pointerdown', (event) => {
    const handle = event.target.closest('[data-window-drag-handle]');
    const windowEl = handle?.closest('.os-window');
    if (!handle || !windowEl || event.target.closest('button, input, select, textarea') || windowEl.classList.contains('maximized')) return;
    event.preventDefault();
    const rootRect = windowsRoot.getBoundingClientRect();
    const rect = windowEl.getBoundingClientRect();
    // Convert the initial percentage-based position to the same pixel
    // coordinate space used by subsequent pointer movement. This prevents a
    // first-frame jump when the window is grabbed.
    const startLeft = rect.left - rootRect.left;
    const startTop = rect.top - rootRect.top;
    windowEl.style.left = `${startLeft}px`;
    windowEl.style.top = `${startTop}px`;
    windowEl.style.right = 'auto';
    windowEl.style.bottom = 'auto';
    activeDrag = {
      windowEl,
      pointerId: event.pointerId,
      pointerStartX: event.clientX,
      pointerStartY: event.clientY,
      windowStartLeft: startLeft,
      windowStartTop: startTop
    };
    try { windowEl.setPointerCapture(event.pointerId); } catch { /* pointer capture is optional */ }
    focusWindow(windowEl);
  });
  windowsRoot?.addEventListener('pointermove', (event) => {
    if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;
    const rootRect = windowsRoot.getBoundingClientRect();
    const maxLeft = Math.max(0, rootRect.width - 180);
    const maxTop = Math.max(0, rootRect.height - 42);
    const left = Math.min(maxLeft, Math.max(0, activeDrag.windowStartLeft + event.clientX - activeDrag.pointerStartX));
    const top = Math.min(maxTop, Math.max(0, activeDrag.windowStartTop + event.clientY - activeDrag.pointerStartY));
    activeDrag.windowEl.style.left = `${left}px`;
    activeDrag.windowEl.style.top = `${top}px`;
  });
  const endDrag = (event) => {
    if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;
    const draggedWindow = activeDrag.windowEl;
    activeDrag = null;
    if (draggedWindow.hasPointerCapture?.(event.pointerId)) draggedWindow.releasePointerCapture(event.pointerId);
  };
  windowsRoot?.addEventListener('pointerup', endDrag);
  windowsRoot?.addEventListener('pointercancel', endDrag);

  document.addEventListener('keydown', (event) => {
    if (!overlay?.classList.contains('screen-active')) return;
    const key = event.key.toLowerCase();
    const customShortcut = (event.ctrlKey || event.metaKey) && event.altKey;
    if (isLocked) {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); unlockComputer(); }
      return;
    }
    if (customShortcut && key === 'l') {
      event.preventDefault();
      lockComputer();
      return;
    }
    if (customShortcut && key === 'm') {
      event.preventDefault();
      openApp('taskmanager');
      return;
    }
    if (customShortcut && key === 'n') {
      event.preventDefault();
      openApp('notes');
      return;
    }
    if (customShortcut && key === 'i') {
      event.preventDefault();
      openApp('system');
      return;
    }
    if ((event.ctrlKey || event.metaKey) && key === 'escape') {
      event.preventDefault();
      toggleStartMenu();
    }
  });
  document.addEventListener('nord:session-exit', () => {
    unlockComputer();
    closeStartMenu();
    closeQuickPanel();
    if (activePythonRun) activePythonRun.cancel();
    stopPythonWorker();
  });

  document.querySelector('#computer-exit-button')?.addEventListener('click', () => {
    closeStartMenu();
    if (activePythonRun) activePythonRun.cancel();
    stopPythonWorker();
    onExit?.();
  });

  // Restore the last selected desktop theme.
  if (readStorage(STORAGE_KEYS.theme, 'dark') === 'light') overlay?.classList.add('nord-light');
  if (readStorage(STORAGE_KEYS.nightLight, '0') === '1') overlay?.classList.add('nord-night-light');
  const savedBrightness = Number(readStorage(STORAGE_KEYS.brightness, '1'));
  overlay?.style.setProperty('--nord-brightness', String(Number.isFinite(savedBrightness) ? Math.min(1, Math.max(.65, savedBrightness)) : 1));
  applyWallpaper(selectedWallpaper, false);

  function updateClock() {
    if (!overlay?.classList.contains('screen-active')) return;
    const now = new Date();
    const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(now);
    const date = new Intl.DateTimeFormat(undefined, { day: '2-digit', month: 'short', year: 'numeric' }).format(now);
    const fullDate = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long' }).format(now);
    const clock = document.querySelector('#desktop-clock');
    const dateNode = document.querySelector('#desktop-date');
    const largeClock = document.querySelector('#desktop-clock-large');
    const largeDate = document.querySelector('#desktop-date-large');
    const legacyClock = document.querySelector('#legacy-topbar-clock');
    const legacyDate = document.querySelector('#legacy-topbar-date');
    const lockClock = document.querySelector('#lock-screen-clock');
    const lockDate = document.querySelector('#lock-screen-date');
    if (lockClock) lockClock.textContent = time;
    if (lockDate) lockDate.textContent = fullDate;
    if (clock) clock.textContent = time;
    if (dateNode) dateNode.textContent = date;
    if (largeClock) largeClock.textContent = time;
    if (largeDate) largeDate.textContent = fullDate;
    if (legacyClock) legacyClock.textContent = time;
    if (legacyDate) legacyDate.textContent = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: '2-digit', month: 'short' }).format(now);
  }
  updateQuickSettings();
  updateClock();
  window.setInterval(() => {
    updateClock();
    if (!overlay?.classList.contains('screen-active')) return;
    const entry = windowRegistry.get('taskmanager');
    if (entry && !entry.element.hidden) updateSystemMonitor(entry.element);
  }, 1000);
}
