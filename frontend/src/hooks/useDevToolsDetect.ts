'use client'

import { useEffect, useState } from 'react'

/**
 * Heuristic DevTools detector comparing outer vs. inner window dimensions.
 * Note: Client-side checks only deter casual users; server-side verification
 * in GET /api/content/lessons/[lessonId] is the primary access control.
 */
export function useDevToolsDetect(enabled: boolean = true, threshold: number = 160): boolean {
  const [devToolsOpen, setDevToolsOpen] = useState(false)

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return

    const checkDevTools = () => {
      // Skip heuristic on touch devices (including phones/tablets in landscape) and browsers where outerWidth/outerHeight are 0
      const isCoarsePointer =
        window.matchMedia?.('(pointer: coarse)').matches ||
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0
      if (isCoarsePointer || window.outerWidth === 0 || window.outerHeight === 0) {
        setDevToolsOpen(false)
        return
      }

      const widthDiff = Math.abs(window.outerWidth - window.innerWidth)
      const heightDiff = Math.abs(window.outerHeight - window.innerHeight)
      const detected = widthDiff > threshold || heightDiff > threshold
      setDevToolsOpen(detected)
    }

    const initTimer = window.setTimeout(checkDevTools, 150)
    const intervalId = window.setInterval(checkDevTools, 1000)
    window.addEventListener('resize', checkDevTools, { passive: true })

    return () => {
      window.clearTimeout(initTimer)
      window.clearInterval(intervalId)
      window.removeEventListener('resize', checkDevTools)
    }
  }, [enabled, threshold])

  return enabled ? devToolsOpen : false
}
