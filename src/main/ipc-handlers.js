const { ipcMain, dialog, shell, app } = require('electron')
const path = require('path')
const fs   = require('fs')
const os   = require('os')
const store = require('./store')
const { startDownload, checkDependencies, fetchVideoInfo, getVersions, runUpdate } = require('./downloader')

let activeProcess    = null
let activeUpdateProc = null

// Track the output file path and download metadata across the current download
let currentMeta        = null   // { url, formatId, title }
let currentDestination = null   // parsed from "[download] Destination: /path/file.ext"

function saveToHistory(outputDir) {
  if (!currentMeta) return
  const title = currentMeta.title
    || (currentDestination ? path.basename(currentDestination) : 'Unknown')
  const entry = {
    id:         Date.now(),
    title,
    url:        currentMeta.url,
    formatId:   currentMeta.formatId,
    outputPath: currentDestination || outputDir,
    timestamp:  new Date().toISOString(),
  }
  const history = store.get('downloadHistory', [])
  store.set('downloadHistory', [entry, ...history].slice(0, 100))  // keep last 100
}

function registerHandlers(mainWindow) {

  // ── Download ──────────────────────────────────────────────────────────────

  ipcMain.on('start-download', (event, { url, formatId, outputDir, title }) => {
    if (activeProcess) {
      try { activeProcess.kill() } catch (_) {}
      activeProcess = null
    }

    // Reset per-download tracking
    currentMeta        = { url, formatId, title: title || null }
    currentDestination = null
    const resolvedDir  = outputDir || path.join(os.homedir(), 'Downloads')

    activeProcess = startDownload(
      { url, formatId, outputDir: resolvedDir },
      {
        onProgress: (data) => mainWindow.webContents.send('download-progress', data),
        onStatus:   (s)    => mainWindow.webContents.send('download-status', s),

        onLog: (line) => {
          mainWindow.webContents.send('download-log', line)
          // Capture the output file path from yt-dlp's Destination line
          const m = line.match(/\[download\] Destination:\s*(.+)/)
          if (m) currentDestination = m[1].trim()
          // Also catch the merge destination
          const mm = line.match(/\[Merger\] Merging formats into "(.+)"/)
          if (mm) currentDestination = mm[1].trim()
        },

        onComplete: () => {
          saveToHistory(resolvedDir)
          mainWindow.webContents.send('download-complete')
          mainWindow.webContents.send('history-updated')
          activeProcess = null
          currentMeta   = null
        },
        onError: (err) => {
          mainWindow.webContents.send('download-error', err)
          activeProcess = null
          currentMeta   = null
        },
      }
    )
  })

  ipcMain.on('cancel-download', () => {
    if (activeProcess) {
      try { activeProcess.kill() } catch (_) {}
      activeProcess = null
    }
    currentMeta = null
  })

  // ── Output folder ─────────────────────────────────────────────────────────

  ipcMain.handle('get-output-dir', () =>
    store.get('outputDir', path.join(os.homedir(), 'Downloads'))
  )

  ipcMain.handle('pick-folder', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory', 'createDirectory'],
      title: 'Choose where to save downloads',
    })
    if (!result.canceled && result.filePaths.length > 0) {
      const folder = result.filePaths[0]
      store.set('outputDir', folder)
      return folder
    }
    return null
  })

  // ── Default format ────────────────────────────────────────────────────────

  ipcMain.handle('get-default-format', () =>
    store.get('defaultFormat', 'mp4-best')
  )

  ipcMain.handle('set-default-format', (_, fmt) => {
    store.set('defaultFormat', fmt)
  })

  // ── Video info preview ────────────────────────────────────────────────────

  ipcMain.handle('fetch-video-info', async (_, url) => fetchVideoInfo(url))

  // ── Dependency check ──────────────────────────────────────────────────────

  ipcMain.handle('check-deps', async () => checkDependencies())

  // ── Version info ──────────────────────────────────────────────────────────

  ipcMain.handle('get-versions', async () => {
    const versions = await getVersions()
    return {
      ...versions,
      appVersion:      app.getVersion(),
      electronVersion: process.versions.electron,
      nodeVersion:     process.versions.node,
    }
  })

  // ── Self-update ───────────────────────────────────────────────────────────

  ipcMain.on('run-update', () => {
    if (activeUpdateProc) return   // already running

    activeUpdateProc = runUpdate({
      onLog:      (line) => mainWindow.webContents.send('update-log', line),
      onComplete: ()     => { mainWindow.webContents.send('update-complete'); activeUpdateProc = null },
      onError:    (err)  => { mainWindow.webContents.send('update-error', err); activeUpdateProc = null },
    })
  })

  // ── Download history ──────────────────────────────────────────────────────

  ipcMain.handle('get-history', () => store.get('downloadHistory', []))

  ipcMain.handle('clear-history', () => {
    store.set('downloadHistory', [])
  })

  ipcMain.handle('reveal-in-finder', (_, filePath) => {
    if (!filePath) return
    try {
      const stat = fs.statSync(filePath)
      if (stat.isDirectory()) {
        // outputPath was a directory (file destination wasn't captured) — open it
        shell.openPath(filePath)
      } else {
        // It's a file — highlight it in a Finder window
        shell.showItemInFolder(filePath)
      }
    } catch {
      // File no longer exists at stored path; open nearest existing ancestor
      const dir = path.dirname(filePath)
      shell.openPath(fs.existsSync(dir) ? dir : os.homedir())
    }
  })

  // ── Shell ─────────────────────────────────────────────────────────────────

  ipcMain.handle('open-external', (_, url) => shell.openExternal(url))

  ipcMain.handle('show-downloads-folder', () => {
    const dir = store.get('outputDir', path.join(os.homedir(), 'Downloads'))
    shell.openPath(dir)
  })
}

module.exports = { registerHandlers }
