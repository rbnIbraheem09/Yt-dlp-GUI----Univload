import React, { useState, useEffect, useCallback, useRef } from 'react'

const FORMAT_LABELS = {
  'mp4-best': 'Best Quality',
  '4k':       '4K Ultra HD',
  '1080p':    '1080p MP4',
  '720p':     '720p MP4',
  '480p':     '480p MP4',
  'm4a':      'M4A Audio',
  'mp3':      'MP3 Audio',
}

function formatDate(iso) {
  const d    = new Date(iso)
  const now  = new Date()
  const mins = Math.floor((now - d) / 60000)
  if (mins < 1)  return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24)  return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 7)  return `${days}d ago`
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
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

export default function HistoryOverlay({ onClose }) {
  const [history,  setHistory]  = useState([])
  const [loading,  setLoading]  = useState(true)
  const [clearing, setClearing] = useState(false)
  const [closing,  setClosing]  = useState(false)
  const timerRef = useRef(null)

  const fetchHistory = useCallback(async () => {
    const items = await window.electronAPI.getHistory()
    setHistory(items)
    setLoading(false)
  }, [])

  useEffect(() => {
    fetchHistory()
    window.electronAPI.onHistoryUpdated(fetchHistory)
    return () => window.electronAPI.removeListeners('history-updated')
  }, [fetchHistory])

  function dismiss() {
    setClosing(true)
    timerRef.current = setTimeout(onClose, 200)
  }
  useEffect(() => () => clearTimeout(timerRef.current), [])

  async function handleClear() {
    setClearing(true)
    await window.electronAPI.clearHistory()
    setHistory([])
    setClearing(false)
  }

  async function handleReveal(p) {
    await window.electronAPI.revealInFinder(p)
  }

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
        background: 'rgba(0,0,0,0.6)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        zIndex: 1000,
        ...backdropAnim,
      }}
    >
      {/* Panel — stopPropagation so clicking inside doesn't close the modal */}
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
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, paddingRight: 36 }}>
          <span style={{ fontSize: 16, fontWeight: 600, color: 'rgba(255,255,255,0.85)' }}>History</span>
          {history.length > 0 && (
            <button
              onClick={handleClear}
              disabled={clearing}
              style={{ fontSize: 12, color: clearing ? 'rgba(255,255,255,0.2)' : 'rgba(255,80,80,0.65)', cursor: 'pointer', transition: 'color 150ms' }}
            >
              {clearing ? 'Clearing…' : 'Clear all'}
            </button>
          )}
        </div>

        {/* List */}
        {loading && (
          <p style={{ textAlign: 'center', color: 'rgba(255,255,255,0.2)', fontSize: 13, padding: '32px 0' }}>Loading…</p>
        )}
        {!loading && history.length === 0 && (
          <p style={{ textAlign: 'center', color: 'rgba(255,255,255,0.2)', fontSize: 13, padding: '32px 0' }}>No downloads yet.</p>
        )}
        {!loading && history.map((item, i) => (
          <div
            key={item.id}
            style={{
              display: 'flex', alignItems: 'center', gap: 12,
              padding: '11px 0',
              borderBottom: i < history.length - 1 ? '0.5px solid rgba(255,255,255,0.06)' : 'none',
            }}
          >
            {/* Format pill */}
            <span style={{
              fontSize: 10, fontWeight: 500,
              color: 'rgba(255,255,255,0.4)',
              background: 'rgba(255,255,255,0.06)',
              borderRadius: 6, padding: '3px 7px',
              flexShrink: 0, whiteSpace: 'nowrap',
            }}>
              {FORMAT_LABELS[item.formatId] || item.formatId}
            </span>

            {/* Title + filename */}
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.75)', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {item.title}
              </p>
              <p style={{ fontSize: 10, color: 'rgba(255,255,255,0.25)', margin: '2px 0 0', fontFamily: 'monospace', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {item.outputPath ? item.outputPath.split('/').pop() : item.url}
              </p>
            </div>

            {/* Timestamp */}
            <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.22)', flexShrink: 0 }}>
              {formatDate(item.timestamp)}
            </span>

            {/* Show in Finder */}
            {item.outputPath && (
              <button
                onClick={() => handleReveal(item.outputPath)}
                style={{
                  fontSize: 11, color: 'rgba(255,255,255,0.35)',
                  border: '0.5px solid rgba(255,255,255,0.1)',
                  borderRadius: 7, padding: '4px 10px',
                  cursor: 'pointer', flexShrink: 0, whiteSpace: 'nowrap',
                  transition: 'color 150ms, border-color 150ms',
                }}
              >
                Show in Finder
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
