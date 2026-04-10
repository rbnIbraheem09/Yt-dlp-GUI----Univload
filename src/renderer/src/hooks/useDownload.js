import { useState, useEffect } from 'react'

// All the format options the UI exposes, mapped to the IDs downloader.js understands.
export const FORMAT_OPTIONS = [
  { id: 'mp4-best', label: 'Best Quality',  sub: 'MP4 · up to 1080p'  },
  { id: '4k',       label: '4K Ultra HD',   sub: 'WebM · VP9/AV1'     },
  { id: '1080p',    label: '1080p',         sub: 'MP4'                },
  { id: '720p',     label: '720p',          sub: 'MP4'                },
  { id: '480p',     label: '480p',          sub: 'MP4'                },
  { id: 'm4a',      label: 'M4A Audio',     sub: 'Best for Apple Music' },
  { id: 'mp3',      label: 'MP3 Audio',     sub: 'Universal'          },
]

const INITIAL_STATE = {
  status: 'idle',    // 'idle' | 'downloading' | 'processing' | 'complete' | 'error'
  percent: 0,
  speed: '',
  eta: '',
  total: '',
  log: [],
  error: '',
}

export function useDownload() {
  const [state, setState] = useState(INITIAL_STATE)

  useEffect(() => {
    const api = window.electronAPI

    api.onProgress(({ percent, speed, eta, total }) => {
      setState(prev => ({ ...prev, status: 'downloading', percent, speed, eta, total }))
    })

    api.onLog((line) => {
      setState(prev => ({ ...prev, log: [...prev.log.slice(-99), line] }))
    })

    api.onStatus((status) => {
      setState(prev => ({ ...prev, status }))
    })

    api.onComplete(() => {
      setState(prev => ({ ...prev, status: 'complete', percent: 100, speed: '', eta: '' }))
    })

    api.onError((err) => {
      setState(prev => ({ ...prev, status: 'error', error: err }))
    })

    // Clean up all listeners when the app closes / component unmounts
    return () => {
      ;['download-progress', 'download-log', 'download-status', 'download-complete', 'download-error']
        .forEach(ch => api.removeListeners(ch))
    }
  }, [])

  function startDownload(url, formatId, outputDir, title) {
    setState({ ...INITIAL_STATE, status: 'downloading', log: [] })
    window.electronAPI.startDownload({ url, formatId, outputDir, title: title || null })
  }

  function cancelDownload() {
    window.electronAPI.cancelDownload()
    setState(INITIAL_STATE)
  }

  function reset() {
    setState(INITIAL_STATE)
  }

  return { ...state, startDownload, cancelDownload, reset }
}
