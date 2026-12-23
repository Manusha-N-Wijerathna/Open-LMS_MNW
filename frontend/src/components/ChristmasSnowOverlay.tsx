'use client'

import React, { useEffect, useState } from 'react'

interface FlakeConfig {
  id: number
  left: string
  size: number
  fallDuration: string
  fallDelay: string
  swayDuration: string
  swayDelay: string
  swayDistance: string
  opacity: number
  kind: 'crystal8' | 'crystal6' | 'dot'
}

function buildFlakes(count: number): FlakeConfig[] {
  return Array.from({ length: count }, (_, i) => {
    const isCrystal = i % 5 !== 0
    const kind: FlakeConfig['kind'] = !isCrystal
      ? 'dot'
      : i % 2 === 0
        ? 'crystal8'
        : 'crystal6'

    const size = isCrystal
      ? 12 + ((i * 7) % 13) // 12px - 24px
      : 5 + ((i * 3) % 6)   // 5px - 10px

    const fallSec = isCrystal
      ? 9 + ((i * 1.7) % 7) // 9s - 16s
      : 10 + ((i * 2.1) % 8)

    const swaySec = 2.8 + ((i * 0.9) % 2.6)
    const swayPx = 10 + ((i * 5) % 18)

    return {
      id: i,
      left: `${((i * 100) / count + ((i * 13) % 7) - 3).toFixed(2)}%`,
      size,
      fallDuration: `${fallSec.toFixed(2)}s`,
      fallDelay: `-${((i * 1.9) % fallSec).toFixed(2)}s`,
      swayDuration: `${swaySec.toFixed(2)}s`,
      swayDelay: `-${((i * 0.7) % swaySec).toFixed(2)}s`,
      swayDistance: `${swayPx}px`,
      opacity: isCrystal ? 0.72 + ((i % 4) * 0.07) : 0.55 + ((i % 4) * 0.1),
      kind,
    }
  })
}

function CrystalSvg({ points, size }: { points: 6 | 8; size: number }) {
  const arms = Array.from({ length: points }, (_, idx) => (idx * 360) / points)

  return (
    <svg
      width={size}
      height={size}
      viewBox="-24 -24 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="block"
    >
      {/* Subtle icy-navy outline baked into SVG texture (zero runtime GPU filter cost) */}
      <g stroke="rgba(17, 42, 69, 0.28)" strokeWidth="4.4" strokeLinecap="round">
        {arms.map((deg) => (
          <g key={`bg-${deg}`} transform={`rotate(${deg})`}>
            <line x1="0" y1="0" x2="0" y2="-18" />
            <line x1="0" y1="-10" x2="-4.2" y2="-14.2" />
            <line x1="0" y1="-10" x2="4.2" y2="-14.2" />
          </g>
        ))}
        <circle cx="0" cy="0" r="4.6" fill="rgba(17, 42, 69, 0.28)" stroke="none" />
      </g>

      {/* Crisp white snowflake */}
      <g stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round">
        {arms.map((deg) => (
          <g key={`fg-${deg}`} transform={`rotate(${deg})`}>
            <line x1="0" y1="0" x2="0" y2="-18" />
            <line x1="0" y1="-10" x2="-4.2" y2="-14.2" />
            <line x1="0" y1="-10" x2="4.2" y2="-14.2" />
          </g>
        ))}
        <circle cx="0" cy="0" r="3.6" fill="#FFFFFF" stroke="none" />
      </g>
    </svg>
  )
}

export function ChristmasSnowOverlay({
  intensity = 'medium',
}: {
  intensity?: 'subtle' | 'medium' | 'heavy'
}) {
  const [flakes, setFlakes] = useState<FlakeConfig[]>([])

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) return

    const updateCount = () => {
      const isMobile = window.innerWidth < 768
      const lowCores = typeof navigator !== 'undefined' && navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4
      const countMap = {
        subtle: isMobile ? 10 : lowCores ? 16 : 22,
        medium: isMobile ? 16 : lowCores ? 26 : 36,
        heavy: isMobile ? 24 : lowCores ? 34 : 48,
      }
      setFlakes(buildFlakes(countMap[intensity]))
    }

    const initTimer = window.setTimeout(updateCount, 0)
    window.addEventListener('resize', updateCount, { passive: true })
    return () => {
      window.clearTimeout(initTimer)
      window.removeEventListener('resize', updateCount)
    }
  }, [intensity])

  if (flakes.length === 0) return null

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-30 overflow-hidden select-none [contain:strict]"
    >
      {flakes.map((flake) => (
        <div
          key={flake.id}
          className="christmas-snowflake"
          style={{
            left: flake.left,
            opacity: flake.opacity,
            animationDuration: flake.fallDuration,
            animationDelay: flake.fallDelay,
          }}
        >
          <div
            className="christmas-snowflake-inner"
            style={
              {
                animationDuration: flake.swayDuration,
                animationDelay: flake.swayDelay,
                '--snow-sway': flake.swayDistance,
              } as React.CSSProperties
            }
          >
            {flake.kind === 'dot' ? (
              <span
                className="block rounded-full bg-white"
                style={{
                  width: flake.size,
                  height: flake.size,
                  boxShadow: '0 0 0 1px rgba(17, 42, 69, 0.16)',
                }}
              />
            ) : (
              <CrystalSvg
                points={flake.kind === 'crystal8' ? 8 : 6}
                size={flake.size}
              />
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
