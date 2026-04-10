import React from 'react'

function formatDuration(seconds) {
  if (!seconds) return null
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = Math.floor(seconds % 60)
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }
  return `${m}:${String(s).padStart(2, '0')}`
}

// Skeleton shown while yt-dlp --dump-json is running.
// Uses the spring-in animation so it enters the same way as the real card.
function Skeleton() {
  return (
    <div className="glass animate-spring-in p-4 flex items-center gap-4">
      <div
        className="rounded-xl flex-shrink-0"
        style={{
          width: 112, height: 64,
          background: 'rgba(255,255,255,0.06)',
          animation: 'pulse 2s ease-in-out infinite',
        }}
      />
      <div className="flex-1 space-y-2.5">
        <div className="rounded-lg" style={{ height: 14, width: '75%', background: 'rgba(255,255,255,0.06)', animation: 'pulse 2s ease-in-out infinite' }} />
        <div className="rounded-lg" style={{ height: 11, width: '33%', background: 'rgba(255,255,255,0.06)', animation: 'pulse 2s ease-in-out infinite' }} />
      </div>
    </div>
  )
}

export default function VideoPreviewCard({ info, loading, error }) {
  if (loading) return <Skeleton />

  if (error) {
    return (
      <div className="glass animate-spring-in px-5 py-4">
        <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.25)' }}>
          Could not fetch video info — check the URL or try a different link.
        </p>
      </div>
    )
  }

  if (!info) return null

  const duration = formatDuration(info.duration)

  return (
    // Spring entrance with slight overshoot — feels Apple-like
    <div className="glass animate-spring-in p-4 flex items-center gap-4">
      {/* Thumbnail fades in 100ms after the card appears */}
      {info.thumbnail ? (
        <img
          src={info.thumbnail}
          alt=""
          className="rounded-xl object-cover flex-shrink-0 animate-thumbnail"
          style={{ width: 112, height: 64, background: 'rgba(255,255,255,0.06)' }}
        />
      ) : (
        <div
          className="rounded-xl flex-shrink-0 flex items-center justify-center animate-thumbnail"
          style={{ width: 112, height: 64, background: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.2)', fontSize: 20 }}
        >
          ▶
        </div>
      )}

      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="font-medium leading-snug line-clamp-2" style={{ fontSize: 13, color: 'rgba(255,255,255,0.85)' }}>
          {info.title}
        </p>
        <div className="flex items-center gap-2 mt-1.5">
          {info.uploader && (
            <span className="truncate" style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)' }}>{info.uploader}</span>
          )}
          {duration && (
            <>
              <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.2)' }}>·</span>
              <span className="font-mono flex-shrink-0" style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)' }}>{duration}</span>
            </>
          )}
        </div>
      </div>

      {/* Ready badge */}
      <div className="flex-shrink-0 flex items-center gap-1" style={{ fontSize: 11, fontWeight: 500, color: 'rgba(52,199,89,0.8)' }}>
        <span>✓</span>
        <span>Ready</span>
      </div>
    </div>
  )
}
