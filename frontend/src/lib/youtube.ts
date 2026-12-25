/**
 * Utilities for extracting YouTube video IDs and building privacy-enhanced embed URLs.
 */

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
  'www.youtu.be',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
])

export function extractYouTubeId(input?: string | null): string | null {
  if (!input || typeof input !== 'string') return null
  const trimmed = input.trim()
  if (!trimmed) return null

  if (YOUTUBE_ID_REGEX.test(trimmed)) {
    return trimmed
  }

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return null
  }

  const host = parsed.hostname.toLowerCase()
  if (!YOUTUBE_HOSTS.has(host)) {
    return null
  }

  if (host === 'youtu.be' || host === 'www.youtu.be') {
    const candidate = parsed.pathname.split('/').filter(Boolean)[0]
    return candidate && YOUTUBE_ID_REGEX.test(candidate) ? candidate : null
  }

  const vParam = parsed.searchParams.get('v')
  if (vParam && YOUTUBE_ID_REGEX.test(vParam)) {
    return vParam
  }

  const segments = parsed.pathname.split('/').filter(Boolean)
  if (
    segments.length >= 2 &&
    (segments[0] === 'embed' ||
      segments[0] === 'shorts' ||
      segments[0] === 'live' ||
      segments[0] === 'v')
  ) {
    const candidate = segments[1]
    return candidate && YOUTUBE_ID_REGEX.test(candidate) ? candidate : null
  }

  return null
}

export function isYouTubeUrl(input?: string | null): boolean {
  if (!input || typeof input !== 'string') return false
  try {
    const parsed = new URL(input.trim())
    return YOUTUBE_HOSTS.has(parsed.hostname.toLowerCase()) && extractYouTubeId(input) !== null
  } catch {
    return false
  }
}

export function getYouTubeEmbedUrl(videoId: string): string {
  const cleanId = extractYouTubeId(videoId) ?? videoId
  const params = new URLSearchParams({
    controls: '0',
    disablekb: '1',
    rel: '0',
    modestbranding: '1',
    playsinline: '1',
    enablejsapi: '1',
  })
  return `https://www.youtube-nocookie.com/embed/${cleanId}?${params.toString()}`
}

export function getYouTubeThumbnailUrl(videoId: string): string {
  const cleanId = extractYouTubeId(videoId) ?? videoId
  return `https://i.ytimg.com/vi/${cleanId}/hqdefault.jpg`
}
