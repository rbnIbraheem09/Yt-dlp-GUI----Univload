import React, { useState, useEffect, useRef } from 'react'
import { useDownload, FORMAT_OPTIONS } from './hooks/useDownload'
import ProgressCard from './components/ProgressCard'
import VideoPreviewCard from './components/VideoPreviewCard'
import DependencyCheck from './components/DependencyCheck'
import SettingsPanel from './components/SettingsPanel'
import HistoryList from './components/HistoryList'

function displayPath(fullPath) {
  if (!fullPath) return ''
  const parts = fullPath.split('/')
  return parts[1] === 'Users' && parts.length > 3
    ? '~/' + parts.slice(3).join('/')
    : fullPath
}

export default function App() {

  // ── Dependency check ────────────────────────────────────────────────────
  const [depsState, setDepsState]     = useState('checking')
  const [missingDeps, setMissingDeps] = useState([])

  // ── Folder + format prefs ───────────────────────────────────────────────
  const [outputDir,      setOutputDir]      = useState('')
  const [selectedFormat, setSelectedFormat] = useState('mp4-best')

  // ── URL + video info preview ────────────────────────────────────────────
  const [url,              setUrl]              = useState('')
  const [videoInfo,        setVideoInfo]        = useState(null)
  const [videoInfoLoading, setVideoInfoLoading] = useState(false)
  const [videoInfoError,   setVideoInfoError]   = useState(false)
  const fetchIdRef   = useRef(0)
  const infoTimerRef = useRef(null)
  const inputRef     = useRef(null)   // for URL valid pulse animation

  // ── Navigation ──────────────────────────────────────────────────────────
  const [view,         setView]         = useState('download') // 'download' | 'history'
  const [showSettings, setShowSettings] = useState(false)

  // ── Download ────────────────────────────────────────────────────────────
  const download = useDownload()
  const isActive = download.status !== 'idle'

  // ── Startup ─────────────────────────────────────────────────────────────
  useEffect(() => {
    async function init() {
      const [deps, dir, fmt] = await Promise.all([
        window.electronAPI.checkDependencies(),
        window.electronAPI.getOutputDir(),
        window.electronAPI.getDefaultFormat(),
      ])

      setOutputDir(dir)
      setSelectedFormat(fmt)

      const missing = []
      if (!deps.ytdlp)  missing.push('yt-dlp')
      if (!deps.ffmpeg) missing.push('ffmpeg')

      if (missing.length > 0) {
        setMissingDeps(missing)
        setDepsState('missing')
      } else {
        setDepsState('ok')
      }
    }
    init()
  }, [])

  // ── Listen for menu events from Electron ────────────────────────────────
  useEffect(() => {
    window.electronAPI.onMenuOpenSettings(() => setShowSettings(true))
    window.electronAPI.onMenuDownloadNew(() => {
      setView('download')
      handleReset()
    })
    return () => {
      window.electronAPI.removeListeners('menu-open-settings')
      window.electronAPI.removeListeners('menu-download-new')
    }
  }, [])

  // ── Dep recheck ─────────────────────────────────────────────────────────
  async function handleRecheck() {
    const deps = await window.electronAPI.checkDependencies()
    const missing = []
    if (!deps.ytdlp)  missing.push('yt-dlp')
    if (!deps.ffmpeg) missing.push('ffmpeg')
    if (missing.length === 0) setDepsState('ok')
    else setMissingDeps(missing)
  }

  // ── URL change + debounced video info fetch ─────────────────────────────
  // Triggers a green border pulse (CSS animation) when a valid URL is typed.
  // Uses the force-reflow trick so replaying the animation on each new URL works.
  function triggerValidPulse() {
    const el = inputRef.current
    if (!el) return
    el.classList.remove('url-input-pulsing')
    void el.offsetWidth // force reflow to restart animation
    el.classList.add('url-input-pulsing')
    setTimeout(() => el.classList.remove('url-input-pulsing'), 350)
  }

  function handleUrlChange(e) {
    const val = e.target.value
    setUrl(val)
    clearTimeout(infoTimerRef.current)
    setVideoInfo(null)
    setVideoInfoError(false)
    setVideoInfoLoading(false)

    const trimmed = val.trim()
    if (!trimmed.startsWith('http')) return

    triggerValidPulse()
    setVideoInfoLoading(true)
    const thisFetchId = ++fetchIdRef.current

    infoTimerRef.current = setTimeout(async () => {
      try {
        const info = await window.electronAPI.fetchVideoInfo(trimmed)
        if (fetchIdRef.current !== thisFetchId) return
        setVideoInfo(info)
        setVideoInfoLoading(false)
      } catch {
        if (fetchIdRef.current !== thisFetchId) return
        setVideoInfoError(true)
        setVideoInfoLoading(false)
      }
    }, 700)
  }

  // ── Folder picker ────────────────────────────────────────────────────────
  async function handlePickFolder() {
    const chosen = await window.electronAPI.pickFolder()
    if (chosen) setOutputDir(chosen)
  }

  // ── Download ─────────────────────────────────────────────────────────────
  function handleDownload() {
    const trimmed = url.trim()
    if (!trimmed) return
    download.startDownload(trimmed, selectedFormat, outputDir, videoInfo?.title)
  }

  function handleReset() {
    download.reset()
    setUrl('')
    setVideoInfo(null)
    setVideoInfoError(false)
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter') handleDownload()
  }

  // ── Settings format change (syncs back to main UI) ───────────────────────
  function handleDefaultFormatChange(fmt) {
    setSelectedFormat(fmt)
  }

  // ── Gates ────────────────────────────────────────────────────────────────
  if (depsState === 'checking') {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p style={{ color: 'rgba(255,255,255,0.3)', fontSize: 14 }}>Checking dependencies…</p>
      </div>
    )
  }

  if (depsState === 'missing') {
    return <DependencyCheck missing={missingDeps} onRecheck={handleRecheck} />
  }

  // ── Main UI ───────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen text-white flex flex-col" style={{ position: 'relative', zIndex: 1 }}>

      {/* macOS drag region */}
      <div className="h-8 flex-shrink-0" style={{ WebkitAppRegion: 'drag' }} />

      {/* Header — stagger-0 so it fades in first */}
      <header className="px-8 pb-4 pt-0 flex items-center justify-between flex-shrink-0 stagger-0">
        <div className="flex items-center gap-3">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm select-none"
            style={{ background: 'linear-gradient(135deg, rgba(220,50,50,0.9), rgba(180,30,30,0.9))', color: 'white' }}
          >
            ▼
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight" style={{ color: 'rgba(255,255,255,0.9)' }}>yt-dlp GUI</h1>
            <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)' }}>Download anything. No terminal needed.</p>
          </div>
        </div>

        {/* Right side: sliding-pill tabs + settings gear */}
        <div className="flex items-center gap-4" style={{ WebkitAppRegion: 'no-drag' }}>

          {/* Sliding-pill tab switcher */}
          <div
            className="relative flex p-1 gap-1 rounded-xl"
            style={{ background: 'rgba(255,255,255,0.06)', border: '0.5px solid rgba(255,255,255,0.1)' }}
          >
            {/* The animated pill background — slides between tab positions */}
            <div
              aria-hidden
              style={{
                position: 'absolute',
                top: 4,
                bottom: 4,
                left: 4,
                width: 'calc(50% - 6px)',
                background: 'rgba(255,255,255,0.12)',
                borderRadius: 8,
                transform: view === 'history' ? 'translateX(calc(100% + 4px))' : 'translateX(0)',
                transition: 'transform 250ms cubic-bezier(0.34, 1.2, 0.64, 1)',
                pointerEvents: 'none',
              }}
            />
            <button
              onClick={() => setView('download')}
              className="relative px-4 py-1.5 rounded-lg text-xs font-medium flex-1 transition"
              style={{ color: view === 'download' ? 'white' : 'rgba(255,255,255,0.4)', zIndex: 1 }}
            >
              Download
            </button>
            <button
              onClick={() => setView('history')}
              className="relative px-4 py-1.5 rounded-lg text-xs font-medium flex-1 transition"
              style={{ color: view === 'history' ? 'white' : 'rgba(255,255,255,0.4)', zIndex: 1 }}
            >
              History
            </button>
          </div>

          {/* Settings gear */}
          <button
            onClick={() => setShowSettings(true)}
            className="w-8 h-8 flex items-center justify-center rounded-lg transition text-base"
            style={{ color: 'rgba(255,255,255,0.4)' }}
            title="Settings (⌘,)"
          >
            ⚙
          </button>
        </div>
      </header>

      {/* Main content */}
      <main className="flex-1 px-8 pb-6 overflow-y-auto">

        {/* ── Download view ──────────────────────────────────────────────── */}
        {view === 'download' && (
          <div className="space-y-4 animate-view-in">

            {/* URL Input — stagger-1 */}
            <div className="glass p-6 stagger-1">
              <span className="section-label">Paste a URL</span>
              <div className="flex gap-3">
                <input
                  ref={inputRef}
                  type="text"
                  value={url}
                  onChange={handleUrlChange}
                  onKeyDown={handleKeyDown}
                  disabled={isActive}
                  placeholder="https://youtube.com/watch?v=…"
                  className="url-input"
                  style={{
                    flex: 1,
                    background: 'rgba(255,255,255,0.05)',
                    border: '0.5px solid rgba(255,255,255,0.12)',
                    borderRadius: 10,
                    padding: '12px 16px',
                    fontSize: 14,
                    color: 'white',
                    opacity: isActive ? 0.4 : 1,
                    cursor: isActive ? 'not-allowed' : 'text',
                  }}
                />
                {/* Button fades + shrinks out when a download starts (CSS transition) */}
                <button
                  onClick={handleDownload}
                  disabled={isActive || !url.trim()}
                  className={`btn-download px-6 py-3 text-white text-sm font-medium rounded-xl${isActive ? ' btn-download-exit' : ''}`}
                  style={{ opacity: (!url.trim() && !isActive) ? 0.4 : undefined, cursor: (!url.trim() && !isActive) ? 'not-allowed' : undefined }}
                >
                  Download
                </button>
              </div>
            </div>

            {/* Video preview — spring entrance when it appears */}
            {(videoInfoLoading || videoInfo || videoInfoError) && !isActive && (
              <VideoPreviewCard
                info={videoInfo}
                loading={videoInfoLoading}
                error={videoInfoError}
              />
            )}

            {/* Format selector — stagger-2 */}
            <div className="glass p-6 stagger-2">
              <span className="section-label">Format</span>
              <div className="grid grid-cols-3 gap-2">
                {FORMAT_OPTIONS.map(fmt => (
                  <button
                    key={fmt.id}
                    onClick={() => setSelectedFormat(fmt.id)}
                    disabled={isActive}
                    className={`fmt-btn px-4 py-3 ${selectedFormat === fmt.id ? 'fmt-btn-selected' : 'fmt-btn-unselected'}`}
                    style={{ opacity: isActive ? 0.4 : 1, cursor: isActive ? 'not-allowed' : 'pointer' }}
                  >
                    <div className="font-medium text-sm">{fmt.label}</div>
                    <div className="text-xs mt-0.5" style={{ color: selectedFormat === fmt.id ? 'rgba(220,150,150,0.9)' : 'rgba(255,255,255,0.3)' }}>
                      {fmt.sub}
                    </div>
                  </button>
                ))}
              </div>

              {/* Output folder */}
              <div
                className="mt-5 pt-4 flex items-center justify-between gap-4"
                style={{ borderTop: '0.5px solid rgba(255,255,255,0.08)' }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)', flexShrink: 0 }}>Saving to:</span>
                  <span
                    className="font-mono truncate"
                    style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)' }}
                    title={outputDir}
                  >
                    {displayPath(outputDir)}
                  </span>
                </div>
                <button
                  onClick={handlePickFolder}
                  disabled={isActive}
                  className="transition flex-shrink-0"
                  style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', opacity: isActive ? 0.4 : 1 }}
                >
                  Change
                </button>
              </div>
            </div>

            {/* Progress card — spring in with 150ms delay so the download button exits first */}
            {isActive && (
              <ProgressCard
                status={download.status}
                percent={download.percent}
                speed={download.speed}
                eta={download.eta}
                total={download.total}
                log={download.log}
                error={download.error}
                outputDir={outputDir}
                onCancel={download.cancelDownload}
                onReset={handleReset}
              />
            )}

            {/* Empty state — stagger-3 */}
            {!isActive && !videoInfoLoading && !videoInfo && !videoInfoError && (
              <div className="glass p-8 flex flex-col items-center justify-center text-center gap-3 stagger-3">
                <div className="text-3xl select-none" style={{ opacity: 0.15 }}>⬇</div>
                <p style={{ color: 'rgba(255,255,255,0.25)', fontSize: 14 }}>Paste a URL and hit Download to get started.</p>
              </div>
            )}
          </div>
        )}

        {/* ── History view ───────────────────────────────────────────────── */}
        {view === 'history' && <HistoryList />}

      </main>

      {/* Footer */}
      <footer
        className="px-8 py-3 flex items-center justify-between flex-shrink-0"
        style={{ borderTop: '0.5px solid rgba(255,255,255,0.06)', fontSize: 11, color: 'rgba(255,255,255,0.2)' }}
      >
        <span>yt-dlp GUI</span>
        <span>yt-dlp + ffmpeg required</span>
      </footer>

      {/* Settings overlay */}
      <SettingsPanel
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        outputDir={outputDir}
        onOutputDirChange={setOutputDir}
        defaultFormat={selectedFormat}
        onDefaultFormatChange={handleDefaultFormatChange}
      />

    </div>
  )
}
