import React, { useState } from 'react'

const YTDLP_RELEASES_URL = 'https://github.com/yt-dlp/yt-dlp/releases/tag/2026.03.17'

function CodeBlock({ children }) {
  return (
    <code
      className="log-box font-mono block select-all"
      style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)', display: 'block' }}
    >
      {children}
    </code>
  )
}

export default function DependencyCheck({ missing, onRecheck }) {
  const [checking, setChecking] = useState(false)
  const needsYtdlp = missing.includes('yt-dlp')
  const needsFfmpeg = missing.includes('ffmpeg')

  async function handleRecheck() {
    setChecking(true)
    await onRecheck()
    setChecking(false)
  }

  function openExternal(url) {
    window.electronAPI.openExternal(url)
  }

  return (
    <div className="min-h-screen text-white flex flex-col items-center justify-center p-10" style={{ position: 'relative', zIndex: 1 }}>
      <div className="w-full max-w-lg space-y-6">

        {/* Icon + heading */}
        <div className="text-center space-y-3">
          <div
            className="inline-flex items-center justify-center rounded-2xl"
            style={{
              width: 56,
              height: 56,
              background: 'rgba(245,158,11,0.1)',
              border: '0.5px solid rgba(245,158,11,0.2)',
              fontSize: 22,
            }}
          >
            ⚠
          </div>
          <h1 style={{ fontSize: 20, fontWeight: 600, color: 'rgba(255,255,255,0.9)' }}>Missing dependencies</h1>
          <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', lineHeight: 1.6 }}>
            {missing.length === 2
              ? 'yt-dlp and ffmpeg are both required but not found on your system.'
              : `${missing[0]} is required but was not found on your system.`}
            {' '}Install them below and click Check Again.
          </p>
        </div>

        {/* yt-dlp install instructions */}
        {needsYtdlp && (
          <div className="glass p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'rgba(220,50,50,0.8)', display: 'inline-block', flexShrink: 0 }} />
                <span style={{ fontSize: 13, fontWeight: 500, color: 'rgba(255,255,255,0.8)' }}>yt-dlp — not found</span>
              </div>
              <button
                onClick={() => openExternal(YTDLP_RELEASES_URL)}
                style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', transition: 'color 150ms' }}
              >
                View releases ↗
              </button>
            </div>
            <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)' }}>Install via Homebrew (recommended):</p>
            <CodeBlock>brew install yt-dlp</CodeBlock>
          </div>
        )}

        {/* ffmpeg install instructions */}
        {needsFfmpeg && (
          <div className="glass p-5 space-y-3">
            <div className="flex items-center gap-2">
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'rgba(220,50,50,0.8)', display: 'inline-block', flexShrink: 0 }} />
              <span style={{ fontSize: 13, fontWeight: 500, color: 'rgba(255,255,255,0.8)' }}>ffmpeg — not found</span>
            </div>
            <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)' }}>
              ffmpeg is used to merge video and audio streams. Install via Homebrew:
            </p>
            <CodeBlock>brew install ffmpeg</CodeBlock>
          </div>
        )}

        {/* Don't have Homebrew? */}
        <p className="text-center" style={{ fontSize: 11, color: 'rgba(255,255,255,0.2)' }}>
          Don't have Homebrew?{' '}
          <button
            onClick={() => openExternal('https://brew.sh')}
            style={{ color: 'rgba(255,255,255,0.35)', textDecoration: 'underline', transition: 'color 150ms' }}
          >
            brew.sh
          </button>
          {' '}— it's the standard macOS package manager, takes 2 minutes to install.
        </p>

        {/* Check again button */}
        <button
          onClick={handleRecheck}
          disabled={checking}
          className="btn-download w-full py-3 text-white font-semibold rounded-xl"
          style={{ fontSize: 14, opacity: checking ? 0.5 : 1, cursor: checking ? 'not-allowed' : 'pointer' }}
        >
          {checking ? 'Checking…' : 'Check Again'}
        </button>

      </div>
    </div>
  )
}
