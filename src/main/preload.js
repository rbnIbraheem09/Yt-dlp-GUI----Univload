const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,

  // ── Download ──────────────────────────────────────────────────────────────
  startDownload:  (opts) => ipcRenderer.send('start-download', opts),
  cancelDownload: ()     => ipcRenderer.send('cancel-download'),

  onProgress: (cb) => ipcRenderer.on('download-progress', (_, d)   => cb(d)),
  onLog:      (cb) => ipcRenderer.on('download-log',      (_, l)   => cb(l)),
  onStatus:   (cb) => ipcRenderer.on('download-status',   (_, s)   => cb(s)),
  onComplete: (cb) => ipcRenderer.on('download-complete', ()       => cb()),
  onError:    (cb) => ipcRenderer.on('download-error',    (_, e)   => cb(e)),

  removeListeners: (ch) => ipcRenderer.removeAllListeners(ch),

  // ── Output folder ─────────────────────────────────────────────────────────
  getOutputDir: ()    => ipcRenderer.invoke('get-output-dir'),
  pickFolder:   ()    => ipcRenderer.invoke('pick-folder'),

  // ── Default format ────────────────────────────────────────────────────────
  getDefaultFormat: ()    => ipcRenderer.invoke('get-default-format'),
  setDefaultFormat: (fmt) => ipcRenderer.invoke('set-default-format', fmt),

  // ── Video info ────────────────────────────────────────────────────────────
  fetchVideoInfo: (url) => ipcRenderer.invoke('fetch-video-info', url),

  // ── Dependency & version checks ───────────────────────────────────────────
  checkDependencies: () => ipcRenderer.invoke('check-deps'),
  getVersions:       () => ipcRenderer.invoke('get-versions'),

  // ── Self-update ───────────────────────────────────────────────────────────
  runUpdate:       ()    => ipcRenderer.send('run-update'),
  onUpdateLog:     (cb)  => ipcRenderer.on('update-log',      (_, l) => cb(l)),
  onUpdateComplete:(cb)  => ipcRenderer.on('update-complete', ()     => cb()),
  onUpdateError:   (cb)  => ipcRenderer.on('update-error',    (_, e) => cb(e)),

  // ── History ───────────────────────────────────────────────────────────────
  getHistory:       ()       => ipcRenderer.invoke('get-history'),
  clearHistory:     ()       => ipcRenderer.invoke('clear-history'),
  revealInFinder:   (p)      => ipcRenderer.invoke('reveal-in-finder', p),
  onHistoryUpdated: (cb)     => ipcRenderer.on('history-updated', () => cb()),

  // ── Shell / navigation ────────────────────────────────────────────────────
  openExternal:        (url) => ipcRenderer.invoke('open-external', url),
  showDownloadsFolder: ()    => ipcRenderer.invoke('show-downloads-folder'),

  // ── Menu events (Main → Renderer) ─────────────────────────────────────────
  onMenuOpenSettings: (cb) => ipcRenderer.on('menu-open-settings', () => cb()),
  onMenuDownloadNew:  (cb) => ipcRenderer.on('menu-download-new',  () => cb()),

  // ── Supported sites ───────────────────────────────────────────────────────
  getSupportedSites: () => ipcRenderer.invoke('get-supported-sites'),

  // ── Onboarding ────────────────────────────────────────────────────────────
  checkOnboarding:    ()   => ipcRenderer.invoke('check-onboarding'),
  completeOnboarding: ()   => ipcRenderer.invoke('complete-onboarding'),
  startInstall:       ()   => ipcRenderer.send('start-install'),
  onInstallStatus:    (cb) => ipcRenderer.on('install-status', (_, d) => cb(d)),
})
