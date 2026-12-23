'use client'

import { useEffect, useRef } from 'react'
import { SeasonalIntensity } from '@/lib/types/seasonal-effect'

interface Flake {
  x: number
  y: number
  vy: number
  size: number
  alpha: number
  swayPhase: number
  swaySpeed: number
  swayDistance: number
  rotation: number
  rotationSpeed: number
  spriteIdx: number
}

function createCrystalSprite(points: 6 | 8, size: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')
  if (!ctx) return c

  const scale = size / 48
  ctx.translate(size / 2, size / 2)
  ctx.scale(scale, scale)

  const drawArms = (stroke: string, lineWidth: number, centerRadius: number) => {
    ctx.strokeStyle = stroke
    ctx.lineWidth = lineWidth
    ctx.lineCap = 'round'
    for (let i = 0; i < points; i += 1) {
      const deg = (i * Math.PI * 2) / points
      ctx.save()
      ctx.rotate(deg)
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(0, -18)
      ctx.moveTo(0, -10)
      ctx.lineTo(-4.2, -14.2)
      ctx.moveTo(0, -10)
      ctx.lineTo(4.2, -14.2)
      ctx.stroke()
      ctx.restore()
    }
    ctx.fillStyle = stroke
    ctx.beginPath()
    ctx.arc(0, 0, centerRadius, 0, Math.PI * 2)
    ctx.fill()
  }

  // Subtle icy-navy outline baked once into offscreen sprite
  drawArms('rgba(17, 42, 69, 0.28)', 4.4, 4.6)
  drawArms('#FFFFFF', 2.4, 3.6)

  return c
}

function createDotSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const ctx = c.getContext('2d')
  if (!ctx) return c

  const r = size * 0.36
  ctx.fillStyle = 'rgba(17, 42, 69, 0.18)'
  ctx.beginPath()
  ctx.arc(size / 2, size / 2, r + 1.2, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#FFFFFF'
  ctx.beginPath()
  ctx.arc(size / 2, size / 2, r, 0, Math.PI * 2)
  ctx.fill()

  return c
}

export function ChristmasSnowOverlay({
  intensity = 'medium',
}: {
  intensity?: SeasonalIntensity
}) {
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

    const countMap: Record<SeasonalIntensity, number> = {
      subtle: isMobile ? 14 : lowCores ? 20 : 28,
      medium: isMobile ? 22 : lowCores ? 32 : 44,
      heavy: isMobile ? 32 : lowCores ? 46 : 64,
    }
    const count = countMap[intensity] || 44

    // Pre-render the 3 snowflake textures once (zero per-frame SVG/path cost)
    const sprites = [
      createCrystalSprite(8, 48),
      createCrystalSprite(6, 48),
      createDotSprite(20),
    ]

    let width = (canvas.width = window.innerWidth)
    let height = (canvas.height = window.innerHeight)

    const flakes: Flake[] = Array.from({ length: count }, (_, i) => {
      const isDot = i % 5 === 0
      const spriteIdx = isDot ? 2 : i % 2 === 0 ? 0 : 1
      const size = isDot ? 6 + (i % 5) : 13 + ((i * 5) % 13)
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vy: (isDot ? 0.65 : 0.75) + Math.random() * 1.15,
        size,
        alpha: isDot ? 0.6 + Math.random() * 0.3 : 0.75 + Math.random() * 0.25,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.015 + Math.random() * 0.018,
        swayDistance: 0.25 + Math.random() * 0.45,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.018,
        spriteIdx,
      }
    })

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

      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i]
        f.swayPhase += f.swaySpeed * dt
        f.x += Math.sin(f.swayPhase) * f.swayDistance * dt
        f.y += f.vy * dt
        f.rotation += f.rotationSpeed * dt

        if (f.y > height + 24) {
          f.y = -24
          f.x = Math.random() * width
        } else if (f.x > width + 24) {
          f.x = -24
        } else if (f.x < -24) {
          f.x = width + 24
        }

        const cos = Math.cos(f.rotation)
        const sin = Math.sin(f.rotation)
        ctx.setTransform(cos, sin, -sin, cos, f.x, f.y)
        ctx.globalAlpha = f.alpha
        const half = f.size / 2
        ctx.drawImage(sprites[f.spriteIdx], -half, -half, f.size, f.size)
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
  }, [intensity])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[45] pointer-events-none w-full h-full will-change-transform"
    />
  )
}
