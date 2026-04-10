import React, { useState } from 'react'
import iconSrc from '../assets/icon.png'

export default function AppIcon({ size = 44 }) {
  const [hov, setHov] = useState(false)
  return (
    <img
      src={iconSrc}
      alt="UniFetch"
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      draggable={false}
      style={{
        width: size, height: size,
        borderRadius: '22%',
        transform: hov ? 'translateY(-3px) scale(1.08)' : 'translateY(0) scale(1)',
        transition: 'transform 0.35s cubic-bezier(0.34,1.56,0.64,1)',
        boxShadow: hov ? '0 8px 24px rgba(0,0,0,0.4)' : 'none',
        cursor: 'default',
        WebkitAppRegion: 'no-drag',
        userSelect: 'none',
        flexShrink: 0,
      }}
    />
  )
}
