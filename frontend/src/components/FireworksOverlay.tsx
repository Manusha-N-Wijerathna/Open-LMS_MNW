'use client'

import { useEffect, useRef } from 'react'
import { SeasonalIntensity } from '@/lib/types/seasonal-effect'

interface Particle {
  x: number
  y: number
  prevX: number
  prevY: number
  color: string
  vx: number
  vy: number
  alpha: number
  decay: number
  size: number
}

interface Firework {
  x: number
  y: number
  prevX: number
  prevY: number
  color: string
  vx: number
  vy: number
  timeToExplode: number
}

const COLORS = ['#9b87f5', '#D946EF', '#F97316', '#0EA5E9', '#ea384c', '#10B981', '#FCD34D']

const INTENSITY_DELAY: Record<SeasonalIntensity, { base: number; jitter: number; maxBatch: number }> = {
  subtle: { base: 1800, jitter: 2200, maxBatch: 1 },
  medium: { base: 1000, jitter: 2000, maxBatch: 2 },
  heavy: { base: 600, jitter: 1200, maxBatch: 3 },
}

export function FireworksOverlay({ intensity = 'medium' }: { intensity?: SeasonalIntensity }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    const isMobile = window.innerWidth < 768
    const lowCores =
      typeof navigator !== 'undefined' &&
      navigator.hardwareConcurrency > 0 &&
      navigator.hardwareConcurrency <= 4
    const maxParticles = isMobile ? 75 : lowCores ? 160 : 280
    const burstBase = isMobile ? 20 : lowCores ? 32 : 50
    const burstVariance = isMobile ? 12 : lowCores ? 18 : 28

    const rockets: Firework[] = []
    const particles: Particle[] = []
    let lastFireworkTime = Date.now()
    let lastFrameTime = performance.now()
    let animId = 0
    let isPaused = document.hidden

    let rawWidth = window.innerWidth
    let rawHeight = window.innerHeight
    const updateCanvasSize = () => {
      canvas.width = rawWidth
      canvas.height = rawHeight
    }
    const handleResize = () => {
      const nextW = window.innerWidth
      const nextH = window.innerHeight
      if (Math.abs(nextW - rawWidth) < 20 && Math.abs(nextH - rawHeight) < 120) {
        return
      }
      rawWidth = nextW
      rawHeight = nextH
      updateCanvasSize()
    }
    updateCanvasSize()
    window.addEventListener('resize', handleResize, { passive: true })

    const createFirework = (x?: number, targetY?: number) => {
      const startX = x ?? Math.random() * canvas.width
      const startY = canvas.height
      const color = COLORS[Math.floor(Math.random() * COLORS.length)]
      const angle = (Math.random() * Math.PI) / 2 - Math.PI / 4
      const velocity = 6 + Math.random() * 4
      const target = targetY ?? canvas.height * (0.1 + Math.random() * 0.4)

      rockets.push({
        x: startX,
        y: startY,
        prevX: startX,
        prevY: startY,
        color,
        vx: Math.sin(angle) * velocity,
        vy: -Math.cos(angle) * velocity * 1.5,
        timeToExplode: target,
      })
    }

    const explodeFirework = (firework: Firework) => {
      const available = Math.max(0, maxParticles - particles.length)
      const desired = burstBase + Math.floor(Math.random() * burstVariance)
      const count = Math.min(desired, available)

      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2
        const speed = Math.random() * 4.8 + 1
        const lifetime = Math.random() * 30 + 28
        particles.push({
          x: firework.x,
          y: firework.y,
          prevX: firework.x,
          prevY: firework.y,
          color: firework.color,
          vx: Math.cos(angle) * speed * (0.5 + Math.random()),
          vy: Math.sin(angle) * speed * (0.5 + Math.random()),
          alpha: 1,
          decay: 1 / lifetime,
          size: Math.random() * 2.2 + 1.4,
        })
      }
    }

    for (let i = 0; i < (isMobile ? 2 : 3); i += 1) {
      createFirework()
    }

    const timing = INTENSITY_DELAY[intensity] || INTENSITY_DELAY.medium

    const updateAndDraw = (nowPerf: number) => {
      if (isPaused) return

      const dt = Math.min((nowPerf - lastFrameTime) / 16.667, 2.5)
      lastFrameTime = nowPerf

      // Pure clearRect avoids full-screen destination-out GPU readback on mobile devices
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.lineCap = 'round'

      for (let i = rockets.length - 1; i >= 0; i -= 1) {
        const f = rockets[i]
        f.prevX = f.x
        f.prevY = f.y
        f.x += f.vx * dt
        f.y += f.vy * dt
        f.vy += 0.1 * dt

        ctx.strokeStyle = f.color
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(f.prevX, f.prevY)
        ctx.lineTo(f.x, f.y)
        ctx.stroke()

        if (
          f.y <= f.timeToExplode ||
          f.vy >= 0 ||
          f.x < 0 ||
          f.x > canvas.width
        ) {
          if (f.y > 0 && f.y < canvas.height) {
            explodeFirework(f)
          }
          rockets[i] = rockets[rockets.length - 1]
          rockets.pop()
        }
      }

      for (let j = particles.length - 1; j >= 0; j -= 1) {
        const p = particles[j]
        p.prevX = p.x
        p.prevY = p.y
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.vy += 0.05 * dt
        p.alpha -= p.decay * dt

        if (p.alpha <= 0.08) {
          particles[j] = particles[particles.length - 1]
          particles.pop()
          continue
        }

        ctx.globalAlpha = p.alpha
        ctx.strokeStyle = p.color
        ctx.lineWidth = p.size
        ctx.beginPath()
        ctx.moveTo(p.prevX, p.prevY)
        ctx.lineTo(p.x, p.y)
        ctx.stroke()
      }
      ctx.globalAlpha = 1

      const now = Date.now()
      if (now - lastFireworkTime > timing.base + Math.random() * timing.jitter) {
        const batch = Math.floor(Math.random() * timing.maxBatch) + 1
        for (let i = 0; i < batch; i += 1) {
          createFirework()
        }
        lastFireworkTime = now
      }

      animId = window.requestAnimationFrame(updateAndDraw)
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        isPaused = true
        window.cancelAnimationFrame(animId)
      } else {
        isPaused = false
        lastFrameTime = performance.now()
        animId = window.requestAnimationFrame(updateAndDraw)
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    if (!isPaused) {
      animId = window.requestAnimationFrame(updateAndDraw)
    }

    return () => {
      isPaused = true
      window.cancelAnimationFrame(animId)
      window.removeEventListener('resize', handleResize)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [intensity])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[45] pointer-events-none w-full h-full will-change-transform"
    />
  )
}
