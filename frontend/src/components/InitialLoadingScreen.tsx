'use client'

import React, { useEffect, useState } from 'react'
import { Shield } from 'lucide-react'

export function InitialLoadingScreen() {
  const [visible, setVisible] = useState(true)
  const [fadeOut, setFadeOut] = useState(false)

  useEffect(() => {
    const fadeTimer = setTimeout(() => {
      setFadeOut(true)
    }, 1200)

    const removeTimer = setTimeout(() => {
      setVisible(false)
    }, 1900)

    return () => {
      clearTimeout(fadeTimer)
      clearTimeout(removeTimer)
    }
  }, [])

  if (!visible) return null

  return (
    <div
      id="app-initial-loader"
      aria-live="polite"
      aria-busy="true"
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden select-none bg-[#F4F7FA] transition-all duration-700 ease-out ${
        fadeOut ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        backgroundColor: '#F4F7FA',
      }}
    >
      {/* Subtle Arctic Grid Overlay */}
      <div
        className="absolute inset-0 bg-[linear-gradient(to_right,#25B8D914_1px,transparent_1px),linear-gradient(to_bottom,#25B8D914_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none opacity-60"
      />

      {/* Soft Iceberg Cyan / Arctic Navy Ambient Glow Orbs */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] sm:w-[700px] h-[550px] sm:h-[700px] bg-[#25B8D9]/15 rounded-full blur-[130px] pointer-events-none animate-pulse" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] sm:w-[450px] h-[350px] sm:h-[450px] bg-[#112A45]/5 rounded-full blur-[90px] pointer-events-none [animation-delay:1.5s]" />

      {/* Tech HUD Corner Coordinates (Desktop / Tablet) */}
      <div className="absolute top-6 right-6 hidden sm:flex items-center gap-2 text-[10px] font-mono tracking-widest text-[#112A45]/70 uppercase">
        <Shield className="w-3.5 h-3.5 text-[#25B8D9]" />
        <span>SECURE LMS NODE</span>
      </div>

      {/* Center Main Loading Content */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-lg w-full">
        {/* Graduation SVG Icon (No Container) */}
        <div className="mb-6 sm:mb-8 flex items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/graduation.svg"
            alt="Loading"
            className="w-28 h-28 sm:w-36 sm:h-36 object-contain animate-pulse"
          />
        </div>

        {/* Brand Main Heading (#ict_for_future) */}
        <div className="space-y-1 sm:space-y-2">
          <h1 className="inline-block py-1 px-2 text-3xl sm:text-5xl md:text-6xl font-black tracking-tight text-[#112A45]">
            #ict_for_future
          </h1>
          <p className="text-[11px] sm:text-xs font-bold tracking-[0.25em] text-[#25B8D9] uppercase">
            Learning Management System
          </p>
        </div>
      </div>

      {/* Bottom HUD Micro Line */}
      <div className="absolute bottom-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-[#25B8D9]/40 to-transparent" />
    </div>
  )
}
