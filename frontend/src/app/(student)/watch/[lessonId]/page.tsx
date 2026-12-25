'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  ShieldAlert,
  VideoOff,
  GraduationCap,
  ExternalLink,
} from 'lucide-react'
import api from '@/lib/api'
import { useAuthStore } from '@/store/authStore'
import { SecureVideoPlayer } from '@/components/SecureVideoPlayer'
import { StudentMobileMenu } from '@/components/StudentMobileMenu'

interface SiblingLesson {
  id: number
  title: string
  isYouTube: boolean
}

interface WatchLessonResponse {
  id: number
  title: string
  description: string | null
  thumbnail_url: string | null
  unit_id: number
  videoId: string | null
  unit: {
    id: number
    name: string
    grade_id: number
  } | null
  prevLesson: SiblingLesson | null
  nextLesson: SiblingLesson | null
}

interface ApiAxiosError {
  response?: {
    status?: number
    data?: {
      detail?: string
      error?: string
      code?: string
    }
  }
}

function WatchLessonContent() {
  const params = useParams()
  const router = useRouter()
  const lessonId = params?.lessonId as string
  const { user, profile, loading: authLoading } = useAuthStore()

  // Redirect unauthenticated users to login
  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login')
    }
  }, [authLoading, router, user])

  // Redirect unverified students to dashboard with pending verification notice
  useEffect(() => {
    if (!authLoading && user && profile && profile.role !== 'admin' && !profile.is_verified) {
      router.replace('/dashboard?notice=pending-verification')
    }
  }, [authLoading, profile, router, user])

  // Deterrent client-side listeners scoped only to the watch page (cleaned up on unmount).
  // Note: Client-side blocking of F12/right-click only deters casual users and cannot stop
  // a determined person; the server-side `is_verified` check in GET /api/content/lessons/[lessonId]
  // is the primary access control.
  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault()
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      const mod = e.ctrlKey || e.metaKey

      if (e.key === 'F12') {
        e.preventDefault()
        return
      }
      if (mod && e.shiftKey && (key === 'i' || key === 'j' || key === 'c')) {
        e.preventDefault()
        return
      }
      if (mod && (key === 'u' || key === 's' || key === 'p')) {
        e.preventDefault()
      }
    }

    document.addEventListener('contextmenu', handleContextMenu)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('contextmenu', handleContextMenu)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  const {
    data: lesson,
    isLoading,
    error,
  } = useQuery<WatchLessonResponse, ApiAxiosError>({
    queryKey: ['watch-lesson', lessonId],
    enabled: !authLoading && Boolean(user) && Boolean(lessonId),
    retry: false,
    queryFn: async () => {
      const res = await api.get<WatchLessonResponse>(`/content/lessons/${lessonId}`)
      return res.data
    },
  })

  // Handle 403 pending verification from server
  useEffect(() => {
    if (!error) return
    const status = error.response?.status
    const code = error.response?.data?.code
    if (status === 403 && code === 'PENDING_VERIFICATION') {
      router.replace('/dashboard?notice=pending-verification')
    }
  }, [error, router])

  const backToUnitHref = lesson?.unit
    ? `/grades/${lesson.unit.grade_id}/units/${lesson.unit.id}`
    : '/dashboard'

  const renderState = () => {
    if (authLoading || isLoading || !user) {
      return (
        <div className="space-y-6">
          <div className="h-9 w-36 rounded-xl bg-[#E3E8ED] dark:bg-slate-800 animate-pulse" />
          <div className="w-full aspect-video rounded-2xl sm:rounded-3xl bg-[#E3E8ED] dark:bg-slate-800 animate-pulse flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/graduation.svg"
              alt="Loading lesson"
              className="w-16 h-16 object-contain animate-pulse"
            />
          </div>
          <div className="bg-white dark:bg-slate-900 border border-[#E3E8ED] dark:border-slate-800 rounded-2xl p-6 space-y-3 animate-pulse">
            <div className="h-6 w-2/3 bg-[#E3E8ED] dark:bg-slate-800 rounded" />
            <div className="h-4 w-full bg-[#E3E8ED] dark:bg-slate-800 rounded" />
            <div className="h-4 w-4/5 bg-[#E3E8ED] dark:bg-slate-800 rounded" />
          </div>
        </div>
      )
    }

    if (error) {
      const status = error.response?.status
      const isPending = error.response?.data?.code === 'PENDING_VERIFICATION'
      const message =
        error.response?.data?.detail ||
        error.response?.data?.error ||
        'Unable to load this lesson.'

      return (
        <div className="bg-white dark:bg-slate-900 border border-[#E3E8ED] dark:border-slate-800 rounded-3xl p-8 sm:p-12 text-center shadow-sm space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto border border-rose-500/20">
            {isPending || status === 403 ? (
              <ShieldAlert className="w-7 h-7" />
            ) : (
              <AlertCircle className="w-7 h-7" />
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-[#112A45] dark:text-white">
            {status === 404
              ? 'Lesson Not Found'
              : isPending
                ? 'Account Pending Verification'
                : 'Access Restricted'}
          </h1>
          <p className="text-xs sm:text-sm text-[#656D75] dark:text-slate-400 max-w-md mx-auto">
            {message}
          </p>
          <div className="pt-2">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#112A45] hover:bg-[#1a3c61] text-white text-xs sm:text-sm font-bold transition"
            >
              <ArrowLeft className="w-4 h-4 text-[#25B8D9]" />
              <span>Back to Dashboard</span>
            </Link>
          </div>
        </div>
      )
    }

    if (!lesson || !lesson.videoId) {
      return (
        <div className="bg-white dark:bg-slate-900 border border-[#E3E8ED] dark:border-slate-800 rounded-3xl p-8 sm:p-12 text-center shadow-sm space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto border border-amber-500/20">
            <VideoOff className="w-7 h-7" />
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-[#112A45] dark:text-white">
            Video Unavailable
          </h1>
          <p className="text-xs sm:text-sm text-[#656D75] dark:text-slate-400 max-w-md mx-auto">
            This lesson does not have an active YouTube video or the video has been removed.
          </p>
          <div className="pt-2">
            <Link
              href={backToUnitHref}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#112A45] hover:bg-[#1a3c61] text-white text-xs sm:text-sm font-bold transition"
            >
              <ArrowLeft className="w-4 h-4 text-[#25B8D9]" />
              <span>Back to unit</span>
            </Link>
          </div>
        </div>
      )
    }

    const prevHref = lesson.prevLesson
      ? lesson.prevLesson.isYouTube
        ? `/watch/${lesson.prevLesson.id}`
        : backToUnitHref
      : null

    const nextHref = lesson.nextLesson
      ? lesson.nextLesson.isYouTube
        ? `/watch/${lesson.nextLesson.id}`
        : backToUnitHref
      : null

    return (
      <div className="space-y-6">
        {/* Top Navigation Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-0">
          <Link
            href={backToUnitHref}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E3E8ED] dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-[#F4F7FA] dark:hover:bg-slate-800 text-xs sm:text-sm font-bold text-[#112A45] dark:text-white shadow-xs transition"
          >
            <ArrowLeft className="w-4 h-4 text-[#25B8D9]" />
            <span>Back to unit</span>
          </Link>

          {lesson.unit && (
            <span className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#25B8D9]/15 border border-[#25B8D9]/30 text-[#112A45] dark:text-cyan-300">
              {lesson.unit.name}
            </span>
          )}
        </div>

        {/* Video Player */}
        <SecureVideoPlayer videoId={lesson.videoId} title={lesson.title} />

        {/* Lesson Metadata Card */}
        <section className="mx-4 sm:mx-0 bg-white dark:bg-slate-900 border border-[#E3E8ED] dark:border-slate-800 rounded-2xl sm:rounded-3xl p-5 sm:p-8 shadow-sm space-y-3">
          <h1 className="text-xl sm:text-2xl font-black text-[#112A45] dark:text-white leading-snug">
            {lesson.title}
          </h1>
          {lesson.description && (
            <p className="text-xs sm:text-sm text-[#656D75] dark:text-slate-300 leading-relaxed whitespace-pre-line">
              {lesson.description}
            </p>
          )}
        </section>

        {/* Previous / Next Lesson Navigation */}
        {(prevHref || nextHref) && (
          <nav
            aria-label="Lesson navigation"
            className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1 px-4 sm:px-0"
          >
            {prevHref && lesson.prevLesson ? (
              <Link
                href={prevHref}
                className="flex items-center gap-3 p-4 rounded-2xl border border-[#E3E8ED] dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#25B8D9]/60 shadow-xs transition group"
              >
                <div className="w-10 h-10 rounded-xl bg-[#F4F7FA] dark:bg-slate-800 flex items-center justify-center text-[#112A45] dark:text-white group-hover:text-[#25B8D9] shrink-0">
                  <ChevronLeft className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#656D75] dark:text-slate-400">
                    Previous Lesson
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-[#112A45] dark:text-white truncate">
                    {lesson.prevLesson.title}
                  </p>
                </div>
              </Link>
            ) : (
              <div className="hidden sm:block" />
            )}

            {nextHref && lesson.nextLesson && (
              <Link
                href={nextHref}
                className="flex items-center justify-between gap-3 p-4 rounded-2xl border border-[#E3E8ED] dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#25B8D9]/60 shadow-xs transition group text-right"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#656D75] dark:text-slate-400">
                    Next Lesson
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-[#112A45] dark:text-white truncate">
                    {lesson.nextLesson.title}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-[#112A45] text-[#25B8D9] flex items-center justify-center shrink-0">
                  <ChevronRight className="w-5 h-5" />
                </div>
              </Link>
            )}
          </nav>
        )}

        {/* Mobile-only YouTube App / External Link Fallback */}
        <div className="md:hidden px-4 pb-16">
          <a
            href={`https://www.youtube.com/watch?v=${lesson.videoId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-[#112A45] hover:bg-[#1a3c61] text-white text-xs font-bold shadow-md shadow-[#112A45]/20 transition active:scale-95"
          >
            <ExternalLink className="w-4 h-4 text-[#25B8D9]" />
            <span>Watch on YouTube App</span>
          </a>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh bg-transparent text-[#112A45] dark:text-slate-100 flex flex-col">
      {/* Scoped print-blocking CSS active only while mounted on the watch page */}
      <style>{`@media print { body { display: none !important; } }`}</style>
      <link rel="preconnect" href="https://www.youtube-nocookie.com" />
      <link rel="preconnect" href="https://i.ytimg.com" />

      {/* Top Header */}
      <header className="sticky top-0 z-40 bg-white/90 dark:bg-slate-950/90 backdrop-blur-xl border-b border-[#E3E8ED] dark:border-slate-800 px-4 sm:px-6 py-3.5">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-3">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#112A45] to-[#25B8D9] flex items-center justify-center text-white shadow-md shadow-[#25B8D9]/20">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-base sm:text-lg font-black tracking-tight bg-gradient-to-r from-[#112A45] to-[#25B8D9] bg-clip-text text-transparent">
                #ict_for_future
              </span>
              <span className="text-[9px] uppercase font-bold tracking-widest text-[#656D75] -mt-1">
                Secure Lesson Player
              </span>
            </div>
          </Link>
        </div>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-0 sm:px-6 py-3 sm:py-8">
        <div>{renderState()}</div>
      </main>

      <StudentMobileMenu />
    </div>
  )
}

export default function WatchLessonPage() {
  const [queryClient] = useState(() => new QueryClient())

  return (
    <QueryClientProvider client={queryClient}>
      <WatchLessonContent />
    </QueryClientProvider>
  )
}
