'use client'

import React, { useEffect, useRef } from 'react'

interface Snowflake {
  x: number
  y: number
  size: number
  vy: number
  vx: number
  swayPhase: number
  swaySpeed: number
  swayAmp: number
  rotation: number
  rotationSpeed: number
  opacity: number
  spriteIndex: number
  isCrystal: boolean
}

function createCrystalSprite(points: 6 | 8, spriteSize = 48): HTMLCanvasElement {
  const offscreen = document.createElement('canvas')
  offscreen.width = spriteSize
  offscreen.height = spriteSize
  const ctx = offscreen.getContext('2d')
  if (!ctx) return offscreen

  const half = spriteSize / 2
  const radius = half * 0.72

  ctx.translate(half, half)
  ctx.shadowColor = 'rgba(17, 42, 69, 0.32)'
  ctx.shadowBlur = 3
  ctx.strokeStyle = '#FFFFFF'
  ctx.fillStyle = '#FFFFFF'
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(1.4, radius * 0.14)

  ctx.beginPath()
  for (let i = 0; i < points; i++) {
    const angle = (i * Math.PI * 2) / points
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)

    ctx.moveTo(0, 0)
    ctx.lineTo(cos * radius, sin * radius)

    const branchStart = radius * 0.56
    const branchLen = radius * 0.28
    const bx = cos * branchStart
    const by = sin * branchStart

    ctx.moveTo(bx, by)
    ctx.lineTo(
      bx + Math.cos(angle - 0.6) * branchLen,
      by + Math.sin(angle - 0.6) * branchLen
    )
    ctx.moveTo(bx, by)
    ctx.lineTo(
      bx + Math.cos(angle + 0.6) * branchLen,
      by + Math.sin(angle + 0.6) * branchLen
    )
  }
  ctx.stroke()

  ctx.beginPath()
  ctx.arc(0, 0, Math.max(2, radius * 0.24), 0, Math.PI * 2)
  ctx.fill()

  return offscreen
}

function createDotSprite(spriteSize = 24): HTMLCanvasElement {
  const offscreen = document.createElement('canvas')
  offscreen.width = spriteSize
  offscreen.height = spriteSize
  const ctx = offscreen.getContext('2d')
  if (!ctx) return offscreen

  const half = spriteSize / 2
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half * 0.75)
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)')
  grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.85)')
  grad.addColorStop(0.8, 'rgba(37, 184, 217, 0.35)')
  grad.addColorStop(1, 'rgba(37, 184, 217, 0)')

  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(half, half, half * 0.75, 0, Math.PI * 2)
  ctx.fill()

  return offscreen
}

export function ChristmasSnowOverlay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d', { alpha: true })
    if (!ctx) return

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (reducedMotionQuery.matches) {
      return
    }

    // Pre-render sprites once so the animation loop only uses fast drawImage() with zero shadowBlur overhead
    const crystalSprites = [
      createCrystalSprite(6, 48),
      createCrystalSprite(8, 48),
    ]
    const dotSprite = createDotSprite(24)

    let animationFrameId = 0
    let width = window.innerWidth
    let height = window.innerHeight
    let lastTime = performance.now()
    let isPaused = document.hidden

    const getDpr = () => {
      // Keep DPR at 1 on mobile to avoid unnecessary GPU fill-rate lag
      if (window.innerWidth < 768) return 1
      return Math.min(window.devicePixelRatio || 1, 1.5)
    }

    const getTargetCount = () => {
      if (width < 640) return 22
      if (width < 1024) return 36
      return 55
    }

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      const dpr = getDpr()
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()

    const createFlake = (randomY: boolean): Snowflake => {
      const isCrystal = Math.random() < 0.42
      const size = isCrystal
        ? 14 + Math.random() * 14
        : 6 + Math.random() * 8

      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -30 - Math.random() * 40,
        size,
        vy: (isCrystal ? 34 : 28) + (size / 24) * 32 + Math.random() * 18, // px per second
        vx: (Math.random() - 0.5) * 10,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.7 + Math.random() * 0.9,
        swayAmp: 12 + Math.random() * 18,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.7,
        opacity: isCrystal ? 0.72 + Math.random() * 0.28 : 0.5 + Math.random() * 0.4,
        spriteIndex: Math.random() < 0.5 ? 0 : 1,
        isCrystal,
      }
    }

    const flakes: Snowflake[] = Array.from({ length: getTargetCount() }, () =>
      createFlake(true)
    )

    const render = (now: number) => {
      if (isPaused) return

      // Clamp delta time so tab switching doesn't cause big jumps
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      ctx.clearRect(0, 0, width, height)

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i]
        f.swayPhase += f.swaySpeed * dt
        f.y += f.vy * dt
        f.x += (f.vx + Math.sin(f.swayPhase) * f.swayAmp) * dt
        if (f.isCrystal) {
          f.rotation += f.rotationSpeed * dt
        }

        if (f.y > height + 30) {
          flakes[i] = createFlake(false)
          continue
        }
        if (f.x > width + 30) f.x = -25
        if (f.x < -30) f.x = width + 25

        const half = f.size / 2
        ctx.globalAlpha = f.opacity

        if (f.isCrystal) {
          ctx.save()
          ctx.translate(f.x, f.y)
          ctx.rotate(f.rotation)
          ctx.drawImage(crystalSprites[f.spriteIndex], -half, -half, f.size, f.size)
          ctx.restore()
        } else {
          ctx.drawImage(dotSprite, f.x - half, f.y - half, f.size, f.size)
        }
      }

      ctx.globalAlpha = 1
      animationFrameId = window.requestAnimationFrame(render)
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        isPaused = true
        window.cancelAnimationFrame(animationFrameId)
      } else {
        isPaused = false
        lastTime = performance.now()
        animationFrameId = window.requestAnimationFrame(render)
      }
    }

    animationFrameId = window.requestAnimationFrame(render)
    window.addEventListener('resize', resize, { passive: true })
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      window.cancelAnimationFrame(animationFrameId)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-30 select-none will-change-transform"
    />
  )
}
