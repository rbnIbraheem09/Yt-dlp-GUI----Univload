import React, { useState, useEffect, useCallback } from 'react'

const FORMAT_LABELS = {
  'mp4-best': 'MP4 Best',
  '1080p':    '1080p MP4',
  '720p':     '720p MP4',
  '480p':     '480p MP4',
  'm4a':      'M4A Audio',
  'mp3':      'MP3 Audio',
}

function formatDate(isoString) {
  const d = new Date(isoString)
  const now = new Date()
  const diffMs = now - d
  const diffMins = Math.floor(diffMs / 60000)
  const diffHours = Math.floor(diffMs / 3600000)
  const diffDays = Math.floor(diffMs / 86400000)

  if (diffMins < 1)    return 'Just now'
  if (diffMins < 60)   return `${diffMins}m ago`
  if (diffHours < 24)  return `${diffHours}h ago`
  if (diffDays < 7)    return `${diffDays}d ago`

  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: diffDays > 365 ? 'numeric' : undefined })
}

export default function HistoryList() {
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(true)
  const [clearing, setClearing] = useState(false)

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

  async function handleClear() {
    setClearing(true)
    await window.electronAPI.clearHistory()
    setHistory([])
    setClearing(false)
  }

  async function handleReveal(outputPath) {
    await window.electronAPI.revealInFinder(outputPath)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16" style={{ color: 'rgba(255,255,255,0.2)', fontSize: 14 }}>
        Loading…
      </div>
    )
  }

  if (history.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3 text-center">
        <div className="text-3xl select-none" style={{ opacity: 0.15 }}>🕐</div>
        <p style={{ color: 'rgba(255,255,255,0.25)', fontSize: 14 }}>No downloads yet.</p>
        <p style={{ color: 'rgba(255,255,255,0.18)', fontSize: 12 }}>Completed downloads will appear here.</p>
      </div>
    )
  }

  return (
    <div className="space-y-3 animate-view-in">
      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)' }}>
          {history.length} download{history.length !== 1 ? 's' : ''}
        </p>
        <button
          onClick={handleClear}
          disabled={clearing}
          style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)', opacity: clearing ? 0.4 : 1, transition: 'color 150ms' }}
        >
          {clearing ? 'Clearing…' : 'Clear history'}
        </button>
      </div>

      {/* List */}
      <div className="space-y-2">
        {history.map(item => (
          <div
            key={item.id}
            className="glass flex items-center gap-4"
            style={{ padding: '12px 16px', borderRadius: 12 }}
          >
            {/* Format badge */}
            <div className="flex-shrink-0 text-center" style={{ width: 64 }}>
              <span
                className="font-mono"
                style={{
                  fontSize: 10,
                  fontWeight: 500,
                  color: 'rgba(255,255,255,0.35)',
                  background: 'rgba(255,255,255,0.06)',
                  borderRadius: 8,
                  padding: '3px 8px',
                  display: 'inline-block',
                }}
              >
                {FORMAT_LABELS[item.formatId] || item.formatId}
              </span>
            </div>

            {/* Title + meta */}
            <div className="flex-1 min-w-0">
              <p className="truncate" style={{ fontSize: 13, color: 'rgba(255,255,255,0.8)' }}>{item.title}</p>
              <p className="font-mono truncate mt-0.5" style={{ fontSize: 10, color: 'rgba(255,255,255,0.25)' }}>
                {item.outputPath ? item.outputPath.split('/').pop() : item.url}
              </p>
            </div>

            {/* Timestamp + action */}
            <div className="flex-shrink-0 flex items-center gap-3">
              <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)' }}>{formatDate(item.timestamp)}</span>
              {item.outputPath && (
                <button
                  onClick={() => handleReveal(item.outputPath)}
                  style={{
                    fontSize: 11,
                    color: 'rgba(255,255,255,0.3)',
                    border: '0.5px solid rgba(255,255,255,0.12)',
                    borderRadius: 8,
                    padding: '4px 10px',
                    transition: 'color 150ms, border-color 150ms',
                  }}
                  title="Show in Finder"
                >
                  Show in Finder
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
