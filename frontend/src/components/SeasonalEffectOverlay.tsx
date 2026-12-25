'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import api from '@/lib/api'
import { ChristmasSnowOverlay } from '@/components/ChristmasSnowOverlay'
import { FireworksOverlay } from '@/components/FireworksOverlay'
import {
  SeasonalEffectConfig,
  SeasonalIntensity,
} from '@/lib/types/seasonal-effect'

type CanvasEffectKey = 'cherry_blossom' | 'autumn_leaves' | 'sparkles' | 'hearts'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  alpha: number
  rotation: number
  rotationSpeed: number
  swayPhase: number
  swaySpeed: number
  spriteIdx: number
}

const INTENSITY_COUNTS: Record<SeasonalIntensity, number> = {
  subtle: 32,
  medium: 58,
  heavy: 96,
}

const PALETTES: Record<CanvasEffectKey, string[]> = {
  cherry_blossom: ['#F9A8D4', '#F472B6', '#FBCFE8', '#FDA4AF'],
  autumn_leaves: ['#F59E0B', '#EA580C', '#D97706', '#EF4444'],
  sparkles: ['#25B8D9', '#F59E0B', '#38BDF8', '#FBBF24'],
  hearts: ['#F43F5E', '#FB7185', '#E11D48', '#FDA4AF'],
}

function createShapeSprite(effect: CanvasEffectKey, color: string): HTMLCanvasElement {
  const dim = 32
  const c = document.createElement('canvas')
  c.width = dim
  c.height = dim
  const ctx = c.getContext('2d')
  if (!ctx) return c

  ctx.translate(dim / 2, dim / 2)
  ctx.fillStyle = color
  const r = 12

  if (effect === 'cherry_blossom') {
    ctx.beginPath()
    ctx.ellipse(0, 0, r, r * 0.6, 0, 0, Math.PI * 2)
    ctx.fill()
  } else if (effect === 'autumn_leaves') {
    ctx.beginPath()
    ctx.moveTo(0, -r)
    ctx.quadraticCurveTo(r * 0.85, 0, 0, r)
    ctx.quadraticCurveTo(-r * 0.85, 0, 0, -r)
    ctx.fill()
  } else if (effect === 'hearts') {
    ctx.beginPath()
    ctx.moveTo(0, -r * 0.25)
    ctx.bezierCurveTo(-r * 0.55, -r * 0.95, -r * 1.15, -r * 0.25, 0, r * 0.85)
    ctx.bezierCurveTo(r * 1.15, -r * 0.25, r * 0.55, -r * 0.95, 0, -r * 0.25)
    ctx.closePath()
    ctx.fill()
  } else if (effect === 'sparkles') {
    ctx.beginPath()
    ctx.moveTo(0, -r)
    ctx.lineTo(r * 0.3, -r * 0.3)
    ctx.lineTo(r, 0)
    ctx.lineTo(r * 0.3, r * 0.3)
    ctx.lineTo(0, r)
    ctx.lineTo(-r * 0.3, r * 0.3)
    ctx.lineTo(-r, 0)
    ctx.lineTo(-r * 0.3, -r * 0.3)
    ctx.closePath()
    ctx.fill()
  }

  return c
}

function createParticle(
  width: number,
  height: number,
  effect: CanvasEffectKey,
  spriteCount: number,
  randomY: boolean
): Particle {
  const spriteIdx = Math.floor(Math.random() * spriteCount)

  if (effect === 'sparkles') {
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -0.25 - Math.random() * 0.55,
      size: 10 + Math.random() * 10,
      alpha: 0.3 + Math.random() * 0.7,
      rotation: Math.random() * Math.PI,
      rotationSpeed: (Math.random() - 0.5) * 0.03,
      swayPhase: Math.random() * Math.PI * 2,
      swaySpeed: 0.02,
      spriteIdx,
    }
  }

  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -24,
    vx: effect === 'hearts' ? (Math.random() - 0.5) * 0.28 : 0.25 + Math.random() * 0.55,
    vy: effect === 'hearts' ? 0.65 + Math.random() * 0.95 : 0.8 + Math.random() * 1.25,
    size: effect === 'autumn_leaves' ? 14 + Math.random() * 10 : 13 + Math.random() * 10,
    alpha: 0.65 + Math.random() * 0.35,
    rotation: effect === 'hearts' ? (Math.random() - 0.5) * 0.45 : Math.random() * Math.PI * 2,
    rotationSpeed: effect === 'hearts' ? (Math.random() - 0.5) * 0.012 : (Math.random() - 0.5) * 0.035,
    swayPhase: Math.random() * Math.PI * 2,
    swaySpeed: 0.018 + Math.random() * 0.02,
    spriteIdx,
  }
}

export function SeasonalEffectOverlay() {
  const pathname = usePathname()
  const isWatchPage = Boolean(pathname?.startsWith('/watch'))
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [config, setConfig] = useState<SeasonalEffectConfig>({
    active_effect: 'none',
    intensity: 'medium',
  })

  useEffect(() => {
    let active = true
    api
      .get('/content/seasonal-effect')
      .then((res) => {
        if (!active || !res.data) return
        setConfig({
          active_effect: res.data.active_effect || 'none',
          intensity: res.data.intensity || 'medium',
        })
      })
      .catch(() => {
        // Fallback silently to none
      })

    const handleUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<SeasonalEffectConfig>
      if (customEvent.detail) {
        setConfig(customEvent.detail)
      }
    }

    window.addEventListener('seasonal-effect-updated', handleUpdate)
    return () => {
      active = false
      window.removeEventListener('seasonal-effect-updated', handleUpdate)
    }
  }, [])

  useEffect(() => {
    if (
      isWatchPage ||
      config.active_effect === 'none' ||
      config.active_effect === 'snow' ||
      config.active_effect === 'fireworks'
    ) {
      return
    }
    if (typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const effect = config.active_effect as CanvasEffectKey
    if (!(effect in PALETTES)) return

    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    // Pre-render each palette color to an offscreen sprite once (zero per-frame bezier tessellation)
    const sprites = PALETTES[effect].map((color) => createShapeSprite(effect, color))

    const isMobile = window.innerWidth < 768
    const lowCores =
      typeof navigator !== 'undefined' &&
      navigator.hardwareConcurrency > 0 &&
      navigator.hardwareConcurrency <= 4
    const baseCount = INTENSITY_COUNTS[config.intensity] || 58
    const count = isMobile ? Math.max(12, Math.round(baseCount * 0.3)) : lowCores ? Math.max(16, Math.round(baseCount * 0.55)) : baseCount

    let width = (canvas.width = window.innerWidth)
    let height = (canvas.height = window.innerHeight)

    const particles: Particle[] = Array.from({ length: count }, () =>
      createParticle(width, height, effect, sprites.length, true)
    )

    const handleResize = () => {
      const nextW = window.innerWidth
      const nextH = window.innerHeight
      if (Math.abs(nextW - width) < 20 && Math.abs(nextH - height) < 120) {
        return
      }
      width = canvas.width = nextW
      height = canvas.height = nextH
    }
    window.addEventListener('resize', handleResize, { passive: true })

    let animId = 0
    let isPaused = document.hidden
    let lastFrameTime = performance.now()

    const draw = (nowPerf: number) => {
      if (isPaused) return

      const dt = Math.min((nowPerf - lastFrameTime) / 16.667, 2.5)
      lastFrameTime = nowPerf

      if (!isMobile) {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
      }
      ctx.clearRect(0, 0, width, height)
      if (effect !== 'sparkles') {
        ctx.globalAlpha = 0.85
      }

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i]
        p.swayPhase += p.swaySpeed * dt
        p.x += (p.vx + Math.sin(p.swayPhase) * 0.42) * dt
        p.y += p.vy * dt

        if (effect === 'sparkles') {
          p.alpha = 0.25 + 0.75 * Math.abs(Math.sin(p.swayPhase * 1.5))
          ctx.globalAlpha = p.alpha
          if (p.y < -20) {
            particles[i] = createParticle(width, height, effect, sprites.length, false)
            particles[i].y = height + 12
          }
        } else if (p.y > height + 24 || p.x > width + 32 || p.x < -32) {
          particles[i] = createParticle(width, height, effect, sprites.length, false)
        }

        const half = p.size / 2

        if (isMobile) {
          ctx.drawImage(sprites[p.spriteIdx], p.x - half, p.y - half, p.size, p.size)
        } else {
          p.rotation += p.rotationSpeed * dt
          const cos = Math.cos(p.rotation)
          const sin = Math.sin(p.rotation)
          ctx.setTransform(cos, sin, -sin, cos, p.x, p.y)
          ctx.drawImage(sprites[p.spriteIdx], -half, -half, p.size, p.size)
        }
      }

      if (!isMobile) {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
      }
      ctx.globalAlpha = 1
      animId = window.requestAnimationFrame(draw)
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        isPaused = true
        window.cancelAnimationFrame(animId)
      } else {
        isPaused = false
        lastFrameTime = performance.now()
        animId = window.requestAnimationFrame(draw)
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    if (!isPaused) {
      animId = window.requestAnimationFrame(draw)
    }

    return () => {
      isPaused = true
      window.cancelAnimationFrame(animId)
      window.removeEventListener('resize', handleResize)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [config, isWatchPage])

  if (isWatchPage || config.active_effect === 'none') return null

  if (config.active_effect === 'snow') {
    return <ChristmasSnowOverlay intensity={config.intensity} />
  }

  if (config.active_effect === 'fireworks') {
    return <FireworksOverlay intensity={config.intensity} />
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[45] pointer-events-none w-full h-full will-change-transform"
    />
  )
}
