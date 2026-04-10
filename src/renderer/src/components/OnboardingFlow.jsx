import React, { useState, useEffect, useRef } from 'react'
import AppIcon from './AppIcon'

// ── Shared layout shell ───────────────────────────────────────────────────────

function Shell({ children, style }) {
  return (
    <div style={{
      position: 'fixed', inset: 0,
      background: '#0a0a0a',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
      overflow: 'hidden',
      zIndex: 500,
      ...style,
    }}>
      {/* Ambient orbs */}
      <div style={{ position: 'absolute', width: 400, height: 400, borderRadius: '50%', background: 'rgba(70,20,160,0.22)', filter: 'blur(80px)', top: -80, left: -60, pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', width: 300, height: 300, borderRadius: '50%', background: 'rgba(160,20,60,0.12)', filter: 'blur(80px)', bottom: -60, right: -40, pointerEvents: 'none' }} />
      {children}
    </div>
  )
}

// ── Shared CTA button ─────────────────────────────────────────────────────────

function CTAButton({ children, onClick, disabled, loading }) {
  const [hov, setHov] = useState(false)
  const active = !disabled && !loading
  return (
    <button
      onClick={active ? onClick : undefined}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        padding: '12px 32px',
        borderRadius: 14,
        fontSize: 14, fontWeight: 600,
        background: hov && active ? 'rgba(220,50,50,0.15)' : 'rgba(255,255,255,0.08)',
        border: `1px solid ${hov && active ? 'rgba(220,80,80,0.4)' : 'rgba(255,255,255,0.14)'}`,
        color: hov && active ? 'rgba(255,100,100,0.95)' : 'rgba(255,255,255,0.8)',
        cursor: active ? 'pointer' : 'not-allowed',
        opacity: disabled ? 0.4 : 1,
        transition: 'all 220ms cubic-bezier(0.34,1.3,0.64,1)',
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </button>
  )
}

// ── Screen 1 — Welcome ────────────────────────────────────────────────────────

function WelcomeScreen({ onNext }) {
  return (
    <Shell>
      <div style={{ animation: 'onboard-in 600ms cubic-bezier(0.34,1.3,0.64,1) both' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16, textAlign: 'center' }}>
          <AppIcon size={64} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <h1 style={{
              margin: 0,
              fontSize: 36, fontWeight: 700,
              color: 'rgba(255,255,255,0.92)',
              letterSpacing: '-1px',
              fontFamily: '"Big Caslon", "Book Antiqua", "Palatino Linotype", serif',
            }}>
              UniFetch
            </h1>
            <p style={{ margin: 0, fontSize: 14, color: 'rgba(255,255,255,0.38)', letterSpacing: '0.01em' }}>
              Download any video. No terminal needed.
            </p>
          </div>
          <div style={{ marginTop: 16 }}>
            <CTAButton onClick={onNext}>Get Started →</CTAButton>
          </div>
        </div>
      </div>
    </Shell>
  )
}

// ── Screen 2 — Dependency install ────────────────────────────────────────────

const TOOLS = [
  { id: 'yt-dlp',  label: 'yt-dlp',  desc: 'The download engine',        url: 'https://github.com/yt-dlp/yt-dlp/releases' },
  { id: 'ffmpeg',  label: 'ffmpeg',  desc: 'Audio / video processing',    url: 'https://ffmpeg.org/download.html' },
]

function StatusDot({ status }) {
  const colours = {
    idle:       'rgba(255,255,255,0.18)',
    installing: 'rgba(245,158,11,0.85)',
    done:       'rgba(52,199,89,0.9)',
    error:      'rgba(255,69,58,0.9)',
  }
  return (
    <span style={{
      display: 'inline-block',
      width: 7, height: 7, borderRadius: '50%',
      background: colours[status] || colours.idle,
      animation: status === 'installing' ? 'dot-pulse 1.2s ease-in-out infinite' : 'none',
      flexShrink: 0,
    }} />
  )
}

function ToolRow({ tool, status, message }) {
  const labels = {
    idle:       <span style={{ color: 'rgba(255,255,255,0.28)' }}>Not installed</span>,
    installing: <span style={{ color: 'rgba(245,158,11,0.9)' }}>Installing…</span>,
    done:       <span style={{ color: 'rgba(52,199,89,0.9)' }}>Installed ✓</span>,
    error:      (
      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ color: 'rgba(255,69,58,0.9)' }}>Installation failed</span>
        <button
          onClick={() => window.electronAPI.openExternal(tool.url)}
          style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', textDecoration: 'underline', cursor: 'pointer' }}
        >
          Install manually
        </button>
      </span>
    ),
  }

  return (
    <div style={{
      display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
      padding: '14px 0',
      borderBottom: '0.5px solid rgba(255,255,255,0.07)',
    }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <StatusDot status={status} />
          <span style={{ fontSize: 13, fontWeight: 500, color: 'rgba(255,255,255,0.75)' }}>{tool.label}</span>
          <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>— {tool.desc}</span>
        </div>
        {status === 'installing' && message && (
          <p style={{ margin: '0 0 0 15px', fontSize: 10, color: 'rgba(255,255,255,0.25)', fontFamily: 'monospace', maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {message}
          </p>
        )}
      </div>
      <div style={{ fontSize: 12, flexShrink: 0, marginLeft: 16 }}>
        {labels[status] || labels.idle}
      </div>
    </div>
  )
}

function InstallScreen({ onNext }) {
  const [toolStatus, setToolStatus] = useState({ 'yt-dlp': 'idle', ffmpeg: 'idle' })
  const [toolMessage, setToolMessage] = useState({ 'yt-dlp': '', ffmpeg: '' })
  const [homebrewMsg, setHomebrewMsg] = useState('')
  const [installing, setInstalling]   = useState(false)
  const [showNext,   setShowNext]     = useState(false)
  const doneCount = useRef(0)

  useEffect(() => {
    window.electronAPI.onInstallStatus(({ tool, status, message }) => {
      if (tool === 'homebrew') {
        setHomebrewMsg(message)
        return
      }
      setToolStatus(prev => ({ ...prev, [tool]: status }))
      setToolMessage(prev => ({ ...prev, [tool]: message || '' }))

      if (status === 'done') {
        doneCount.current += 1
        if (doneCount.current >= 2) {
          setTimeout(() => setShowNext(true), 800)
        }
      }
    })
    return () => window.electronAPI.removeListeners('install-status')
  }, [])

  function handleInstall() {
    setInstalling(true)
    doneCount.current = 0
    setToolStatus({ 'yt-dlp': 'idle', ffmpeg: 'idle' })
    window.electronAPI.startInstall()
  }

  const anyError = Object.values(toolStatus).includes('error')
  const isMac    = window.electronAPI.platform === 'darwin'

  return (
    <Shell>
      <div style={{
        width: 520, maxWidth: '90vw',
        animation: 'onboard-screen-in 350ms cubic-bezier(0.34,1.3,0.64,1) 100ms both',
      }}>
        {/* Header */}
        <div style={{ marginBottom: 28, textAlign: 'center' }}>
          <h2 style={{ margin: '0 0 8px', fontSize: 22, fontWeight: 700, color: 'rgba(255,255,255,0.88)', letterSpacing: '-0.4px' }}>
            Setting up UniFetch
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: 'rgba(255,255,255,0.35)' }}>
            We need two tools to download videos. We'll install them automatically.
          </p>
        </div>

        {/* Tool rows */}
        <div style={{ background: 'rgba(18,18,22,0.9)', border: '0.5px solid rgba(255,255,255,0.1)', borderRadius: 14, padding: '0 18px', marginBottom: 20 }}>
          {TOOLS.map(tool => (
            <ToolRow key={tool.id} tool={tool} status={toolStatus[tool.id]} message={toolMessage[tool.id]} />
          ))}
        </div>

        {/* Homebrew note on mac when installing */}
        {isMac && installing && !anyError && (
          <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.22)', textAlign: 'center', margin: '0 0 16px' }}>
            {homebrewMsg || 'This may take a few minutes on first install'}
          </p>
        )}

        {/* Buttons */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12 }}>
          {!installing && !showNext && (
            <CTAButton onClick={handleInstall}>
              Install Automatically
            </CTAButton>
          )}
          {installing && !showNext && !anyError && (
            <CTAButton disabled>Installing…</CTAButton>
          )}
          {showNext && (
            <div style={{ animation: 'modal-in 280ms cubic-bezier(0.34,1.3,0.64,1) both' }}>
              <CTAButton onClick={onNext}>Next →</CTAButton>
            </div>
          )}
          {anyError && (
            <CTAButton onClick={handleInstall}>Retry</CTAButton>
          )}
        </div>
      </div>
    </Shell>
  )
}

// ── Screen 3 — All set ────────────────────────────────────────────────────────

function AllSetScreen({ onDone, message }) {
  return (
    <Shell>
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, textAlign: 'center',
        animation: 'onboard-screen-in 350ms cubic-bezier(0.34,1.3,0.64,1) 100ms both',
      }}>
        {/* Animated checkmark */}
        <div style={{
          width: 72, height: 72, borderRadius: '50%',
          background: 'rgba(52,199,89,0.12)',
          border: '1px solid rgba(52,199,89,0.25)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 32,
          animation: 'checkmark-pop 400ms cubic-bezier(0.34,1.56,0.64,1) both',
        }}>
          ✓
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h2 style={{ margin: 0, fontSize: 26, fontWeight: 700, color: 'rgba(255,255,255,0.9)', letterSpacing: '-0.5px' }}>
            You're all set.
          </h2>
          <p style={{ margin: 0, fontSize: 14, color: 'rgba(255,255,255,0.38)' }}>
            {message || 'UniFetch is ready to download anything.'}
          </p>
        </div>
        <CTAButton onClick={onDone}>Start Using UniFetch →</CTAButton>
      </div>
    </Shell>
  )
}

// ── Transition wrapper ────────────────────────────────────────────────────────

function TransitionWrapper({ screen, children }) {
  const [displayed, setDisplayed] = useState(screen)
  const [outgoing,  setOutgoing]  = useState(null)
  const [incoming,  setIncoming]  = useState(null)

  useEffect(() => {
    if (screen === displayed) return
    setOutgoing(displayed)
    setIncoming(screen)
    const t = setTimeout(() => {
      setDisplayed(screen)
      setOutgoing(null)
      setIncoming(null)
    }, 300)
    return () => clearTimeout(t)
  }, [screen])

  return <>{children(displayed, outgoing, incoming)}</>
}

// ── Main OnboardingFlow export ────────────────────────────────────────────────

export default function OnboardingFlow({ deps, onComplete }) {
  // deps: { ytdlp: bool, ffmpeg: bool } — already checked by App before mounting this
  const allInstalled = deps.ytdlp && deps.ffmpeg

  // If both already installed, skip install screen
  const [screen, setScreen]       = useState('welcome')
  const [allSetMsg, setAllSetMsg] = useState('')

  // Auto-advance from welcome when everything's already installed
  useEffect(() => {
    if (allInstalled && screen === 'welcome') {
      const t = setTimeout(() => {
        setAllSetMsg("Everything's already installed. You're good to go.")
        setScreen('allset')
      }, 1500)
      return () => clearTimeout(t)
    }
  }, [allInstalled, screen])

  function goToInstall() { setScreen('install') }
  function goToAllSet()  { setScreen('allset')  }
  async function finish() {
    await window.electronAPI.completeOnboarding()
    onComplete()
  }

  return (
    <>
      {screen === 'welcome' && (
        <WelcomeScreen onNext={allInstalled ? undefined : goToInstall} />
      )}
      {screen === 'install' && (
        <InstallScreen onNext={goToAllSet} />
      )}
      {screen === 'allset' && (
        <AllSetScreen onDone={finish} message={allSetMsg} />
      )}
    </>
  )
}
