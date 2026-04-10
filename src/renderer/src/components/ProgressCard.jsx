import React, { useRef, useEffect } from 'react'

const STATUS_CONFIG = {
  downloading: { label: 'Downloading…',            showAmber: false, showDot: true  },
  processing:  { label: 'Processing with ffmpeg…', showAmber: true,  showDot: true  },
  complete:    { label: 'Download complete!',       showAmber: false, showDot: false },
  error:       { label: 'Something went wrong',     showAmber: false, showDot: false },
}

export default function ProgressCard({ status, percent, speed, eta, total, log, error, outputDir, onCancel, onReset }) {
  const logRef = useRef(null)
  const barRef = useRef(null)
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.downloading

  // Auto-scroll log to bottom on new lines
  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight
    }
  }, [log])

  // Progress bar complete overshoot animation.
  // CSS can't animate from an unknown % to 103% and back, so JS handles this.
  useEffect(() => {
    if (status === 'complete' && barRef.current) {
      const bar = barRef.current
      bar.style.transition = 'none'
      bar.style.width = '103%'
      void bar.offsetWidth  // force reflow so the browser renders at 103%
      bar.style.transition = 'width 500ms cubic-bezier(0.34, 1.56, 0.64, 1)'
      bar.style.width = '100%'
    }
  }, [status])

  const displayPercent = status === 'complete' ? 100 : percent

  return (
    <div className="glass p-6 animate-spring-in-delayed" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* Header row — status label key-animates on each status change */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {/* Pulsing dot while active; solid bloom dot when complete */}
          {config.showDot && <span className="pulse-dot" />}
          {status === 'complete' && <span className="dot-complete" />}

          {/* Label slides in whenever status changes */}
          <span key={status} className="animate-status-text" style={{ fontSize: 13, fontWeight: 500, color: 'rgba(255,255,255,0.85)' }}>
            {status === 'complete' && (
              <span className="animate-checkmark" style={{ marginRight: 4, color: 'rgba(52,199,89,0.9)' }}>✓</span>
            )}
            {config.label}
          </span>
        </div>

        <div className="flex gap-3">
          {(status === 'downloading' || status === 'processing') && (
            <button
              onClick={onCancel}
              style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)', transition: 'color 150ms' }}
            >
              Cancel
            </button>
          )}
          {/* "Download another" fades in 400ms after the complete/error state mounts */}
          {(status === 'complete' || status === 'error') && (
            <button
              onClick={onReset}
              className="animate-action-btn"
              style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)' }}
            >
              Download another
            </button>
          )}
        </div>
      </div>

      {/* Progress bar
          - width transitions with smooth cubic-bezier when downloading/processing
          - JS handles the overshoot animation on complete (see useEffect above)
          - glow pulses while actively downloading */}
      <div className="progress-track">
        {config.showAmber ? (
          <div
            className="progress-fill-amber"
            style={{ width: `${displayPercent}%` }}
          />
        ) : (
          <div
            ref={barRef}
            className={`progress-fill${status === 'downloading' ? ' progress-fill-glow' : ''}`}
            style={status !== 'complete' ? { width: `${displayPercent}%` } : {}}
          />
        )}
      </div>

      {/* Stats row */}
      <div className="flex items-center justify-between" style={{ fontFamily: "'SF Mono','Menlo','Monaco','Courier New',monospace", fontSize: 11 }}>
        <span style={{ color: 'rgba(255,255,255,0.4)' }}>
          {status === 'processing'
            ? 'Merging streams…'
            : `${displayPercent.toFixed(1)}%${total ? ` of ${total}` : ''}`}
        </span>
        <span>
          {status === 'downloading' && speed && eta && (
            <span style={{ color: 'rgba(255,255,255,0.3)' }}>{speed}  ·  ETA {eta}</span>
          )}
          {status === 'complete' && (
            <span style={{ color: 'rgba(52,199,89,0.8)' }}>
              Saved to {outputDir ? outputDir.split('/').pop() : 'Downloads'}
            </span>
          )}
          {status === 'error' && (
            <span style={{ color: 'rgba(255,80,80,0.7)', fontFamily: 'inherit', textTransform: 'none' }}>{error}</span>
          )}
        </span>
      </div>

      {/* Log output */}
      <div ref={logRef} className="log-box">
        {log.length === 0 ? (
          <p className="log-line">Waiting for output…</p>
        ) : (
          log.map((line, i) => (
            <p
              key={i}
              className={`log-line ${
                line.startsWith('[err]')
                  ? 'log-line-error'
                  : i === log.length - 1
                    ? 'log-line-active'
                    : ''
              }`}
            >
              {line}
            </p>
          ))
        )}
      </div>

    </div>
  )
}
