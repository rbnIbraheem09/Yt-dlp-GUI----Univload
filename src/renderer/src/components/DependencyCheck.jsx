import React, { useState } from 'react'

export default function DependencyCheck({ missing, onRecheck }) {
  const [checking, setChecking] = useState(false)
  const needsYtdlp  = missing.includes('yt-dlp')
  const needsFfmpeg = missing.includes('ffmpeg')

  async function handleRecheck() {
    setChecking(true)
    await onRecheck()
    setChecking(false)
  }

  return (
    <div style={{
      minHeight: '100vh', background: '#0a0a0a', color: 'white',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      padding: 40, position: 'relative', overflow: 'hidden',
    }}>
      {/* Orbs */}
      <div style={{ position: 'absolute', width: 400, height: 400, borderRadius: '50%', background: 'rgba(70,20,160,0.2)', filter: 'blur(80px)', top: -80, left: -60, pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', width: 300, height: 300, borderRadius: '50%', background: 'rgba(160,20,60,0.12)', filter: 'blur(80px)', bottom: -60, right: -40, pointerEvents: 'none' }} />

      <div style={{ position: 'relative', width: '100%', maxWidth: 480 }}>

        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: 52, height: 52, borderRadius: '50%',
            background: 'rgba(245,158,11,0.1)', border: '0.5px solid rgba(245,158,11,0.2)',
            fontSize: 22, marginBottom: 16,
          }}>⚠</div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: '0 0 10px', color: 'rgba(255,255,255,0.9)' }}>
            Missing dependencies
          </h1>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', lineHeight: 1.6, margin: 0 }}>
            {missing.length === 2
              ? 'yt-dlp and ffmpeg are both required but not found.'
              : `${missing[0]} is required but was not found.`}{' '}
            Install below, then click Check Again.
          </p>
        </div>

        {needsYtdlp && (
          <div style={{ background: 'rgba(18,18,22,0.92)', border: '0.5px solid rgba(255,255,255,0.1)', borderRadius: 16, padding: 18, marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: 13, fontWeight: 500 }}>yt-dlp — not found</span>
              <button
                onClick={() => window.electronAPI.openExternal('https://github.com/yt-dlp/yt-dlp/releases')}
                style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', cursor: 'pointer' }}
              >
                Releases ↗
              </button>
            </div>
            <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', margin: '0 0 8px' }}>Install via Homebrew:</p>
            <code style={{ display: 'block', background: 'rgba(0,0,0,0.3)', borderRadius: 8, padding: '8px 12px', fontSize: 12, fontFamily: 'monospace', color: 'rgba(255,255,255,0.6)', userSelect: 'all' }}>
              brew install yt-dlp
            </code>
          </div>
        )}

        {needsFfmpeg && (
          <div style={{ background: 'rgba(18,18,22,0.92)', border: '0.5px solid rgba(255,255,255,0.1)', borderRadius: 16, padding: 18, marginBottom: 12 }}>
            <p style={{ fontSize: 13, fontWeight: 500, margin: '0 0 10px' }}>ffmpeg — not found</p>
            <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', margin: '0 0 8px' }}>Install via Homebrew:</p>
            <code style={{ display: 'block', background: 'rgba(0,0,0,0.3)', borderRadius: 8, padding: '8px 12px', fontSize: 12, fontFamily: 'monospace', color: 'rgba(255,255,255,0.6)', userSelect: 'all' }}>
              brew install ffmpeg
            </code>
          </div>
        )}

        <p style={{ textAlign: 'center', fontSize: 11, color: 'rgba(255,255,255,0.2)', marginBottom: 20 }}>
          Don't have Homebrew?{' '}
          <button
            onClick={() => window.electronAPI.openExternal('https://brew.sh')}
            style={{ color: 'rgba(255,255,255,0.35)', textDecoration: 'underline', cursor: 'pointer', fontSize: 11 }}
          >
            brew.sh
          </button>
          {' '}— takes 2 minutes to install.
        </p>

        <button
          onClick={handleRecheck}
          disabled={checking}
          style={{
            width: '100%', padding: '12px 0', borderRadius: 14, fontSize: 14, fontWeight: 600,
            background: checking ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.1)',
            border: '0.5px solid rgba(255,255,255,0.15)',
            color: 'rgba(255,255,255,0.85)', cursor: checking ? 'not-allowed' : 'pointer',
            transition: 'background 150ms',
          }}
        >
          {checking ? 'Checking…' : 'Check Again'}
        </button>
      </div>
    </div>
  )
}
