import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useDownload, FORMAT_OPTIONS } from './hooks/useDownload'
import HistoryOverlay  from './components/HistoryOverlay'
import SettingsOverlay from './components/SettingsOverlay'
import DependencyCheck from './components/DependencyCheck'
import AppIcon         from './components/AppIcon'
import OnboardingFlow        from './components/OnboardingFlow'
import SupportedSitesOverlay from './components/SupportedSitesOverlay'

// ── helpers ──────────────────────────────────────────────────────────────────

function displayPath(p) {
  if (!p) return ''
  const parts = p.split('/')
  return parts[1] === 'Users' && parts.length > 3 ? '~/' + parts.slice(3).join('/') : p
}

function formatDuration(sec) {
  if (!sec) return null
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = Math.floor(sec % 60)
  return h > 0
    ? `${h}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`
    : `${m}:${String(s).padStart(2,'0')}`
}

const FMT_LABELS = {
  'mp4-best': '🎬 Best · MP4',
  '4k':       '🎬 4K · WebM',
  '1080p':    '🎬 1080p · MP4',
  '720p':     '🎬 720p · MP4',
  '480p':     '🎬 480p · MP4',
  'm4a':      '🎵 M4A · Audio',
  'mp3':      '🎵 MP3 · Audio',
}

// ── FormatDropdown ────────────────────────────────────────────────────────────

// Renders position: absolute above its container (which must have position: relative).
// The blob's overflow: hidden is NOT an issue here because the action-bar wrapper
// that holds this dropdown also has position: relative and is inside the blob —
// but the dropdown's z-index keeps it visually above everything.
// Toggle: button click stops propagation so the document handler never fires on
// the same click that opened the menu.
function FormatDropdown({ current, onChange, onClose, videoHeight }) {
  const ref = useRef(null)

  useEffect(() => {
    function handler(e) {
      if (ref.current && !ref.current.contains(e.target)) onClose()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [onClose])

  // True when we know the video's max res is below 1440p
  const video4kUnavailable = videoHeight !== null && videoHeight < 1440

  return (
    <div
      ref={ref}
      className="animate-dropdown-in"
      style={{
        position: 'absolute',
        bottom: 'calc(100% + 8px)',
        left: 0,
        width: 230,
        maxHeight: 320,
        overflowY: 'auto',
        background: 'rgba(22,22,28,0.98)',
        border: '0.5px solid rgba(255,255,255,0.12)',
        borderRadius: 14,
        padding: 8,
        boxShadow: '0 16px 40px rgba(0,0,0,0.7)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        zIndex: 200,
      }}
    >
      {FORMAT_OPTIONS.map(fmt => (
        <button
          key={fmt.id}
          onClick={() => { onChange(fmt.id); onClose() }}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            width: '100%', padding: '8px 10px', borderRadius: 8,
            background: current === fmt.id ? 'rgba(255,255,255,0.07)' : 'transparent',
            transition: 'background 120ms',
            cursor: 'pointer',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}>
            <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.8)' }}>{fmt.label}</span>
            {fmt.id === '4k' && video4kUnavailable && (
              <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.28)' }}>Not available for this video</span>
            )}
          </div>
          {current === fmt.id && <span style={{ fontSize: 13, color: 'rgba(100,200,120,0.85)', flexShrink: 0 }}>✓</span>}
        </button>
      ))}

      {/* 4K warning — only when 4K is selected */}
      {current === '4k' && (
        <p style={{ fontSize: 10, color: 'rgba(255,200,80,0.6)', padding: '6px 4px 0', margin: 0, lineHeight: 1.4 }}>
          ⚠ 4K downloads are large (2–8 GB) and output as WebM format
        </p>
      )}
    </div>
  )
}

// ── IconButton (History / Settings) ──────────────────────────────────────────

function IconButton({ children, onClick, title }) {
  const [hov, setHov] = useState(false)
  return (
    <button
      onClick={onClick}
      title={title}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        width: 32, height: 32, borderRadius: '50%',
        background: 'rgba(255,255,255,0.06)',
        border: '0.5px solid rgba(255,255,255,0.1)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 15, color: 'rgba(255,255,255,0.5)',
        cursor: 'pointer',
        transform: hov ? 'scale(1.1)' : 'scale(1)',
        transition: 'transform 300ms cubic-bezier(0.34,1.56,0.64,1), background 150ms',
        flexShrink: 0,
      }}
    >
      {children}
    </button>
  )
}

// ── Main App ──────────────────────────────────────────────────────────────────

export default function App() {
  // ── Startup ────────────────────────────────────────────────────────────
  const [onboarding,  setOnboarding]  = useState('checking') // 'checking' | 'needed' | 'done'
  const [onboardDeps, setOnboardDeps] = useState({ ytdlp: false, ffmpeg: false })
  const [depsState,   setDepsState]   = useState('checking')
  const [missingDeps, setMissingDeps] = useState([])
  const [outputDir,   setOutputDir]   = useState('')
  const [selFormat,   setSelFormat]   = useState('mp4-best')

  // ── URL / metadata ─────────────────────────────────────────────────────
  const [url,         setUrl]         = useState('')
  const [mode,        setMode]        = useState('video')   // 'video' | 'playlist'
  const [videoInfo,   setVideoInfo]   = useState(null)
  const [infoLoading, setInfoLoading] = useState(false)
  const [infoKey,     setInfoKey]     = useState(0)         // bumped to re-trigger thumbnail spring
  const fetchIdRef   = useRef(0)
  const infoTimerRef = useRef(null)
  const inputRef     = useRef(null)

  // ── Download ───────────────────────────────────────────────────────────
  const download = useDownload()
  const isActive  = download.status !== 'idle'
  const isRunning = download.status === 'downloading' || download.status === 'processing'

  // ── UI state ───────────────────────────────────────────────────────────
  const [showHistory,  setShowHistory]  = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [showSites,    setShowSites]    = useState(false)
  const [showFmtDrop,  setShowFmtDrop]  = useState(false)
  const fmtOpenedAt = useRef(0)

  function openFmtDrop() {
    fmtOpenedAt.current = Date.now()
    setShowFmtDrop(true)
  }

  // ── Spring physics refs ────────────────────────────────────────────────
  const sceneRef = useRef(null)
  const rafRef   = useRef(null)
  const spring   = useRef({ vx:0, vy:0, tx:0, ty:0, mx:0, my:0 })

  // ── Startup: check onboarding flag + deps + prefs ────────────────────
  useEffect(() => {
    async function init() {
      const [complete, deps, dir, fmt] = await Promise.all([
        window.electronAPI.checkOnboarding(),
        window.electronAPI.checkDependencies(),
        window.electronAPI.getOutputDir(),
        window.electronAPI.getDefaultFormat(),
      ])
      setOutputDir(dir)
      setSelFormat(fmt)

      if (!complete) {
        // Show onboarding — pass dep state so it can skip install screen if not needed
        setOnboardDeps(deps)
        setOnboarding('needed')
        return
      }

      // Onboarding already done — proceed to normal dep check
      setOnboarding('done')
      const missing = []
      if (!deps.ytdlp)  missing.push('yt-dlp')
      if (!deps.ffmpeg) missing.push('ffmpeg')
      if (missing.length > 0) { setMissingDeps(missing); setDepsState('missing') }
      else setDepsState('ok')
    }
    init()
  }, [])

  // ── Menu events ────────────────────────────────────────────────────────
  useEffect(() => {
    window.electronAPI.onMenuOpenSettings(() => setShowSettings(true))
    window.electronAPI.onMenuDownloadNew  (() => { setUrl(''); setVideoInfo(null); download.reset() })
    return () => {
      window.electronAPI.removeListeners('menu-open-settings')
      window.electronAPI.removeListeners('menu-download-new')
    }
  }, [])

  // ── Spring physics ─────────────────────────────────────────────────────
  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const STIFFNESS = 0.06, DAMPING = 0.75
    const s = spring.current

    function onMove(e) {
      const r = scene.getBoundingClientRect()
      const cx = r.left + r.width  / 2
      const cy = r.top  + r.height / 2
      const dx = e.clientX - cx
      const dy = e.clientY - cy
      const dist = Math.sqrt(dx * dx + dy * dy)
      const maxDist = 320
      if (dist < maxDist) {
        const factor = Math.max(0, 1 - dist / maxDist) * 0.018
        s.mx = dx * factor
        s.my = dy * factor
      } else {
        s.mx = 0; s.my = 0
      }
    }

    function loop() {
      const fx = (s.mx - s.tx) * STIFFNESS
      const fy = (s.my - s.ty) * STIFFNESS
      s.vx = (s.vx + fx) * DAMPING
      s.vy = (s.vy + fy) * DAMPING
      s.tx += s.vx
      s.ty += s.vy
      scene.style.transform = `translate(${s.tx.toFixed(2)}px, ${s.ty.toFixed(2)}px)`
      rafRef.current = requestAnimationFrame(loop)
    }

    document.addEventListener('mousemove', onMove)
    rafRef.current = requestAnimationFrame(loop)
    return () => {
      document.removeEventListener('mousemove', onMove)
      cancelAnimationFrame(rafRef.current)
    }
  }, [depsState])

  // ── Video info fetch (debounced) ───────────────────────────────────────
  function handleUrlChange(e) {
    const val = e.target.value
    setUrl(val)
    clearTimeout(infoTimerRef.current)
    setVideoInfo(null)
    setInfoLoading(false)

    const trimmed = val.trim()
    if (!trimmed.startsWith('http')) return

    setInfoLoading(true)
    const id = ++fetchIdRef.current

    infoTimerRef.current = setTimeout(async () => {
      try {
        const info = await window.electronAPI.fetchVideoInfo(trimmed)
        if (fetchIdRef.current !== id) return
        setVideoInfo(info)
        setInfoKey(k => k + 1)
        setInfoLoading(false)
      } catch {
        if (fetchIdRef.current !== id) return
        setInfoLoading(false)
      }
    }, 700)
  }

  // ── Folder picker ──────────────────────────────────────────────────────
  async function handlePickFolder() {
    const chosen = await window.electronAPI.pickFolder()
    if (chosen) setOutputDir(chosen)
  }

  // ── Download / Cancel ──────────────────────────────────────────────────
  function handleDownload() {
    const trimmed = url.trim()
    if (!trimmed || isRunning) return
    download.startDownload(trimmed, selFormat, outputDir, videoInfo?.title)
  }

  function handleCancel() {
    download.cancelDownload()
  }

  // ── Progress bar width ─────────────────────────────────────────────────
  let barWidth = 0
  if (download.status === 'downloading') barWidth = download.percent ?? 0
  if (download.status === 'processing')  barWidth = 100
  if (download.status === 'complete')    barWidth = 100
  if (download.status === 'error')       barWidth = 0

  // ── Dep recheck ────────────────────────────────────────────────────────
  async function handleRecheck() {
    const deps = await window.electronAPI.checkDependencies()
    const missing = []
    if (!deps.ytdlp)  missing.push('yt-dlp')
    if (!deps.ffmpeg) missing.push('ffmpeg')
    if (missing.length === 0) setDepsState('ok')
    else setMissingDeps(missing)
  }

  // ── Onboarding gate ────────────────────────────────────────────────────
  if (onboarding === 'checking') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: '#0a0a0a' }}>
        <p style={{ color: 'rgba(255,255,255,0.2)', fontSize: 13 }}>Loading…</p>
      </div>
    )
  }

  if (onboarding === 'needed') {
    return (
      <OnboardingFlow
        deps={onboardDeps}
        onComplete={async () => {
          // Re-check deps fresh after install, then enter the app
          const deps = await window.electronAPI.checkDependencies()
          setOnboarding('done')
          const missing = []
          if (!deps.ytdlp)  missing.push('yt-dlp')
          if (!deps.ffmpeg) missing.push('ffmpeg')
          if (missing.length > 0) { setMissingDeps(missing); setDepsState('missing') }
          else setDepsState('ok')
        }}
      />
    )
  }

  // ── Dep gate ───────────────────────────────────────────────────────────
  if (depsState === 'checking') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', background: '#0a0a0a' }}>
        <p style={{ color: 'rgba(255,255,255,0.2)', fontSize: 13 }}>Checking dependencies…</p>
      </div>
    )
  }

  if (depsState === 'missing') {
    return <DependencyCheck missing={missingDeps} onRecheck={handleRecheck} />
  }

  // ── Thumbnail display ─────────────────────────────────────────────────
  const showThumb = videoInfo || infoLoading
  const duration  = videoInfo ? formatDuration(videoInfo.duration) : null

  return (
    <div style={{
      position: 'relative',
      width: '100%', height: '100%',
      background: '#0a0a0a',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    }}>

      {/* macOS titlebar drag region */}
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 28, WebkitAppRegion: 'drag', zIndex: 1 }} />

      {/* ── Ambient orbs ─────────────────────────────────────────────── */}
      <div style={{ position: 'absolute', width: 400, height: 400, borderRadius: '50%', background: 'rgba(70,20,160,0.25)', filter: 'blur(80px)', top: -80, left: -60, pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', width: 300, height: 300, borderRadius: '50%', background: 'rgba(160,20,60,0.15)', filter: 'blur(80px)', bottom: -60, right: -40, pointerEvents: 'none' }} />

      {/* ── Top-right icon buttons ────────────────────────────────────── */}
      <div style={{ position: 'absolute', top: 18, right: 18, display: 'flex', gap: 8, zIndex: 10, WebkitAppRegion: 'no-drag' }}>
        <IconButton onClick={() => setShowHistory(true)}  title="History">⏱</IconButton>
        <IconButton onClick={() => setShowSites(true)}    title="Supported Sites">
          {/* List icon SVG */}
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="1" y="2"  width="12" height="1.5" rx="0.75" fill="currentColor"/>
            <rect x="1" y="6"  width="12" height="1.5" rx="0.75" fill="currentColor"/>
            <rect x="1" y="10" width="12" height="1.5" rx="0.75" fill="currentColor"/>
          </svg>
        </IconButton>
        <IconButton onClick={() => setShowSettings(true)} title="Settings">⚙</IconButton>
      </div>

      {/* ── Scene — spring physics wrapper ────────────────────────────── */}
      <div
        ref={sceneRef}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 18,
          position: 'relative',
          zIndex: 2,
          WebkitAppRegion: 'no-drag',
        }}
      >

        {/* App icon + wordmark */}
        {!showThumb && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            <AppIcon size={48} />
            <span style={{ fontSize: 15, fontWeight: 600, color: 'rgba(255,255,255,0.55)', letterSpacing: '-0.3px', fontFamily: '"Big Caslon", "Book Antiqua", "Palatino Linotype", serif' }}>UniFetch</span>
          </div>
        )}

        {/* Thumbnail */}
        {showThumb && (
          <div
            key={infoKey}
            className="animate-spring-in"
            style={{
              width: 200, height: 116,
              borderRadius: 14, overflow: 'hidden',
              background: 'linear-gradient(135deg, #1a0a3a, #2a0a1a)',
              border: '0.5px solid rgba(255,255,255,0.08)',
              boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
              position: 'relative',
            }}
          >
            {infoLoading && <div className="shimmer-track" style={{ position: 'absolute', inset: 0 }} />}
            {videoInfo?.thumbnail && !infoLoading && (
              <img
                src={videoInfo.thumbnail}
                alt=""
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            )}
            {/* Duration badge */}
            {duration && (
              <div style={{
                position: 'absolute', bottom: 6, right: 6,
                background: 'rgba(0,0,0,0.75)', borderRadius: 5, padding: '2px 6px',
                fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.9)', fontFamily: 'monospace',
              }}>
                {duration}
              </div>
            )}
          </div>
        )}

        {/* Video title */}
        {videoInfo?.title && (
          <p
            key={`title-${infoKey}`}
            className="animate-spring-in-delay"
            style={{
              fontSize: 22, fontWeight: 700,
              color: 'rgba(255,255,255,0.92)',
              letterSpacing: '-0.5px',
              textAlign: 'center',
              maxWidth: 520,
              lineHeight: 1.25,
              margin: 0,
            }}
          >
            {videoInfo.title}
          </p>
        )}

        {/* Mode chips */}
        <div style={{ display: 'flex', gap: 8 }}>
          {['video', 'playlist'].map(m => (
            <button
              key={m}
              onClick={() => setMode(m)}
              style={{
                padding: '8px 20px',
                borderRadius: 999,
                fontSize: 13, fontWeight: 500,
                background: mode === m ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.07)',
                border: `1px solid ${mode === m ? 'rgba(255,255,255,0.30)' : 'rgba(255,255,255,0.12)'}`,
                color: mode === m ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.45)',
                cursor: 'pointer',
                transition: 'all 250ms cubic-bezier(0.34,1.4,0.64,1)',
              }}
            >
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </button>
          ))}
        </div>

        {/* ── The Blob ─────────────────────────────────────────────────── */}
        {/*
          Two-layer structure:
          • Outer wrapper: overflow: visible so the format dropdown (position: absolute)
            can escape and render above the blob without being clipped.
          • Inner clip shell: overflow: hidden + border-radius: 24px 24px 0 0 wraps only
            the progress strip and textarea, so those get properly rounded top corners.
          • Action bar lives outside the clip shell, inside the outer wrapper.
        */}
        <div style={{
          width: 580,
          borderRadius: 24,
          background: 'rgba(18,18,22,0.92)',
          border: '1px solid rgba(255,255,255,0.1)',
          boxShadow: '0 24px 60px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.06)',
          overflow: 'visible',
          position: 'relative',
        }}>

          {/* Inner clip shell — clips progress strip + textarea to the rounded top corners */}
          <div style={{ overflow: 'hidden', borderRadius: '24px 24px 0 0' }}>

            {/* Progress strip — normal flow first child.
                Track has border-radius matching the clip shell.
                Fill left edge curves (24px 0 0 0), right edge stays square as it grows. */}
            <div style={{
              height: 2.5,
              background: 'rgba(255,255,255,0.04)',
            }}>
              <div
                className={isRunning ? 'bar-downloading' : ''}
                style={{
                  height: '100%',
                  width: `${barWidth}%`,
                  borderRadius: '24px 0 0 0',
                  background: 'linear-gradient(90deg, #3b5bdb, #4cc9f0, #06d6a0)',
                  boxShadow: barWidth > 0 ? '0 0 12px rgba(76,201,240,0.8), 0 0 24px rgba(59,91,219,0.5)' : 'none',
                  transition: 'width 400ms cubic-bezier(0.25,0.46,0.45,0.94), opacity 1s ease',
                  opacity: download.status === 'complete' ? 0 : 1,
                }}
              />
            </div>

            {/* Textarea */}
            <textarea
              ref={inputRef}
              rows={3}
              value={url}
              onChange={handleUrlChange}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleDownload() } }}
              disabled={isRunning}
              placeholder={mode === 'playlist' ? 'Paste a YouTube playlist URL…' : 'Paste a YouTube, Vimeo, or any video URL…'}
              style={{
                display: 'block',
                width: '100%',
                padding: '20px 20px 12px',
                background: 'transparent',
                border: 'none',
                outline: 'none',
                resize: 'none',
                fontSize: 15,
                color: 'rgba(255,255,255,0.75)',
                caretColor: 'rgba(255,255,255,0.7)',
                lineHeight: 1.5,
                opacity: isRunning ? 0.5 : 1,
              }}
            />
          </div>{/* /inner clip shell */}

          {/* Status text while active */}
          {isActive && (
            <div style={{ padding: '6px 20px 8px' }}>
              <p style={{ margin: 0, fontSize: 12, color: 'rgba(255,255,255,0.35)' }}>
                {download.status === 'downloading' && `${(download.percent ?? 0).toFixed(1)}%${download.total ? ` of ${download.total}` : ''}${download.speed ? `  ·  ${download.speed}` : ''}${download.eta ? `  ·  ETA ${download.eta}` : ''}`}
                {download.status === 'processing'  && 'Merging streams with ffmpeg…'}
                {download.status === 'complete'    && '✓ Download complete'}
                {download.status === 'error'       && `⚠ ${download.error}`}
              </p>
            </div>
          )}

          {/* Action bar — outside the clip shell so the format dropdown can overflow upward */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '10px 14px 12px',
            borderTop: '0.5px solid rgba(255,255,255,0.05)',
            position: 'relative',
          }}>

            {/* Left: Format + Folder buttons */}
            <div style={{ display: 'flex', gap: 6, position: 'relative' }}>

              {/* Format button — timestamp guard in FormatDropdown prevents the
                  outside-click handler from firing within 50ms of the dropdown opening */}
              <div style={{ position: 'relative' }}>
                <PillButton
                  onMouseDown={e => e.stopPropagation()}
                  onClick={() => { showFmtDrop ? setShowFmtDrop(false) : openFmtDrop() }}
                >
                  {FMT_LABELS[selFormat] || selFormat}
                </PillButton>
                {showFmtDrop && (
                  <FormatDropdown
                    current={selFormat}
                    onChange={id => setSelFormat(id)}
                    onClose={() => setShowFmtDrop(false)}
                    videoHeight={videoInfo ? videoInfo.height : null}
                  />
                )}
              </div>

              {/* Folder button */}
              <PillButton onClick={handlePickFolder}>
                📁 {displayPath(outputDir)}
              </PillButton>
            </div>

            {/* Right: Download / Cancel button */}
            <DownloadButton
              isRunning={isRunning}
              isComplete={download.status === 'complete'}
              isError={download.status === 'error'}
              hasUrl={!!url.trim()}
              onDownload={handleDownload}
              onCancel={handleCancel}
              onReset={() => { download.reset(); setUrl(''); setVideoInfo(null) }}
            />
          </div>
        </div>

      </div>{/* /scene */}

      {/* ── Overlays ──────────────────────────────────────────────────── */}
      {showHistory  && <HistoryOverlay  onClose={() => setShowHistory(false)}  />}
      {showSites    && <SupportedSitesOverlay onClose={() => setShowSites(false)} />}
      {showSettings && (
        <SettingsOverlay
          onClose={() => setShowSettings(false)}
          outputDir={outputDir}
          onOutputDirChange={setOutputDir}
          defaultFormat={selFormat}
          onDefaultFormatChange={setSelFormat}
        />
      )}

    </div>
  )
}

// ── PillButton ────────────────────────────────────────────────────────────────

function PillButton({ children, onClick, onMouseDown }) {
  const [hov, setHov] = useState(false)
  return (
    <button
      onClick={onClick}
      onMouseDown={onMouseDown}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        height: 32, borderRadius: 10,
        background: hov ? 'rgba(255,255,255,0.11)' : 'rgba(255,255,255,0.07)',
        border: '0.5px solid rgba(255,255,255,0.1)',
        padding: '0 11px',
        fontSize: 11, color: 'rgba(255,255,255,0.5)',
        display: 'flex', alignItems: 'center', gap: 5,
        cursor: 'pointer',
        transform: hov ? 'scale(1.05)' : 'scale(1)',
        transition: 'transform 250ms cubic-bezier(0.34,1.56,0.64,1), background 150ms',
        whiteSpace: 'nowrap',
        maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis',
      }}
    >
      {children}
    </button>
  )
}

// ── DownloadButton ────────────────────────────────────────────────────────────

function DownloadButton({ isRunning, isComplete, isError, hasUrl, onDownload, onCancel, onReset }) {
  const [hov,     setHov]     = useState(false)
  const [pressed, setPressed] = useState(false)

  const isIdle = !isRunning && !isComplete && !isError

  let label = '↑ Download'
  if (isRunning) label = '✕ Cancel'
  if (isComplete) label = '↺ New download'
  if (isError)    label = '↺ Try again'

  function handleClick() {
    if (isRunning) { onCancel(); return }
    if (isComplete || isError) { onReset(); return }
    if (!hasUrl) return
    setPressed(true)
    setTimeout(() => setPressed(false), 80)
    onDownload()
  }

  const showRed = hov && isIdle && hasUrl

  return (
    <button
      onClick={handleClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        height: 32, borderRadius: 10,
        background: showRed ? 'rgba(200,40,40,0.8)' : 'rgba(255,255,255,0.1)',
        border: `0.5px solid ${showRed ? 'rgba(200,40,40,0.6)' : 'rgba(255,255,255,0.18)'}`,
        boxShadow: showRed ? '0 4px 16px rgba(200,40,40,0.4)' : 'none',
        padding: '0 16px',
        fontSize: 12, fontWeight: 600, color: 'rgba(255,255,255,0.9)',
        display: 'flex', alignItems: 'center', gap: 6,
        cursor: isIdle && !hasUrl ? 'not-allowed' : 'pointer',
        opacity: isIdle && !hasUrl ? 0.4 : 1,
        transform: pressed ? 'scale(0.94)' : 'scale(1)',
        transition: 'transform 80ms ease, background 180ms cubic-bezier(0.34,1.56,0.64,1), border-color 180ms ease, box-shadow 180ms ease',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
    </button>
  )
}
