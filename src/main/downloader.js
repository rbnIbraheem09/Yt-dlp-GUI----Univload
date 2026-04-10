const { spawn, exec } = require('child_process')
const path = require('path')
const os = require('os')

// Extend PATH so yt-dlp and ffmpeg are found even without a full shell environment.
const spawnEnv = {
  ...process.env,
  PATH: [
    process.env.PATH,
    '/usr/local/bin',
    '/opt/homebrew/bin',
    '/opt/homebrew/sbin',
  ].filter(Boolean).join(':'),
}

// ── Dependency check ─────────────────────────────────────────────────────────

function checkTool(command) {
  return new Promise(resolve => {
    exec(command, { env: spawnEnv }, (err) => resolve(!err))
  })
}

async function checkDependencies() {
  const [ytdlp, ffmpeg] = await Promise.all([
    checkTool('yt-dlp --version'),
    checkTool('ffmpeg -version'),
  ])
  return { ytdlp, ffmpeg }
}

// ── Version strings ───────────────────────────────────────────────────────────

function getVersions() {
  return new Promise((resolve) => {
    const result = { ytdlp: null, ffmpeg: null }
    let pending = 2

    exec('yt-dlp --version', { env: spawnEnv }, (err, stdout) => {
      if (!err) result.ytdlp = stdout.trim()
      if (--pending === 0) resolve(result)
    })

    exec('ffmpeg -version', { env: spawnEnv }, (err, stdout) => {
      if (!err) {
        // First line is: "ffmpeg version 6.0 Copyright …" — pull the version token
        const firstLine = stdout.split('\n')[0] || ''
        const match = firstLine.match(/version\s+(\S+)/)
        result.ffmpeg = match ? match[1] : firstLine.slice(0, 30)
      }
      if (--pending === 0) resolve(result)
    })
  })
}

// ── Self-update ───────────────────────────────────────────────────────────────

function runUpdate({ onLog, onComplete, onError }) {
  const proc = spawn('yt-dlp', ['-U'], { env: spawnEnv })

  const handleLines = (data) => {
    data.toString().split('\n').forEach(line => {
      const t = line.trim()
      if (t) onLog(t)
    })
  }

  proc.stdout.on('data', handleLines)
  proc.stderr.on('data', handleLines)

  proc.on('close', (code) => {
    if (code === 0) onComplete()
    else onError(`yt-dlp -U exited with code ${code}`)
  })

  proc.on('error', (err) => onError(err.message))

  return proc
}

// ── Video info fetch ──────────────────────────────────────────────────────────

function fetchVideoInfo(url) {
  return new Promise((resolve, reject) => {
    const proc = spawn('yt-dlp', ['--dump-json', '--no-playlist', url], { env: spawnEnv })
    let output = ''
    proc.stdout.on('data', d => { output += d.toString() })
    proc.on('close', (code) => {
      if (code === 0 && output.trim()) {
        try {
          const json = JSON.parse(output)
          resolve({
            title:     json.title     || 'Unknown title',
            thumbnail: json.thumbnail || null,
            duration:  json.duration  || null,
            uploader:  json.uploader  || json.channel || null,
            height:    json.height    || null,   // max resolution of the video
          })
        } catch {
          reject(new Error('Could not parse video info'))
        }
      } else {
        reject(new Error('yt-dlp failed to fetch info'))
      }
    })
    proc.on('error', () => reject(new Error('Could not launch yt-dlp')))
  })
}

// ── Download ──────────────────────────────────────────────────────────────────

function buildArgs(url, formatId, outputDir) {
  const outputTemplate = path.join(outputDir, '%(title)s.%(ext)s')
  const common = ['--newline', '--no-playlist', '-o', outputTemplate]

  switch (formatId) {
    case 'mp3':
      return ['-t', 'mp3', '--embed-thumbnail', '--embed-metadata', ...common, url]
    case 'm4a':
      return ['-x', '--audio-format', 'm4a', '--embed-thumbnail', '--embed-metadata', ...common, url]
    case '4k':
      return [
        '-f', 'bestvideo[height<=2160][vcodec^=vp9]+bestaudio/bestvideo[height<=2160][vcodec^=av01]+bestaudio/bestvideo[height<=2160]+bestaudio/best',
        '--merge-output-format', 'webm',
        ...common, url,
      ]
    case '1080p':
      return ['-f', 'bestvideo[height<=1080]+bestaudio', '--merge-output-format', 'mp4', ...common, url]
    case '720p':
      return ['-f', 'bestvideo[height<=720]+bestaudio', '--merge-output-format', 'mp4', ...common, url]
    case '480p':
      return ['-f', 'bestvideo[height<=480]+bestaudio', '--merge-output-format', 'mp4', ...common, url]
    case 'mp4-best':
    default:
      return [
        '-f', 'bestvideo[ext=mp4][height<=1080]+bestaudio[ext=m4a]',
        '--merge-output-format', 'mp4',
        ...common, url,
      ]
  }
}

function parseLine(line) {
  const progressMatch = line.match(
    /\[download\]\s+(\d+\.?\d*)%\s+of\s+([\d.]+\S+)\s+at\s+([\d.]+\S+)\s+ETA\s+(\S+)/
  )
  if (progressMatch) {
    return { type: 'progress', percent: parseFloat(progressMatch[1]), total: progressMatch[2], speed: progressMatch[3], eta: progressMatch[4] }
  }
  if (line.includes('[Merger]') || line.includes('[ffmpeg]') || line.includes('[fixup]') ||
      line.includes('[ExtractAudio]') || line.includes('[EmbedThumbnail]') ||
      line.includes('[MetadataFromField]') || line.includes('[Metadata]')) {
    return { type: 'processing' }
  }
  return { type: 'log' }
}

function startDownload({ url, formatId, outputDir }, { onProgress, onLog, onStatus, onComplete, onError }) {
  const resolvedOutputDir = outputDir || path.join(os.homedir(), 'Downloads')
  const args = buildArgs(url, formatId, resolvedOutputDir)

  let proc
  try {
    proc = spawn('yt-dlp', args, { env: spawnEnv })
  } catch (err) {
    onError('Failed to launch yt-dlp. Is it installed?')
    return null
  }

  proc.stdout.on('data', (data) => {
    for (const line of data.toString().split('\n')) {
      const trimmed = line.trim()
      if (!trimmed) continue
      onLog(trimmed)
      const parsed = parseLine(trimmed)
      if (parsed.type === 'progress') {
        onProgress({ percent: parsed.percent, speed: parsed.speed, eta: parsed.eta, total: parsed.total })
      } else if (parsed.type === 'processing') {
        onStatus('processing')
      }
    }
  })

  proc.stderr.on('data', (data) => {
    const text = data.toString().trim()
    if (text) onLog(`[err] ${text}`)
  })

  proc.on('error', (err) => {
    onError(`Could not launch yt-dlp: ${err.message}. Make sure it is installed.`)
  })

  proc.on('close', (code) => {
    if (code === 0) onComplete()
    else if (code !== null) onError(`yt-dlp exited with code ${code}. See the log below for details.`)
  })

  return proc
}

module.exports = { startDownload, checkDependencies, fetchVideoInfo, getVersions, runUpdate }
