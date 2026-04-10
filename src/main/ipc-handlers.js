const { ipcMain, dialog, shell, app, BrowserWindow } = require('electron')
const { spawn, exec } = require('child_process')
const path = require('path')
const fs   = require('fs')
const os   = require('os')
const store = require('./store')
const { startDownload, checkDependencies, fetchVideoInfo, getVersions, runUpdate } = require('./downloader')

// ── Extended PATH (same as downloader.js so tools are found after install) ────
const spawnEnv = {
  ...process.env,
  PATH: [
    process.env.PATH,
    '/usr/local/bin',
    '/opt/homebrew/bin',
    '/opt/homebrew/sbin',
  ].filter(Boolean).join(':'),
}

// ── Installer helpers ─────────────────────────────────────────────────────────

function checkCommand(cmd) {
  return new Promise(resolve => exec(cmd, { env: spawnEnv }, err => resolve(!err)))
}

// Runs a command, streaming stdout/stderr lines to `onLine`, resolves on exit.
function runInstallCommand(bin, args, onLine) {
  return new Promise((resolve, reject) => {
    const proc = spawn(bin, args, { env: spawnEnv, shell: false })
    const handle = (d) => String(d).split('\n').forEach(l => l.trim() && onLine(l.trim()))
    proc.stdout.on('data', handle)
    proc.stderr.on('data', handle)
    proc.on('close', code => code === 0 ? resolve() : reject(new Error(`Exit ${code}`)))
    proc.on('error', reject)
  })
}

// PowerShell helper for Windows
function runPowerShell(args, onLine) {
  return runInstallCommand('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ...args], onLine)
}

let activeProcess    = null
let activeUpdateProc = null

// Track the output file path and download metadata across the current download
let currentMeta        = null   // { url, formatId, title }
let currentDestination = null   // parsed from "[download] Destination: /path/file.ext"

// Always sends to whichever window is currently open — safe across window reopen
function send(channel, ...args) {
  const win = BrowserWindow.getAllWindows()[0]
  if (win) win.webContents.send(channel, ...args)
}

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

function registerHandlers() {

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
        onProgress: (data) => send('download-progress', data),
        onStatus:   (s)    => send('download-status', s),

        onLog: (line) => {
          send('download-log', line)
          // Capture the output file path from yt-dlp's Destination line
          const m = line.match(/\[download\] Destination:\s*(.+)/)
          if (m) currentDestination = m[1].trim()
          // Also catch the merge destination
          const mm = line.match(/\[Merger\] Merging formats into "(.+)"/)
          if (mm) currentDestination = mm[1].trim()
        },

        onComplete: () => {
          saveToHistory(resolvedDir)
          send('download-complete')
          send('history-updated')
          activeProcess = null
          currentMeta   = null
        },
        onError: (err) => {
          send('download-error', err)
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
    const win = BrowserWindow.getAllWindows()[0]
    const result = await dialog.showOpenDialog(win, {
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
      onLog:      (line) => send('update-log', line),
      onComplete: ()     => { send('update-complete'); activeUpdateProc = null },
      onError:    (err)  => { send('update-error', err); activeUpdateProc = null },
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
        shell.openPath(filePath)
      } else {
        shell.showItemInFolder(filePath)
      }
    } catch {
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

  // ── Supported sites ───────────────────────────────────────────────────────

  ipcMain.handle('get-supported-sites', () => {
    return new Promise(resolve => {
      exec('yt-dlp --list-extractors', { env: spawnEnv, maxBuffer: 4 * 1024 * 1024 }, (err, stdout) => {
        if (!err && stdout.trim()) {
          const sites = stdout
            .split('\n')
            .map(l => l.trim())
            .filter(Boolean)
            .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
          return resolve(sites)
        }
        // Fallback: read bundled markdown file
        const mdPath = app.isPackaged
          ? path.join(process.resourcesPath, 'app', 'dist', 'renderer', 'supportedsites.md')
          : path.join(__dirname, '../../src/renderer/public/supportedsites.md')
        try {
          const md = fs.readFileSync(mdPath, 'utf8')
          const sites = md
            .split('\n')
            .filter(l => /^ - \*\*/.test(l))
            .map(l => {
              // Extract the bold site name: " - **SiteName**: description..."
              const m = l.match(/^ - \*\*([^*]+)\*\*/)
              return m ? m[1].trim() : null
            })
            .filter(Boolean)
            .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
          resolve(sites)
        } catch {
          resolve([])
        }
      })
    })
  })

  // ── Onboarding ────────────────────────────────────────────────────────────

  ipcMain.handle('check-onboarding', () => store.get('onboardingComplete', false))

  ipcMain.handle('complete-onboarding', () => store.set('onboardingComplete', true))

  // ── Auto-installer ────────────────────────────────────────────────────────
  // Streams { tool, status, message } events back to the renderer.
  // tool: 'homebrew' | 'yt-dlp' | 'ffmpeg'
  // status: 'installing' | 'done' | 'error'

  ipcMain.on('start-install', async () => {
    const platform = process.platform

    function statusEvent(tool, status, message = '') {
      send('install-status', { tool, status, message })
    }

    try {
      if (platform === 'darwin') {

        // 1. Homebrew
        const brewOk = await checkCommand('which brew')
        if (!brewOk) {
          statusEvent('homebrew', 'installing', 'Installing Homebrew… this may take a few minutes.')
          try {
            await runInstallCommand('/bin/bash', [
              '-c',
              'curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh | bash',
            ], (line) => statusEvent('homebrew', 'installing', line))
          } catch (e) {
            statusEvent('homebrew', 'error', 'Homebrew installation failed. Install it from brew.sh then try again.')
            return
          }
        }

        // 2. yt-dlp
        const ytdlpOk = await checkCommand('yt-dlp --version')
        if (!ytdlpOk) {
          statusEvent('yt-dlp', 'installing', 'Installing yt-dlp via Homebrew…')
          try {
            await runInstallCommand('brew', ['install', 'yt-dlp'],
              (line) => statusEvent('yt-dlp', 'installing', line))
            statusEvent('yt-dlp', 'done', '')
          } catch (e) {
            statusEvent('yt-dlp', 'error', 'Installation failed.')
            return
          }
        } else {
          statusEvent('yt-dlp', 'done', '')
        }

        // 3. ffmpeg
        const ffmpegOk = await checkCommand('ffmpeg -version')
        if (!ffmpegOk) {
          statusEvent('ffmpeg', 'installing', 'Installing ffmpeg via Homebrew…')
          try {
            await runInstallCommand('brew', ['install', 'ffmpeg'],
              (line) => statusEvent('ffmpeg', 'installing', line))
            statusEvent('ffmpeg', 'done', '')
          } catch (e) {
            statusEvent('ffmpeg', 'error', 'Installation failed.')
            return
          }
        } else {
          statusEvent('ffmpeg', 'done', '')
        }

      } else if (platform === 'win32') {

        // yt-dlp via winget
        const ytdlpOk = await checkCommand('yt-dlp --version')
        if (!ytdlpOk) {
          statusEvent('yt-dlp', 'installing', 'Installing yt-dlp via winget…')
          try {
            await runPowerShell([
              'winget install yt-dlp.yt-dlp --silent --accept-package-agreements --accept-source-agreements'
            ], (line) => statusEvent('yt-dlp', 'installing', line))
            statusEvent('yt-dlp', 'done', '')
          } catch (e) {
            statusEvent('yt-dlp', 'error', 'Installation failed.')
          }
        } else {
          statusEvent('yt-dlp', 'done', '')
        }

        // ffmpeg via winget
        const ffmpegOk = await checkCommand('ffmpeg -version')
        if (!ffmpegOk) {
          statusEvent('ffmpeg', 'installing', 'Installing ffmpeg via winget…')
          try {
            await runPowerShell([
              'winget install Gyan.FFmpeg --silent --accept-package-agreements --accept-source-agreements'
            ], (line) => statusEvent('ffmpeg', 'installing', line))
            statusEvent('ffmpeg', 'done', '')
          } catch (e) {
            statusEvent('ffmpeg', 'error', 'Installation failed.')
          }
        } else {
          statusEvent('ffmpeg', 'done', '')
        }

      }
    } catch (e) {
      send('install-status', { tool: 'yt-dlp', status: 'error', message: e.message })
    }
  })
}

module.exports = { registerHandlers }
