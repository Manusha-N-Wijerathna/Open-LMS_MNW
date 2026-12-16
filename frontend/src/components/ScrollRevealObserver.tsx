'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'

const REVEAL_SELECTOR = [
  'section',
  'article',
  'footer',
  '[data-reveal]',
  '[class*="grid"] > div',
  '[class*="grid"] > a',
  '[class*="grid"] > button',
].join(', ')

function isExcluded(el: HTMLElement): boolean {
  if (el.closest('header, nav, aside, #app-initial-loader, [role="dialog"], [aria-modal="true"], [data-no-reveal]')) {
    return true
  }
  const pos = window.getComputedStyle(el).position
  if (pos === 'fixed' || pos === 'sticky') {
    return true
  }
  // Skip tiny UI badges/pills/inputs inside grids
  if (el.offsetHeight > 0 && el.offsetHeight < 28 && !el.hasAttribute('data-reveal')) {
    return true
  }
  return false
}

export function ScrollRevealObserver() {
  const pathname = usePathname()

  useEffect(() => {
    if (typeof window === 'undefined') return

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
      document.querySelectorAll<HTMLElement>('[data-scroll-reveal]').forEach((el) => {
        el.setAttribute('data-scroll-reveal', 'visible')
      })
      return
    }

    const revealElement = (el: HTMLElement, delayMs = 0) => {
      if (el.getAttribute('data-scroll-reveal') === 'visible') return
      if (delayMs > 0) {
        el.style.transitionDelay = `${delayMs}ms`
      }
      el.setAttribute('data-scroll-reveal', 'visible')
      if (delayMs > 0) {
        window.setTimeout(() => {
          el.style.transitionDelay = ''
        }, 700 + delayMs)
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        let batchIndex = 0
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          const target = entry.target as HTMLElement
          const delay = Math.min(batchIndex * 55, 220)
          batchIndex += 1
          revealElement(target, delay)
          observer.unobserve(target)
        })
      },
      {
        threshold: 0.02,
        rootMargin: '0px 0px -24px 0px',
      }
    )

    const scanAndObserve = () => {
      const candidates = document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR)
      const viewportHeight = window.innerHeight || document.documentElement.clientHeight

      candidates.forEach((el) => {
        if (el.hasAttribute('data-scroll-reveal')) return
        if (isExcluded(el)) return

        const rect = el.getBoundingClientRect()
        // If already in or above the viewport, show immediately without hiding
        if (rect.top < viewportHeight * 0.95) {
          el.setAttribute('data-scroll-reveal', 'visible')
          return
        }

        el.setAttribute('data-scroll-reveal', 'pending')
        observer.observe(el)
      })
    }

    // Initial scan after layout settles
    const initTimer = window.setTimeout(scanAndObserve, 60)

    // Watch for dynamically loaded cards/sections (API data, tab switches)
    let mutationTimer: number | null = null
    const mutationObserver = new MutationObserver(() => {
      if (mutationTimer !== null) return
      mutationTimer = window.setTimeout(() => {
        mutationTimer = null
        scanAndObserve()
      }, 80)
    })

    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
    })

    return () => {
      window.clearTimeout(initTimer)
      if (mutationTimer !== null) window.clearTimeout(mutationTimer)
      observer.disconnect()
      mutationObserver.disconnect()
    }
  }, [pathname])

  return null
}
