'use client'

import React, { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import api from '@/lib/api'
import { 
  Calendar, 
  Clock, 
  Sparkles, 
  Radio, 
  ArrowRight, 
  CheckCircle2, 
  AlertCircle, 
  Flame, 
  Award,
  ChevronLeft,
  ChevronRight
} from 'lucide-react'

export interface Exam {
  id: number
  title: string
  exam_date: string
  duration: string
  target_grade?: string
  description?: string
  is_active: boolean
}

interface TimeLeft {
  years: number
  days: number
  hours: number
  minutes: number
  seconds: number
  isExpired: boolean
}

function calculateTimeLeft(targetDateStr: string): TimeLeft {
  const target = new Date(targetDateStr).getTime()
  const now = new Date().getTime()
  const diff = target - now

  if (isNaN(target) || diff <= 0) {
    return { years: 0, days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true }
  }

  const totalSeconds = Math.floor(diff / 1000)
  const seconds = totalSeconds % 60
  const totalMinutes = Math.floor(totalSeconds / 60)
  const minutes = totalMinutes % 60
  const totalHours = Math.floor(totalMinutes / 60)
  const hours = totalHours % 24
  const totalDays = Math.floor(totalHours / 24)
  const years = Math.floor(totalDays / 365)
  const days = totalDays % 365

  return { years, days, hours, minutes, seconds, isExpired: false }
}

export function ExamCountdownSection() {
  const [exams, setExams] = useState<Exam[]>([])
  const [selectedExamId, setSelectedExamId] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [currentTime, setCurrentTime] = useState<number>(() => Date.now())
  const [touchStartX, setTouchStartX] = useState<number | null>(null)

  // Fetch active exams from API
  useEffect(() => {
    api.get('/content/exams')
      .then(res => {
        if (Array.isArray(res.data) && res.data.length > 0) {
          setExams(res.data)
          setSelectedExamId(res.data[0].id)
        }
      })
      .catch(err => {
        console.warn('Could not load exams:', err)
      })
      .finally(() => {
        setLoading(false)
      })
  }, [])

  // Live timer tick every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now())
    }, 1000)
    return () => clearInterval(timer)
  }, [])

  const selectedExam = useMemo(() => {
    return exams.find(e => e.id === selectedExamId) || exams[0] || null
  }, [exams, selectedExamId])

  const currentIndex = useMemo(() => {
    if (!selectedExam || exams.length === 0) return 0
    const idx = exams.findIndex(e => e.id === selectedExam.id)
    return idx >= 0 ? idx : 0
  }, [exams, selectedExam])

  const timeLeft = useMemo(() => {
    if (!selectedExam) return null
    return calculateTimeLeft(selectedExam.exam_date)
  }, [selectedExam, currentTime])

  const handlePrev = () => {
    if (exams.length <= 1) return
    const prevIndex = (currentIndex - 1 + exams.length) % exams.length
    setSelectedExamId(exams[prevIndex].id)
  }

  const handleNext = () => {
    if (exams.length <= 1) return
    const nextIndex = (currentIndex + 1) % exams.length
    setSelectedExamId(exams[nextIndex].id)
  }

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStartX(e.touches[0].clientX)
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX === null) return
    const diffX = touchStartX - e.changedTouches[0].clientX
    if (diffX > 45) {
      handleNext()
    } else if (diffX < -45) {
      handlePrev()
    }
    setTouchStartX(null)
  }

  const formatScheduledDate = (dateStr: string) => {
    try {
      const d = new Date(dateStr)
      return d.toLocaleDateString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    } catch {
      return dateStr
    }
  }

  return (
    <section id="exam-countdown" className="py-12 sm:py-20 md:py-28 bg-white/85 border-y border-[#E3E8ED] relative overflow-hidden transition-colors duration-300">
      
      {/* Ambient background glows */}
      <div className="absolute top-1/4 -left-32 w-80 sm:w-96 h-80 sm:h-96 bg-[#25B8D9]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-0 w-72 sm:w-80 h-72 sm:h-80 bg-[#112A45]/5 rounded-full blur-3xl pointer-events-none" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Heading */}
        <div className="text-center max-w-2xl mx-auto mb-6 sm:mb-10 space-y-2">
          <h2 className="text-2xl sm:text-4xl md:text-5xl font-black tracking-tight text-[#112A45]">
            Target Your Exam Success
          </h2>
        </div>

        {/* Featured Live Countdown Card with Arrow Swappers */}
        {selectedExam && timeLeft && (
          <div 
            className="relative"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {/* Outer gradient glow effect */}
            <div className="absolute -inset-1 bg-gradient-to-r from-[#112A45] via-[#25B8D9] to-[#112A45] rounded-3xl blur-xl opacity-15 pointer-events-none" />
            

            <div className="relative bg-white/95 backdrop-blur-2xl border border-[#E3E8ED] rounded-2xl sm:rounded-3xl p-4 sm:p-8 md:p-10 shadow-2xl shadow-[#112A45]/10 space-y-5 sm:space-y-7">
              
              {/* Top Navigation & Pagination Bar (Arrows on Mobile + Indicators) */}
              {exams.length > 1 && (
                <div className="flex items-center justify-between pb-3.5 border-b border-[#E3E8ED] select-none">
                  {/* Left Arrow Button */}
                  <button
                    onClick={handlePrev}
                    aria-label="Previous exam"
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#E3E8ED]/60 hover:bg-[#E3E8ED] text-[#112A45] hover:text-[#25B8D9] border border-[#E3E8ED] transition active:scale-95 text-xs font-bold shadow-xs cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span className="hidden sm:inline">Previous</span>
                  </button>

                  {/* Center Carousel Dots & Counter */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] sm:text-xs font-bold text-[#656D75]">
                      <span className="text-[#25B8D9] font-black">{currentIndex + 1}</span> of {exams.length}
                    </span>
                    <div className="flex items-center gap-1.5 ml-1">
                      {exams.map((_, i) => (
                        <button
                          key={i}
                          onClick={() => setSelectedExamId(exams[i].id)}
                          aria-label={`Switch to exam ${i + 1}`}
                          className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                            i === currentIndex
                              ? 'w-6 bg-gradient-to-r from-[#112A45] to-[#25B8D9]'
                              : 'w-2 bg-[#E3E8ED] hover:bg-[#656D75]/40'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Right Arrow Button */}
                  <button
                    onClick={handleNext}
                    aria-label="Next exam"
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#E3E8ED]/60 hover:bg-[#E3E8ED] text-[#112A45] hover:text-[#25B8D9] border border-[#E3E8ED] transition active:scale-95 text-xs font-bold shadow-xs cursor-pointer"
                  >
                    <span className="hidden sm:inline">Next</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Card Header Info */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4 pb-4 sm:pb-6 border-b border-[#E3E8ED]">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#112A45]/10 border border-[#112A45]/15 text-[#112A45]">
                      <Flame className="w-3 h-3 fill-current text-[#25B8D9]" />
                      <span>{selectedExam.target_grade || 'National Exam'}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#25B8D9]/15 border border-[#25B8D9]/30 text-[#112A45]">
                      <Clock className="w-3 h-3 text-[#25B8D9]" />
                      <span>Duration: {selectedExam.duration}</span>
                    </span>
                  </div>

                  <h3 className="text-lg sm:text-2xl md:text-3xl font-black tracking-tight text-[#112A45] leading-tight">
                    {selectedExam.title}
                  </h3>

                  {selectedExam.description && (
                    <p className="text-[#656D75] text-xs sm:text-sm max-w-2xl leading-relaxed">
                      {selectedExam.description}
                    </p>
                  )}
                </div>

                {/* Scheduled Exam Date Badge */}
                <div className="self-start md:self-auto shrink-0 bg-[#E3E8ED]/50 border border-[#E3E8ED] rounded-xl sm:rounded-2xl px-3.5 py-2 sm:p-4 text-left md:text-right">
                  <div className="flex items-center md:justify-end gap-1.5 text-[#656D75] text-[10px] sm:text-xs font-semibold">
                    <Calendar className="w-3.5 h-3.5 text-[#25B8D9]" />
                    <span>Exam Date & Time</span>
                  </div>
                  <p className="text-xs sm:text-sm md:text-base font-extrabold text-[#112A45] mt-0.5">
                    {formatScheduledDate(selectedExam.exam_date)}
                  </p>
                </div>
              </div>

              {/* 5-Unit Real-time Countdown Tiles: Years, Days, Hours, Minutes, Seconds */}
              <div className="space-y-2.5 sm:space-y-3">
                <div className="flex items-center justify-between text-[10px] sm:text-xs font-bold text-[#656D75] uppercase tracking-wider px-0.5">
                  <span>Countdown Timer</span>
                  {timeLeft.isExpired ? (
                    <span className="text-rose-500 font-extrabold flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> Date Reached
                    </span>
                  ) : (
                    <span className="text-[#25B8D9] font-extrabold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Active
                    </span>
                  )}
                </div>

                {/* All 5 units in a balanced 5-column layout */}
                <div className="grid grid-cols-5 gap-1.5 sm:gap-3.5 md:gap-4">
                  
                  {/* Years Tile */}
                  <div className="bg-[#E3E8ED]/45 border border-[#E3E8ED] rounded-xl sm:rounded-2xl p-2 sm:p-4 md:p-6 text-center shadow-xs flex flex-col justify-center items-center">
                    <span className="font-mono text-xl sm:text-3xl md:text-5xl lg:text-6xl font-black text-[#112A45] tracking-tight leading-none">
                      {String(timeLeft.years).padStart(2, '0')}
                    </span>
                    <span className="text-[9px] sm:text-xs font-extrabold tracking-widest uppercase text-[#656D75] mt-1.5 sm:mt-2.5">
                      <span className="sm:hidden">Yrs</span>
                      <span className="hidden sm:inline">Years</span>
                    </span>
                  </div>

                  {/* Days Tile */}
                  <div className="bg-[#E3E8ED]/45 border border-[#E3E8ED] rounded-xl sm:rounded-2xl p-2 sm:p-4 md:p-6 text-center shadow-xs flex flex-col justify-center items-center">
                    <span className="font-mono text-xl sm:text-3xl md:text-5xl lg:text-6xl font-black text-[#112A45] tracking-tight leading-none">
                      {String(timeLeft.days).padStart(2, '0')}
                    </span>
                    <span className="text-[9px] sm:text-xs font-extrabold tracking-widest uppercase text-[#656D75] mt-1.5 sm:mt-2.5">
                      Days
                    </span>
                  </div>

                  {/* Hours Tile */}
                  <div className="bg-[#E3E8ED]/45 border border-[#E3E8ED] rounded-xl sm:rounded-2xl p-2 sm:p-4 md:p-6 text-center shadow-xs flex flex-col justify-center items-center">
                    <span className="font-mono text-xl sm:text-3xl md:text-5xl lg:text-6xl font-black text-[#112A45] tracking-tight leading-none">
                      {String(timeLeft.hours).padStart(2, '0')}
                    </span>
                    <span className="text-[9px] sm:text-xs font-extrabold tracking-widest uppercase text-[#656D75] mt-1.5 sm:mt-2.5">
                      <span className="sm:hidden">Hrs</span>
                      <span className="hidden sm:inline">Hours</span>
                    </span>
                  </div>

                  {/* Minutes Tile */}
                  <div className="bg-[#E3E8ED]/45 border border-[#E3E8ED] rounded-xl sm:rounded-2xl p-2 sm:p-4 md:p-6 text-center shadow-xs flex flex-col justify-center items-center">
                    <span className="font-mono text-xl sm:text-3xl md:text-5xl lg:text-6xl font-black text-[#112A45] tracking-tight leading-none">
                      {String(timeLeft.minutes).padStart(2, '0')}
                    </span>
                    <span className="text-[9px] sm:text-xs font-extrabold tracking-widest uppercase text-[#656D75] mt-1.5 sm:mt-2.5">
                      <span className="sm:hidden">Min</span>
                      <span className="hidden sm:inline">Minutes</span>
                    </span>
                  </div>

                  {/* Seconds Tile (accented) */}
                  <div className="bg-gradient-to-b from-[#25B8D9]/15 to-[#E3E8ED]/40 border border-[#25B8D9]/50 rounded-xl sm:rounded-2xl p-2 sm:p-4 md:p-6 text-center shadow-xs flex flex-col justify-center items-center">
                    <span className="font-mono text-xl sm:text-3xl md:text-5xl lg:text-6xl font-black text-[#25B8D9] tracking-tight leading-none animate-pulse">
                      {String(timeLeft.seconds).padStart(2, '0')}
                    </span>
                    <span className="text-[9px] sm:text-xs font-extrabold tracking-widest uppercase text-[#112A45] mt-1.5 sm:mt-2.5">
                      <span className="sm:hidden">Sec</span>
                      <span className="hidden sm:inline">Seconds</span>
                    </span>
                  </div>

                </div>
              </div>

              {/* Card Footer Actions */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 sm:pt-4 border-t border-[#E3E8ED]">
                <Link
                  href="/dashboard"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#112A45] hover:bg-[#1a3d63] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#112A45]/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
                >
                  <span>Start Revision</span>
                  <ArrowRight className="w-3.5 h-3.5 text-[#25B8D9]" />
                </Link>
              </div>

            </div>
          </div>
        )}

        {/* Empty state if no exams configured */}
        {!loading && exams.length === 0 && (
          <div className="max-w-md mx-auto py-12 text-center border border-dashed border-[#E3E8ED] rounded-2xl bg-[#E3E8ED]/30 p-6">
            <Calendar className="w-8 h-8 text-[#656D75] mx-auto mb-2" />
            <h4 className="font-bold text-[#112A45] text-sm mb-1">
              No Exam Schedules Configured
            </h4>
            <p className="text-[#656D75] text-xs">
              The administrator has not scheduled any examination dates yet. Check back soon for updated timetables.
            </p>
          </div>
        )}

      </div>
    </section>
  )
}
