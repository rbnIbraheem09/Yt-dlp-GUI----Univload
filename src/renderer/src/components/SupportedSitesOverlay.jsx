import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'

const ITEM_H    = 37   // px — fixed row height for virtual scroll calculation
const OVERSCAN  = 20   // extra rows above + below viewport

// ── Text highlight helper ─────────────────────────────────────────────────────

function HighlightedName({ name, query }) {
  if (!query) return <span>{name}</span>
  const idx = name.toLowerCase().indexOf(query.toLowerCase())
  if (idx === -1) return <span>{name}</span>
  return (
    <span>
      {name.slice(0, idx)}
      <span style={{ color: 'rgba(255,255,255,0.95)', background: 'rgba(255,255,255,0.12)', borderRadius: 3, padding: '0 2px' }}>
        {name.slice(idx, idx + query.length)}
      </span>
      {name.slice(idx + query.length)}
    </span>
  )
}

// ── Virtual list ──────────────────────────────────────────────────────────────

function VirtualList({ items, query, activeIdx }) {
  const scrollRef   = useRef(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [viewH,     setViewH]     = useState(400)

  // Keep active row in view when keyboard navigating
  useEffect(() => {
    if (activeIdx < 0 || !scrollRef.current) return
    const rowTop    = activeIdx * ITEM_H
    const rowBottom = rowTop + ITEM_H
    const { scrollTop: st, clientHeight: ch } = scrollRef.current
    if (rowTop < st)            scrollRef.current.scrollTop = rowTop
    else if (rowBottom > st + ch) scrollRef.current.scrollTop = rowBottom - ch
  }, [activeIdx])

  useEffect(() => {
    // Reset scroll on new search
    if (scrollRef.current) scrollRef.current.scrollTop = 0
    setScrollTop(0)
  }, [query])

  function onScroll(e) {
    setScrollTop(e.currentTarget.scrollTop)
  }

  useEffect(() => {
    if (!scrollRef.current) return
    const ro = new ResizeObserver(entries => {
      setViewH(entries[0].contentRect.height)
    })
    ro.observe(scrollRef.current)
    return () => ro.disconnect()
  }, [])

  const totalH   = items.length * ITEM_H
  const startIdx = Math.max(0, Math.floor(scrollTop / ITEM_H) - OVERSCAN)
  const endIdx   = Math.min(items.length, Math.ceil((scrollTop + viewH) / ITEM_H) + OVERSCAN)
  const visible  = items.slice(startIdx, endIdx)

  return (
    <div
      ref={scrollRef}
      onScroll={onScroll}
      style={{ flex: 1, overflowY: 'auto', position: 'relative' }}
    >
      {/* Full-height spacer so scrollbar size is correct */}
      <div style={{ height: totalH, position: 'relative' }}>
        <div style={{ position: 'absolute', top: startIdx * ITEM_H, left: 0, right: 0 }}>
          {visible.map((site, i) => {
            const realIdx = startIdx + i
            const isActive = realIdx === activeIdx
            return (
              <div
                key={site}
                style={{
                  height: ITEM_H,
                  display: 'flex', alignItems: 'center',
                  padding: '0 4px',
                  borderBottom: '0.5px solid rgba(255,255,255,0.05)',
                  fontSize: 13,
                  color: 'rgba(255,255,255,0.7)',
                  background: isActive ? 'rgba(255,255,255,0.07)' : 'transparent',
                  transition: 'background 80ms',
                  cursor: 'default',
                  userSelect: 'none',
                }}
                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)' }}
                onMouseLeave={e => { e.currentTarget.style.background = isActive ? 'rgba(255,255,255,0.07)' : 'transparent' }}
              >
                <HighlightedName name={site} query={query} />
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

// ── CloseButton (matches other overlays) ─────────────────────────────────────

function CloseButton({ onClick }) {
  const [hov, setHov] = useState(false)
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        width: 28, height: 28, borderRadius: '50%',
        background: hov ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.07)',
        border: '0.5px solid rgba(255,255,255,0.1)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'pointer', fontSize: 12,
        color: hov ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.5)',
        transition: 'background 150ms, color 150ms',
        flexShrink: 0,
      }}
    >✕</button>
  )
}

// ── Main overlay ──────────────────────────────────────────────────────────────

export default function SupportedSitesOverlay({ onClose }) {
  const [sites,    setSites]    = useState([])
  const [loading,  setLoading]  = useState(true)
  const [query,    setQuery]    = useState('')
  const [activeIdx,setActiveIdx] = useState(-1)
  const [closing,  setClosing]  = useState(false)
  const searchRef  = useRef(null)
  const timerRef   = useRef(null)

  // Load sites
  useEffect(() => {
    window.electronAPI.getSupportedSites().then(s => {
      setSites(s)
      setLoading(false)
    })
    // Autofocus search when modal opens
    setTimeout(() => searchRef.current?.focus(), 80)
    return () => clearTimeout(timerRef.current)
  }, [])

  // Keyboard: Escape closes, ⌘F/Ctrl+F focuses search, arrows navigate
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') { dismiss(); return }
      if (e.key === 'f' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        searchRef.current?.focus()
        return
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setActiveIdx(i => Math.min(filtered.length - 1, i + 1))
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setActiveIdx(i => Math.max(0, i - 1))
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])   // filtered captured via closure — re-run avoided intentionally; arrows update relative

  function dismiss() {
    setClosing(true)
    timerRef.current = setTimeout(onClose, 200)
  }

  const filtered = useMemo(() => {
    if (!query) return sites
    const q = query.toLowerCase()
    return sites.filter(s => s.toLowerCase().includes(q))
  }, [sites, query])

  // Reset active row on query change
  useEffect(() => { setActiveIdx(-1) }, [query])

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
          display: 'flex', flexDirection: 'column',
          padding: '24px 24px 0',
          position: 'relative',
          boxShadow: '0 32px 80px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.06)',
          ...modalAnim,
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14, paddingRight: 4 }}>
          <div>
            <p style={{ margin: 0, fontSize: 16, fontWeight: 600, color: 'rgba(255,255,255,0.85)' }}>
              Supported Sites
            </p>
            <p style={{ margin: '3px 0 0', fontSize: 11, color: 'rgba(255,255,255,0.28)' }}>
              {loading ? 'Loading…' : `${sites.length.toLocaleString()} sites supported`}
            </p>
          </div>
          <CloseButton onClick={dismiss} />
        </div>

        {/* Search bar */}
        <div style={{ marginBottom: 12 }}>
          <input
            ref={searchRef}
            type="text"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search sites…"
            style={{
              width: '100%',
              background: 'rgba(255,255,255,0.06)',
              border: '0.5px solid rgba(255,255,255,0.1)',
              borderRadius: 10,
              padding: '9px 14px',
              fontSize: 13,
              color: 'rgba(255,255,255,0.8)',
              outline: 'none',
              boxSizing: 'border-box',
            }}
          />
        </div>

        {/* Site list or states */}
        {loading && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8, paddingBottom: 24 }}>
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                className="shimmer-track"
                style={{ height: 24, borderRadius: 6, width: `${55 + (i * 17) % 40}%` }}
              />
            ))}
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingBottom: 32 }}>
            <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.22)', textAlign: 'center' }}>
              No sites found for '{query}'
            </p>
          </div>
        )}

        {!loading && filtered.length > 0 && (
          <VirtualList items={filtered} query={query} activeIdx={activeIdx} />
        )}

        {/* Bottom padding spacer inside scroll area */}
        {!loading && <div style={{ height: 16, flexShrink: 0 }} />}
      </div>
    </div>
  )
}
