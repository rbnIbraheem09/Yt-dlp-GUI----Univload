import React, { useState, useEffect, useRef } from 'react'
import { FORMAT_OPTIONS } from '../hooks/useDownload'

const UNAVAILABLE = 'unavailable'

const FALLBACK_VERSIONS = {
  ytdlp:           UNAVAILABLE,
  ffmpeg:          UNAVAILABLE,
  appVersion:      UNAVAILABLE,
  electronVersion: UNAVAILABLE,
  nodeVersion:     UNAVAILABLE,
}

async function safeGetVersions() {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(FALLBACK_VERSIONS), 5000)
    window.electronAPI.getVersions()
      .then((v) => { clearTimeout(timer); resolve(v) })
      .catch(() => { clearTimeout(timer); resolve(FALLBACK_VERSIONS) })
  })
}

// ── Shared sub-components ─────────────────────────────────────────────────────

function SectionHeader({ children }) {
  return (
    <h3 className="section-label" style={{ marginBottom: 16 }}>{children}</h3>
  )
}

function Row({ label, children }) {
  return (
    <div
      className="flex items-center justify-between py-3"
      style={{ borderBottom: '0.5px solid rgba(255,255,255,0.07)' }}
    >
      <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)' }}>{label}</span>
      <div className="flex items-center gap-3">{children}</div>
    </div>
  )
}

function VersionBadge({ value, loading }) {
  const isUnavailable = value === UNAVAILABLE
  const display = loading ? 'Fetching…' : (value ?? '…')
  return (
    <span
      className="font-mono"
      style={{
        fontSize: 11,
        background: 'rgba(255,255,255,0.06)',
        padding: '3px 8px',
        borderRadius: 8,
        color: isUnavailable ? 'rgba(255,80,80,0.5)' : 'rgba(255,255,255,0.35)',
      }}
    >
      {display}
    </span>
  )
}

// ── Downloads section ─────────────────────────────────────────────────────────

function DownloadsSection({ outputDir, onOutputDirChange, defaultFormat, onDefaultFormatChange }) {
  function displayPath(p) {
    if (!p) return ''
    const parts = p.split('/')
    return parts[1] === 'Users' && parts.length > 3
      ? '~/' + parts.slice(3).join('/')
      : p
  }

  async function handlePickFolder() {
    const chosen = await window.electronAPI.pickFolder()
    if (chosen) onOutputDirChange(chosen)
  }

  async function handleFormatChange(fmtId) {
    await window.electronAPI.setDefaultFormat(fmtId)
    onDefaultFormatChange(fmtId)
  }

  return (
    <div className="space-y-6">
      <div>
        <SectionHeader>Output Folder</SectionHeader>
        <Row label="Save downloads to">
          <span className="font-mono truncate" style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', maxWidth: 180 }} title={outputDir}>
            {displayPath(outputDir)}
          </span>
          <button
            onClick={handlePickFolder}
            style={{
              fontSize: 12,
              color: 'rgba(255,255,255,0.4)',
              border: '0.5px solid rgba(255,255,255,0.12)',
              borderRadius: 8,
              padding: '5px 12px',
              transition: 'color 150ms, border-color 150ms',
            }}
          >
            Change…
          </button>
        </Row>
      </div>

      <div>
        <SectionHeader>Default Format</SectionHeader>
        <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)', marginBottom: 12 }}>
          Applied when the app launches. You can still change it per-download.
        </p>
        <div className="grid grid-cols-2 gap-2">
          {FORMAT_OPTIONS.map(fmt => (
            <button
              key={fmt.id}
              onClick={() => handleFormatChange(fmt.id)}
              className={`fmt-btn px-3 py-2.5 ${defaultFormat === fmt.id ? 'fmt-btn-selected' : 'fmt-btn-unselected'}`}
            >
              <div style={{ fontSize: 12, fontWeight: 500 }}>{fmt.label}</div>
              <div style={{ fontSize: 11, marginTop: 2, color: defaultFormat === fmt.id ? 'rgba(220,150,150,0.9)' : 'rgba(255,255,255,0.25)' }}>
                {fmt.sub}
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Updates section ───────────────────────────────────────────────────────────

function UpdatesSection({ versions, versionsLoading }) {
  const [updateStatus, setUpdateStatus] = useState('idle')
  const [updateLog,    setUpdateLog]    = useState([])
  const [errorMsg,     setErrorMsg]     = useState('')
  const logRef = useRef(null)

  useEffect(() => {
    const api = window.electronAPI
    api.onUpdateLog((line)  => setUpdateLog(prev => [...prev.slice(-49), line]))
    api.onUpdateComplete(() => setUpdateStatus('success'))
    api.onUpdateError((err) => { setUpdateStatus('error'); setErrorMsg(err) })
    return () => {
      ;['update-log', 'update-complete', 'update-error'].forEach(ch => api.removeListeners(ch))
    }
  }, [])

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [updateLog])

  function handleUpdate() {
    setUpdateStatus('running')
    setUpdateLog([])
    setErrorMsg('')
    window.electronAPI.runUpdate()
  }

  return (
    <div className="space-y-6">
      <div>
        <SectionHeader>Installed Versions</SectionHeader>
        <Row label="yt-dlp">
          <VersionBadge value={versions?.ytdlp}  loading={versionsLoading} />
        </Row>
        <Row label="ffmpeg">
          <VersionBadge value={versions?.ffmpeg} loading={versionsLoading} />
        </Row>
      </div>

      <div>
        <SectionHeader>Update yt-dlp</SectionHeader>
        <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)', marginBottom: 16, lineHeight: 1.6 }}>
          Runs <span className="font-mono" style={{ color: 'rgba(255,255,255,0.4)' }}>yt-dlp -U</span> to fetch the latest version.
          If you installed via Homebrew, use{' '}
          <span className="font-mono" style={{ color: 'rgba(255,255,255,0.4)' }}>brew upgrade yt-dlp</span> in your terminal instead.
        </p>

        <button
          onClick={handleUpdate}
          disabled={updateStatus === 'running'}
          style={{
            padding: '10px 20px',
            fontSize: 13,
            fontWeight: 500,
            borderRadius: 10,
            background: 'rgba(255,255,255,0.07)',
            border: '0.5px solid rgba(255,255,255,0.12)',
            color: 'rgba(255,255,255,0.8)',
            transition: 'background 150ms',
            opacity: updateStatus === 'running' ? 0.4 : 1,
            cursor: updateStatus === 'running' ? 'not-allowed' : 'pointer',
          }}
        >
          {updateStatus === 'running' ? 'Updating…' : 'Update yt-dlp'}
        </button>

        {updateStatus === 'success' && (
          <p style={{ marginTop: 12, fontSize: 12, color: 'rgba(52,199,89,0.8)' }}>✓ Update complete.</p>
        )}
        {updateStatus === 'error' && (
          <p style={{ marginTop: 12, fontSize: 12, color: 'rgba(255,80,80,0.7)' }}>{errorMsg}</p>
        )}

        {updateLog.length > 0 && (
          <div ref={logRef} className="log-box" style={{ marginTop: 16 }}>
            {updateLog.map((line, i) => (
              <p key={i} className="log-line">{line}</p>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ── About section ─────────────────────────────────────────────────────────────

function AboutSection({ versions, versionsLoading }) {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div
          className="rounded-2xl flex items-center justify-center font-bold select-none flex-shrink-0"
          style={{ width: 56, height: 56, background: 'linear-gradient(135deg, rgba(220,50,50,0.9), rgba(180,30,30,0.9))', color: 'white', fontSize: 22 }}
        >
          ▼
        </div>
        <div>
          <h2 style={{ fontSize: 15, fontWeight: 600, color: 'rgba(255,255,255,0.9)' }}>yt-dlp GUI</h2>
          <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', marginTop: 2 }}>
            {versionsLoading ? 'Fetching version…' : `Version ${versions?.appVersion ?? '…'}`}
          </p>
        </div>
      </div>

      <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', lineHeight: 1.6 }}>
        A clean desktop frontend for yt-dlp. Paste a URL, pick a format, hit Download.
        No terminal required.
      </p>

      <div>
        <SectionHeader>Components</SectionHeader>
        <Row label="yt-dlp">
          <VersionBadge value={versions?.ytdlp}           loading={versionsLoading} />
        </Row>
        <Row label="ffmpeg">
          <VersionBadge value={versions?.ffmpeg}          loading={versionsLoading} />
        </Row>
        <Row label="Electron">
          <VersionBadge value={versions?.electronVersion} loading={versionsLoading} />
        </Row>
        <Row label="Node.js">
          <VersionBadge value={versions?.nodeVersion}     loading={versionsLoading} />
        </Row>
      </div>

      <div>
        <SectionHeader>Links</SectionHeader>
        <div className="flex flex-col gap-2">
          <button
            onClick={() => window.electronAPI.openExternal('https://github.com/yt-dlp/yt-dlp')}
            style={{ textAlign: 'left', fontSize: 13, color: 'rgba(255,255,255,0.4)', transition: 'color 150ms' }}
          >
            yt-dlp on GitHub ↗
          </button>
          <button
            onClick={() => window.electronAPI.openExternal('https://github.com/yt-dlp/yt-dlp/releases')}
            style={{ textAlign: 'left', fontSize: 13, color: 'rgba(255,255,255,0.4)', transition: 'color 150ms' }}
          >
            yt-dlp Releases ↗
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Main SettingsPanel ────────────────────────────────────────────────────────

const TABS = [
  { id: 'downloads', label: 'Downloads' },
  { id: 'updates',   label: 'Updates'   },
  { id: 'about',     label: 'About'     },
]

export default function SettingsPanel({
  isOpen, onClose,
  outputDir, onOutputDirChange,
  defaultFormat, onDefaultFormatChange,
}) {
  const [activeTab,       setActiveTab]       = useState('downloads')
  const [versions,        setVersions]        = useState(null)
  const [versionsLoading, setVersionsLoading] = useState(false)

  // Animation state — keeps the panel mounted during the exit animation
  const [visible,  setVisible]  = useState(false)
  const [closing,  setClosing]  = useState(false)
  const closeTimerRef = useRef(null)

  useEffect(() => {
    if (isOpen) {
      clearTimeout(closeTimerRef.current)
      setClosing(false)
      setVisible(true)
    }
  }, [isOpen])

  // Fetch versions once when the panel first opens
  useEffect(() => {
    if (!isOpen || versions) return
    setVersionsLoading(true)
    safeGetVersions().then((v) => {
      setVersions(v)
      setVersionsLoading(false)
    })
  }, [isOpen])

  // Play the exit animation, then unmount and notify the parent
  function handleClose() {
    setClosing(true)
    closeTimerRef.current = setTimeout(() => {
      setVisible(false)
      setClosing(false)
      onClose()
    }, 250)
  }

  if (!visible) return null

  const sheetClass  = closing ? 'sheet-exiting'   : 'sheet-entering'
  const backdropCls = closing ? 'backdrop-exiting' : 'backdrop-entering'

  return (
    <div className="fixed inset-0 z-50 flex items-stretch">
      {/* Backdrop — fades in/out */}
      <div
        className={`absolute inset-0 ${backdropCls}`}
        style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }}
        onClick={handleClose}
      />

      {/* Panel — slides up from the bottom with Apple's sheet curve */}
      <div
        className={`absolute inset-x-0 bottom-0 flex flex-col overflow-hidden ${sheetClass}`}
        style={{
          top: 32,
          background: 'rgba(10,10,20,0.92)',
          borderTop: '0.5px solid rgba(255,255,255,0.1)',
          backdropFilter: 'blur(40px)',
          WebkitBackdropFilter: 'blur(40px)',
        }}
      >
        {/* Title bar */}
        <div
          className="flex items-center justify-between px-8 py-4 flex-shrink-0"
          style={{ borderBottom: '0.5px solid rgba(255,255,255,0.08)', WebkitAppRegion: 'drag' }}
        >
          <h2 style={{ fontSize: 13, fontWeight: 600, color: 'rgba(255,255,255,0.8)' }}>Settings</h2>
          <button
            onClick={handleClose}
            style={{
              WebkitAppRegion: 'no-drag',
              width: 28, height: 28,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              borderRadius: 8,
              color: 'rgba(255,255,255,0.3)',
              fontSize: 13,
              transition: 'color 150ms, background 150ms',
            }}
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <div className="flex flex-1 overflow-hidden">

          {/* Sidebar */}
          <nav
            className="flex-shrink-0 p-3 space-y-0.5"
            style={{ width: 160, borderRight: '0.5px solid rgba(255,255,255,0.08)' }}
          >
            {TABS.map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className="w-full text-left px-3 py-2 rounded-lg transition"
                style={activeTab === tab.id
                  ? { background: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.9)', fontSize: 13, fontWeight: 500 }
                  : { color: 'rgba(255,255,255,0.4)', fontSize: 13 }}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          {/* Content — key forces remount (and fade-in) when tab changes */}
          <div className="flex-1 overflow-y-auto px-8 py-6">
            <div key={activeTab} className="animate-view-in">
              {activeTab === 'downloads' && (
                <DownloadsSection
                  outputDir={outputDir}
                  onOutputDirChange={onOutputDirChange}
                  defaultFormat={defaultFormat}
                  onDefaultFormatChange={onDefaultFormatChange}
                />
              )}
              {activeTab === 'updates' && (
                <UpdatesSection versions={versions} versionsLoading={versionsLoading} />
              )}
              {activeTab === 'about' && (
                <AboutSection versions={versions} versionsLoading={versionsLoading} />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
