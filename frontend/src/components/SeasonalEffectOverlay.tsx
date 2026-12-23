'use client'

import { useEffect, useRef, useState } from 'react'
import api from '@/lib/api'
import { ChristmasSnowOverlay } from '@/components/ChristmasSnowOverlay'
import { FireworksOverlay } from '@/components/FireworksOverlay'
import {
  SeasonalEffectConfig,
  SeasonalIntensity,
} from '@/lib/types/seasonal-effect'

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
  color: string
  twinkleSpeed: number
}

const INTENSITY_COUNTS: Record<SeasonalIntensity, number> = {
  subtle: 32,
  medium: 60,
  heavy: 100,
}

type CanvasEffectKey = 'cherry_blossom' | 'autumn_leaves' | 'sparkles'

const PALETTES: Record<CanvasEffectKey, string[]> = {
  cherry_blossom: ['#F9A8D4', '#F472B6', '#FBCFE8', '#FDA4AF'],
  autumn_leaves: ['#F59E0B', '#EA580C', '#D97706', '#EF4444'],
  sparkles: ['#25B8D9', '#F59E0B', '#38BDF8', '#FBBF24'],
}

function createParticle(
  width: number,
  height: number,
  effect: CanvasEffectKey,
  randomY: boolean
): Particle {
  const colors = PALETTES[effect]
  const color = colors[Math.floor(Math.random() * colors.length)]

  if (effect === 'sparkles') {
    return {
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -0.25 - Math.random() * 0.55,
      size: 3 + Math.random() * 4.5,
      alpha: 0.3 + Math.random() * 0.7,
      rotation: Math.random() * Math.PI,
      rotationSpeed: (Math.random() - 0.5) * 0.03,
      swayPhase: Math.random() * Math.PI * 2,
      swaySpeed: 0.02,
      color,
      twinkleSpeed: 0.03 + Math.random() * 0.04,
    }
  }

  // cherry_blossom & autumn_leaves
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -20,
    vx: 0.3 + Math.random() * 0.6,
    vy: 0.85 + Math.random() * 1.35,
    size: effect === 'autumn_leaves' ? 6 + Math.random() * 6 : 4.5 + Math.random() * 4.5,
    alpha: 0.6 + Math.random() * 0.35,
    rotation: Math.random() * Math.PI * 2,
    rotationSpeed: (Math.random() - 0.5) * 0.04,
    swayPhase: Math.random() * Math.PI * 2,
    swaySpeed: 0.02 + Math.random() * 0.02,
    color,
    twinkleSpeed: 0,
  }
}

export function SeasonalEffectOverlay() {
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
      config.active_effect === 'none' ||
      config.active_effect === 'snow' ||
      config.active_effect === 'fireworks'
    ) {
      return
    }
    if (typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    const effect = config.active_effect as CanvasEffectKey
    const isMobile = window.innerWidth < 768
    const lowCores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4
    const baseCount = INTENSITY_COUNTS[config.intensity] || 60
    const count = isMobile || lowCores ? Math.max(16, Math.round(baseCount * 0.55)) : baseCount

    let width = (canvas.width = window.innerWidth)
    let height = (canvas.height = window.innerHeight)

    const particles: Particle[] = Array.from({ length: count }, () =>
      createParticle(width, height, effect, true)
    )

    const handleResize = () => {
      width = canvas.width = window.innerWidth
      height = canvas.height = window.innerHeight
    }
    window.addEventListener('resize', handleResize, { passive: true })

    let animId = 0
    let isPaused = document.hidden
    let lastFrameTime = performance.now()

    const draw = (nowPerf: number) => {
      if (isPaused) return

      const dt = Math.min((nowPerf - lastFrameTime) / 16.667, 2.5)
      lastFrameTime = nowPerf

      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, width, height)

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i]
        p.swayPhase += p.swaySpeed * dt
        p.x += (p.vx + Math.sin(p.swayPhase) * 0.45) * dt
        p.y += p.vy * dt
        p.rotation += p.rotationSpeed * dt

        if (effect === 'sparkles') {
          p.alpha = 0.25 + 0.75 * Math.abs(Math.sin(p.swayPhase * 1.5))
          if (p.y < -15) {
            particles[i] = createParticle(width, height, effect, false)
            particles[i].y = height + 10
          }
        } else if (p.y > height + 20 || p.x > width + 30 || p.x < -30) {
          particles[i] = createParticle(width, height, effect, false)
        }

        const cos = Math.cos(p.rotation)
        const sin = Math.sin(p.rotation)
        ctx.setTransform(cos, sin, -sin, cos, p.x, p.y)
        ctx.globalAlpha = p.alpha
        ctx.fillStyle = p.color

        if (effect === 'cherry_blossom') {
          ctx.beginPath()
          ctx.ellipse(0, 0, p.size, p.size * 0.6, 0, 0, Math.PI * 2)
          ctx.fill()
        } else if (effect === 'autumn_leaves') {
          ctx.beginPath()
          ctx.moveTo(0, -p.size)
          ctx.quadraticCurveTo(p.size * 0.85, 0, 0, p.size)
          ctx.quadraticCurveTo(-p.size * 0.85, 0, 0, -p.size)
          ctx.fill()
        } else if (effect === 'sparkles') {
          ctx.beginPath()
          const r = p.size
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
      }

      ctx.setTransform(1, 0, 0, 1, 0, 0)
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
  }, [config])

  if (config.active_effect === 'none') return null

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
