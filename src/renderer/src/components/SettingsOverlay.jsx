import React, { useState, useEffect, useRef } from 'react'
import AppIcon from './AppIcon'

const UNAVAILABLE = 'unavailable'
const FALLBACK = { ytdlp: UNAVAILABLE, ffmpeg: UNAVAILABLE, appVersion: UNAVAILABLE, electronVersion: UNAVAILABLE, nodeVersion: UNAVAILABLE }

async function safeGetVersions() {
  return new Promise(resolve => {
    const t = setTimeout(() => resolve(FALLBACK), 5000)
    window.electronAPI.getVersions()
      .then(v => { clearTimeout(t); resolve(v) })
      .catch(() => { clearTimeout(t); resolve(FALLBACK) })
  })
}

function Row({ label, children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '11px 0', borderBottom: '0.5px solid rgba(255,255,255,0.06)' }}>
      <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.55)' }}>{label}</span>
      <div>{children}</div>
    </div>
  )
}

function SectionTitle({ children }) {
  return (
    <p style={{ fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'rgba(255,255,255,0.3)', marginBottom: 4, marginTop: 20 }}>
      {children}
    </p>
  )
}

function VerBadge({ value, loading }) {
  const bad = value === UNAVAILABLE
  return (
    <span style={{ fontSize: 11, fontFamily: 'monospace', color: bad ? 'rgba(255,80,80,0.5)' : 'rgba(255,255,255,0.35)', background: 'rgba(255,255,255,0.05)', borderRadius: 6, padding: '3px 8px' }}>
      {loading ? 'Fetching…' : (value ?? '…')}
    </span>
  )
}

function CloseButton({ onClick }) {
  const [hov, setHov] = useState(false)
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        position: 'absolute', top: 16, right: 16,
        width: 28, height: 28, borderRadius: '50%',
        background: hov ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.07)',
        border: '0.5px solid rgba(255,255,255,0.1)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'pointer', fontSize: 12,
        color: hov ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.5)',
        transition: 'background 150ms, color 150ms',
      }}
    >
      ✕
    </button>
  )
}

export default function SettingsOverlay({ onClose, outputDir, onOutputDirChange, defaultFormat, onDefaultFormatChange }) {
  const [versions,        setVersions]        = useState(null)
  const [versionsLoading, setVersionsLoading] = useState(true)
  const [updateStatus,    setUpdateStatus]    = useState('idle') // idle | running | success | error
  const [updateLog,       setUpdateLog]       = useState([])
  const [updateError,     setUpdateError]     = useState('')
  const [closing,         setClosing]         = useState(false)
  const logRef   = useRef(null)
  const timerRef = useRef(null)

  useEffect(() => {
    const t = setTimeout(() => {
      safeGetVersions().then(v => { setVersions(v); setVersionsLoading(false) })
    }, 320)
    const api = window.electronAPI
    api.onUpdateLog(line  => setUpdateLog(p => [...p.slice(-49), line]))
    api.onUpdateComplete(() => setUpdateStatus('success'))
    api.onUpdateError(err => { setUpdateStatus('error'); setUpdateError(err) })
    return () => {
      clearTimeout(t)
      ;['update-log','update-complete','update-error'].forEach(ch => api.removeListeners(ch))
    }
  }, [])

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight
  }, [updateLog])

  function dismiss() {
    setClosing(true)
    timerRef.current = setTimeout(onClose, 200)
  }
  useEffect(() => () => clearTimeout(timerRef.current), [])

  async function handlePickFolder() {
    const chosen = await window.electronAPI.pickFolder()
    if (chosen) onOutputDirChange(chosen)
  }

  async function handleFormatChange(fmtId) {
    await window.electronAPI.setDefaultFormat(fmtId)
    onDefaultFormatChange(fmtId)
  }

  function handleUpdate() {
    setUpdateStatus('running')
    setUpdateLog([])
    setUpdateError('')
    window.electronAPI.runUpdate()
  }

  function displayPath(p) {
    if (!p) return ''
    const parts = p.split('/')
    return parts[1] === 'Users' && parts.length > 3 ? '~/' + parts.slice(3).join('/') : p
  }

  const FORMAT_OPTIONS = [
    { id: 'mp4-best', label: 'Best Quality',  sub: 'auto'       },
    { id: '4k',       label: '4K Ultra HD',   sub: 'WebM · VP9' },
    { id: '1080p',    label: '1080p',         sub: 'MP4'        },
    { id: '720p',     label: '720p',          sub: 'MP4'        },
    { id: '480p',     label: '480p',          sub: 'MP4'        },
    { id: 'm4a',      label: 'M4A Audio',     sub: ''           },
    { id: 'mp3',      label: 'MP3 Audio',     sub: ''           },
  ]

  const backdropAnim = closing
    ? { animation: 'backdrop-out 200ms ease-out both' }
    : { animation: 'backdrop-in 220ms ease-out both' }

  const modalAnim = closing
    ? { animation: 'modal-out 180ms cubic-bezier(0.4,0,1,1) both' }
    : { animation: 'modal-in 280ms cubic-bezier(0.34,1.3,0.64,1) both' }

  return (
    <div
      onClick={dismiss}
      style={{
        position: 'fixed', inset: 0,
        background: 'rgba(0,0,0,0.65)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 1000,
        ...backdropAnim,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'rgba(20,20,26,0.97)',
          border: '0.5px solid rgba(255,255,255,0.12)',
          borderRadius: 16,
          width: 560, maxWidth: '90vw', maxHeight: '75vh',
          overflowY: 'auto',
          padding: 28,
          position: 'relative',
          boxShadow: '0 32px 80px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.06)',
          ...modalAnim,
        }}
      >
        <CloseButton onClick={dismiss} />

        {/* Header */}
        <div style={{ marginBottom: 8, paddingRight: 36 }}>
          <span style={{ fontSize: 16, fontWeight: 600, color: 'rgba(255,255,255,0.85)' }}>Settings</span>
        </div>

        {/* ── Downloads ── */}
        <SectionTitle>Downloads</SectionTitle>

        <Row label="Save to">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', fontFamily: 'monospace', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {displayPath(outputDir)}
            </span>
            <button
              onClick={handlePickFolder}
              style={{ fontSize: 12, color: 'rgba(255,255,255,0.45)', border: '0.5px solid rgba(255,255,255,0.12)', borderRadius: 8, padding: '4px 10px', cursor: 'pointer' }}
            >
              Change…
            </button>
          </div>
        </Row>

        <SectionTitle>Default Format</SectionTitle>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 4 }}>
          {FORMAT_OPTIONS.map(fmt => (
            <button
              key={fmt.id}
              onClick={() => handleFormatChange(fmt.id)}
              style={{
                textAlign: 'left', padding: '8px 10px', borderRadius: 10, cursor: 'pointer',
                background: defaultFormat === fmt.id ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.04)',
                border: `0.5px solid ${defaultFormat === fmt.id ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)'}`,
                transition: 'all 200ms cubic-bezier(0.34,1.3,0.64,1)',
              }}
            >
              <div style={{ fontSize: 12, fontWeight: 500, color: defaultFormat === fmt.id ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.5)' }}>
                {defaultFormat === fmt.id && <span style={{ color: 'rgba(100,200,120,0.9)', marginRight: 5 }}>✓</span>}
                {fmt.label}
              </div>
              {fmt.sub && <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.25)', marginTop: 1 }}>{fmt.sub}</div>}
            </button>
          ))}
        </div>

        {/* ── Updates ── */}
        <SectionTitle>Updates</SectionTitle>
        <Row label="yt-dlp"><VerBadge value={versions?.ytdlp}  loading={versionsLoading} /></Row>
        <Row label="ffmpeg"><VerBadge value={versions?.ffmpeg} loading={versionsLoading} /></Row>

        <div style={{ marginTop: 14 }}>
          <button
            onClick={handleUpdate}
            disabled={updateStatus === 'running'}
            style={{
              padding: '8px 16px', borderRadius: 10, fontSize: 13, fontWeight: 500,
              background: 'rgba(255,255,255,0.07)', border: '0.5px solid rgba(255,255,255,0.12)',
              color: 'rgba(255,255,255,0.75)', cursor: updateStatus === 'running' ? 'not-allowed' : 'pointer',
              opacity: updateStatus === 'running' ? 0.5 : 1, transition: 'opacity 150ms',
            }}
          >
            {updateStatus === 'running' ? 'Updating…' : 'Update yt-dlp'}
          </button>
          {updateStatus === 'success' && <p style={{ marginTop: 8, fontSize: 12, color: 'rgba(52,199,89,0.8)' }}>✓ Up to date.</p>}
          {updateStatus === 'error'   && <p style={{ marginTop: 8, fontSize: 12, color: 'rgba(255,80,80,0.7)' }}>{updateError}</p>}
          {updateLog.length > 0 && (
            <div ref={logRef} style={{ marginTop: 10, background: 'rgba(0,0,0,0.3)', borderRadius: 10, padding: '10px 14px', maxHeight: 120, overflowY: 'auto' }}>
              {updateLog.map((l, i) => <p key={i} style={{ margin: 0, fontSize: 10, fontFamily: 'monospace', color: 'rgba(255,255,255,0.3)', lineHeight: 1.7 }}>{l}</p>)}
            </div>
          )}
        </div>

        {/* ── About ── */}
        <SectionTitle>About</SectionTitle>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '0.5px solid rgba(255,255,255,0.06)' }}>
          <AppIcon size={36} />
          <div>
            <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'rgba(255,255,255,0.85)', fontFamily: '"Big Caslon", "Book Antiqua", "Palatino Linotype", serif' }}>UniFetch</p>
            <p style={{ margin: '2px 0 0', fontSize: 11, color: 'rgba(255,255,255,0.3)' }}>Download any video. No terminal needed.</p>
          </div>
        </div>
        <Row label="App version">   <VerBadge value={versions?.appVersion}      loading={versionsLoading} /></Row>
        <Row label="Electron">      <VerBadge value={versions?.electronVersion}  loading={versionsLoading} /></Row>
        <Row label="Node.js">       <VerBadge value={versions?.nodeVersion}      loading={versionsLoading} /></Row>
        <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button onClick={() => window.electronAPI.openExternal('https://github.com/yt-dlp/yt-dlp')} style={{ textAlign: 'left', fontSize: 13, color: 'rgba(255,255,255,0.35)', cursor: 'pointer' }}>yt-dlp on GitHub ↗</button>
          <button onClick={() => window.electronAPI.openExternal('https://github.com/yt-dlp/yt-dlp/releases')} style={{ textAlign: 'left', fontSize: 13, color: 'rgba(255,255,255,0.35)', cursor: 'pointer' }}>Releases ↗</button>
        </div>
      </div>
    </div>
  )
}
