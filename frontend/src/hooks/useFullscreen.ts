'use client'

import { useCallback, useEffect, useState, type RefObject } from 'react'

interface WebkitDocument extends Document {
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void> | void
  webkitFullscreenEnabled?: boolean
}

interface WebkitHTMLElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void
}

export function useFullscreen(wrapperRef: RefObject<HTMLElement | null>) {
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false)
  const [isPseudoFullscreen, setIsPseudoFullscreen] = useState(false)

  const isFullscreen = isNativeFullscreen || isPseudoFullscreen

  useEffect(() => {
    const handleFullscreenChange = () => {
      const doc = document as WebkitDocument
      const current = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null
      setIsNativeFullscreen(Boolean(current && current === wrapperRef.current))
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange)

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange)
    }
  }, [wrapperRef])

  useEffect(() => {
    if (!isPseudoFullscreen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPseudoFullscreen(false)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isPseudoFullscreen])

  const enterFullscreen = useCallback(async () => {
    const el = wrapperRef.current as WebkitHTMLElement | null
    if (!el) return

    const doc = document as WebkitDocument
    const nativeSupported =
      Boolean(el.requestFullscreen || el.webkitRequestFullscreen) &&
      (doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? true)

    if (nativeSupported) {
      try {
        if (el.requestFullscreen) {
          await el.requestFullscreen()
          return
        }
        if (el.webkitRequestFullscreen) {
          await el.webkitRequestFullscreen()
          return
        }
      } catch {
        // Fall through to CSS pseudo-fullscreen when native fullscreen is blocked (e.g. iOS Safari)
      }
    }

    setIsPseudoFullscreen(true)
  }, [wrapperRef])

  const exitFullscreen = useCallback(async () => {
    if (isPseudoFullscreen) {
      setIsPseudoFullscreen(false)
    }

    const doc = document as WebkitDocument
    const active = doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null
    if (!active) return

    try {
      if (doc.exitFullscreen) {
        await doc.exitFullscreen()
      } else if (doc.webkitExitFullscreen) {
        await doc.webkitExitFullscreen()
      }
    } catch {
      // Ignore exit errors
    }
  }, [isPseudoFullscreen])

  const toggleFullscreen = useCallback(async () => {
    if (isFullscreen) {
      await exitFullscreen()
    } else {
      await enterFullscreen()
    }
  }, [enterFullscreen, exitFullscreen, isFullscreen])

  return {
    isFullscreen,
    isPseudoFullscreen,
    enterFullscreen,
    exitFullscreen,
    toggleFullscreen,
  }
}
