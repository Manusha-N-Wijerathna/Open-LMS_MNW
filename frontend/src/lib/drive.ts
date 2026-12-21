/**
 * Utility helper functions for Google Drive URLs and Image Thumbnails
 */

export function extractDriveFileId(url?: string | null): string | null {
  if (!url || typeof url !== 'string' || !url.trim()) return null
  const trimmed = url.trim()

  // Match Google Drive file ID from common patterns:
  // - https://drive.google.com/file/d/FILE_ID/view...
  // - https://drive.google.com/file/u/0/d/FILE_ID/...
  // - https://drive.google.com/open?id=FILE_ID
  // - https://drive.google.com/uc?id=FILE_ID
  // - https://drive.google.com/thumbnail?id=FILE_ID
  // - https://lh3.googleusercontent.com/d/FILE_ID
  // - https://docs.google.com/document/d/FILE_ID/...
  // - https://docs.google.com/presentation/d/FILE_ID/...
  // - https://docs.google.com/spreadsheets/d/FILE_ID/...
  // - https://drive.google.com/drive/folders/FILE_ID
  const patterns = [
    /\/(?:file\/d|document\/d|presentation\/d|spreadsheets\/d|folders|d)\/([a-zA-Z0-9_-]+)/i,
    /(?:[?&]id=)([a-zA-Z0-9_-]+)/i,
    /googleusercontent\.com(?:\/u\/\d+)?\/d\/([a-zA-Z0-9_-]+)/i,
    /\/folders\/([a-zA-Z0-9_-]+)/i
  ]

  for (const pattern of patterns) {
    const match = trimmed.match(pattern)
    if (match && match[1]) {
      return match[1]
    }
  }

  // If it's already a plain alphanumeric ID (length ~ 25-50 chars)
  if (/^[a-zA-Z0-9_-]{25,50}$/.test(trimmed)) {
    return trimmed
  }

  return null
}

export function formatDriveThumbnail(url?: string | null, size: number = 1000): string | null {
  if (!url || typeof url !== 'string' || !url.trim()) return null
  const trimmed = url.trim()

  const fileId = extractDriveFileId(trimmed)
  if (fileId) {
    // Google Drive direct high-resolution thumbnail endpoint
    return `https://drive.google.com/thumbnail?id=${fileId}&sz=w${size}`
  }

  return trimmed
}

export function formatDriveDirectUrl(url?: string | null): string | null {
  if (!url || typeof url !== 'string' || !url.trim()) return null
  const trimmed = url.trim()

  const fileId = extractDriveFileId(trimmed)
  if (fileId) {
    return `https://lh3.googleusercontent.com/d/${fileId}`
  }

  return trimmed
}

export function formatDriveEmbedUrl(url?: string | null): string | null {
  if (!url || typeof url !== 'string' || !url.trim()) return null
  const trimmed = url.trim()

  const fileId = extractDriveFileId(trimmed)
  if (fileId) {
    return `https://drive.google.com/file/d/${fileId}/preview`
  }

  return trimmed
}

export function formatDriveDownloadUrl(url?: string | null): string | null {
  if (!url || typeof url !== 'string' || !url.trim()) return null
  const trimmed = url.trim()
  const fileId = extractDriveFileId(trimmed)
  if (fileId) {
    return `https://drive.google.com/uc?export=download&id=${fileId}`
  }
  return null
}

export function formatDriveOpenUrl(url?: string | null): string | null {
  if (!url || typeof url !== 'string' || !url.trim()) return null
  const trimmed = url.trim()
  const fileId = extractDriveFileId(trimmed)
  if (fileId) {
    return `https://drive.google.com/file/d/${fileId}/view?usp=sharing`
  }
  return null
}

export function validateDriveFileId(input?: string | null): { valid: boolean; fileId: string | null; error?: string } {
  if (!input || typeof input !== 'string' || !input.trim()) {
    return { valid: false, fileId: null, error: 'Google Drive URL or File ID is required' }
  }
  const fileId = extractDriveFileId(input)
  if (!fileId) {
    return { valid: false, fileId: null, error: 'Invalid Google Drive URL or File ID format' }
  }
  return { valid: true, fileId }
}

export function getLessonThumbnail(thumbnailUrl?: string | null, driveUrl?: string | null, size: number = 1000): string | null {
  if (thumbnailUrl && thumbnailUrl.trim()) {
    return formatDriveThumbnail(thumbnailUrl, size)
  }
  if (driveUrl && driveUrl.trim()) {
    return formatDriveThumbnail(driveUrl, size)
  }
  return null
}

export interface DriveValidationResult {
  valid: boolean
  normalizedUrl: string | null
  previewUrl: string | null
  fileId: string | null
  error?: string
}

/**
 * Validates that a URL is an HTTPS Google Drive link (drive.google.com)
 * and normalizes it for safe viewing and previewing.
 */
export function validateAndNormalizeDriveLink(url?: string | null): DriveValidationResult {
  if (!url || typeof url !== 'string' || !url.trim()) {
    return {
      valid: false,
      normalizedUrl: null,
      previewUrl: null,
      fileId: null,
      error: 'Google Drive link is required.',
    }
  }

  const trimmed = url.trim()
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return {
      valid: false,
      normalizedUrl: null,
      previewUrl: null,
      fileId: null,
      error: 'Please enter a valid URL starting with https://drive.google.com/',
    }
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalizedUrl: null,
      previewUrl: null,
      fileId: null,
      error: 'Google Drive link must use https://.',
    }
  }

  const host = parsed.hostname.toLowerCase()
  if (host !== 'drive.google.com' && !host.endsWith('.drive.google.com')) {
    return {
      valid: false,
      normalizedUrl: null,
      previewUrl: null,
      fileId: null,
      error: 'URL must be a valid Google Drive link (drive.google.com).',
    }
  }

  const fileId = extractDriveFileId(trimmed)
  if (!fileId) {
    return {
      valid: false,
      normalizedUrl: null,
      previewUrl: null,
      fileId: null,
      error: 'Could not extract a valid Google Drive file or folder ID from this link.',
    }
  }

  const isFolder = /\/drive\/(?:u\/\d+\/)?folders\//i.test(parsed.pathname)
  const normalizedUrl = isFolder
    ? `https://drive.google.com/drive/folders/${fileId}`
    : `https://drive.google.com/file/d/${fileId}/view?usp=sharing`
  const previewUrl = isFolder ? normalizedUrl : `https://drive.google.com/file/d/${fileId}/preview`

  return {
    valid: true,
    normalizedUrl,
    previewUrl,
    fileId,
  }
}

