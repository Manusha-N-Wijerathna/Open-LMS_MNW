'use client'

import React from 'react'

export function TechAnimatedBackground() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none -z-10 overflow-hidden select-none bg-[#F4F7FA]"
    >
      {/* Background Polygon SVG Image */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/background-polygon.svg"
        alt=""
        className="absolute inset-0 w-full h-full object-cover opacity-55"
      />

      {/* Soft Arctic Tint & Vignette for crisp foreground readability */}
      <div className="absolute inset-0 bg-[#F4F7FA]/35" />
      <div className="absolute inset-0 bg-radial from-transparent via-transparent to-[#E3E8ED]/50" />
    </div>
  )
}
