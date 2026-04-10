const { Menu, app, shell } = require('electron')
const path = require('path')
const os = require('os')
const store = require('./store')

function buildMenu(mainWindow, isDev) {
  const template = [
    // ── App menu ────────────────────────────────────────────────────────────
    {
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        {
          label: 'Settings…',
          accelerator: 'CmdOrCtrl+,',
          click: () => mainWindow.webContents.send('menu-open-settings'),
        },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },

    // ── File ─────────────────────────────────────────────────────────────────
    {
      label: 'File',
      submenu: [
        {
          label: 'New Download',
          accelerator: 'CmdOrCtrl+N',
          click: () => mainWindow.webContents.send('menu-download-new'),
        },
        { type: 'separator' },
        {
          label: 'Show Downloads Folder',
          accelerator: 'CmdOrCtrl+Shift+J',
          click: () => {
            const dir = store.get('outputDir', path.join(os.homedir(), 'Downloads'))
            shell.openPath(dir)
          },
        },
      ],
    },

    // ── Edit ─────────────────────────────────────────────────────────────────
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'pasteAndMatchStyle' },
        { role: 'delete' },
        { role: 'selectAll' },
      ],
    },

    // ── View ─────────────────────────────────────────────────────────────────
    {
      label: 'View',
      submenu: [
        { role: 'reload' },
        { role: 'forceReload' },
        ...(isDev ? [
          { type: 'separator' },
          { role: 'toggleDevTools' },
        ] : []),
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },

    // ── Window ───────────────────────────────────────────────────────────────
    {
      label: 'Window',
      submenu: [
        { role: 'minimize' },
        { role: 'zoom' },
        { type: 'separator' },
        { role: 'front' },
        { type: 'separator' },
        { role: 'window' },
      ],
    },
  ]

  return Menu.buildFromTemplate(template)
}

function applyMenu(mainWindow) {
  const isDev = !app.isPackaged
  const menu = buildMenu(mainWindow, isDev)
  Menu.setApplicationMenu(menu)
}

module.exports = { applyMenu }
