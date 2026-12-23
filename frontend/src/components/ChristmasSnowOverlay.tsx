'use client'

import React, { useEffect, useRef } from 'react'

interface Snowflake {
  x: number
  y: number
  radius: number
  vy: number
  vx: number
  swayPhase: number
  swaySpeed: number
  swayAmp: number
  rotation: number
  rotationSpeed: number
  opacity: number
  kind: 'crystal' | 'dot'
  points: 6 | 8
}

export function ChristmasSnowOverlay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (reducedMotionQuery.matches) {
      return
    }

    let animationFrameId = 0
    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    resize()

    const getTargetCount = () => {
      if (width < 640) return 36
      if (width < 1024) return 52
      return 70
    }

    const createFlake = (randomY: boolean): Snowflake => {
      const isCrystal = Math.random() < 0.42
      const radius = isCrystal
        ? 4.5 + Math.random() * 6.5
        : 1.5 + Math.random() * 2.8

      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -20 - Math.random() * 40,
        radius,
        vy: (isCrystal ? 0.55 : 0.45) + (radius / 10) * 0.7 + Math.random() * 0.35,
        vx: (Math.random() - 0.5) * 0.2,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.008 + Math.random() * 0.015,
        swayAmp: 0.25 + Math.random() * 0.55,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.012,
        opacity: isCrystal ? 0.68 + Math.random() * 0.3 : 0.45 + Math.random() * 0.4,
        kind: isCrystal ? 'crystal' : 'dot',
        points: Math.random() < 0.5 ? 8 : 6,
      }
    }

    const flakes: Snowflake[] = Array.from({ length: getTargetCount() }, () =>
      createFlake(true)
    )

    const drawCrystalFlake = (flake: Snowflake) => {
      const { x, y, radius, rotation, opacity, points } = flake
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rotation)
      ctx.globalAlpha = opacity

      // Subtle icy-cyan/navy shadow so white crystals stay crisp on light & dark surfaces
      ctx.shadowColor = 'rgba(17, 42, 69, 0.32)'
      ctx.shadowBlur = 4
      ctx.strokeStyle = '#FFFFFF'
      ctx.fillStyle = '#FFFFFF'
      ctx.lineCap = 'round'
      ctx.lineWidth = Math.max(1, radius * 0.14)

      for (let i = 0; i < points; i++) {
        const angle = (i * Math.PI * 2) / points
        const cos = Math.cos(angle)
        const sin = Math.sin(angle)

        // Main spoke
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(cos * radius, sin * radius)
        ctx.stroke()

        // Small crystalline branches near the tip
        const branchStart = radius * 0.56
        const branchLen = radius * 0.28
        const bx = cos * branchStart
        const by = sin * branchStart

        const leftAngle = angle - 0.6
        const rightAngle = angle + 0.6

        ctx.beginPath()
        ctx.moveTo(bx, by)
        ctx.lineTo(bx + Math.cos(leftAngle) * branchLen, by + Math.sin(leftAngle) * branchLen)
        ctx.moveTo(bx, by)
        ctx.lineTo(bx + Math.cos(rightAngle) * branchLen, by + Math.sin(rightAngle) * branchLen)
        ctx.stroke()
      }

      // Bright center core
      ctx.beginPath()
      ctx.arc(0, 0, Math.max(1.4, radius * 0.24), 0, Math.PI * 2)
      ctx.fill()

      ctx.restore()
    }

    const drawDotFlake = (flake: Snowflake) => {
      const { x, y, radius, opacity } = flake
      ctx.save()
      ctx.globalAlpha = opacity
      ctx.shadowColor = 'rgba(37, 184, 217, 0.45)'
      ctx.shadowBlur = 5
      ctx.fillStyle = '#FFFFFF'
      ctx.beginPath()
      ctx.arc(x, y, radius, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }

    const render = () => {
      ctx.clearRect(0, 0, width, height)

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i]
        f.swayPhase += f.swaySpeed
        f.y += f.vy
        f.x += f.vx + Math.sin(f.swayPhase) * f.swayAmp
        f.rotation += f.rotationSpeed

        if (f.y > height + 24) {
          flakes[i] = createFlake(false)
          continue
        }
        if (f.x > width + 24) f.x = -20
        if (f.x < -24) f.x = width + 20

        if (f.kind === 'crystal') {
          drawCrystalFlake(f)
        } else {
          drawDotFlake(f)
        }
      }

      animationFrameId = window.requestAnimationFrame(render)
    }

    animationFrameId = window.requestAnimationFrame(render)
    window.addEventListener('resize', resize)

    return () => {
      window.cancelAnimationFrame(animationFrameId)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-30 select-none"
    />
  )
}
