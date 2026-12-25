'use client'

import { useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import api from '@/lib/api'
import { useAuthStore, getAssignedGradeIds } from '@/store/authStore'
import Link from 'next/link'
import { getLessonThumbnail, extractDriveFileId } from '@/lib/drive'
import { isYouTubeUrl, extractYouTubeId, getYouTubeThumbnailUrl } from '@/lib/youtube'
import { 
  GraduationCap, 
  BookOpen, 
  ChevronLeft, 
  Video, 
  ExternalLink, 
  ShieldAlert, 
  CheckCircle2,
  Lock,
  Sparkles,
  Layers,
  Play
} from 'lucide-react'

interface Unit {
  id: number
  name: string
  grade_id: number
  grades?: {
    id: number
    name: string
  }
}

interface Lesson {
  id: number
  title: string
  description: string
  thumbnail_url: string
  drive_url: string
}

export default function UnitLessonsPage() {
  const params = useParams()
  const gradeId = params?.gradeId as string
  const unitId = params?.unitId as string
  const router = useRouter()
  const { user, profile, loading: authLoading } = useAuthStore()

  const [unit, setUnit] = useState<Unit | null>(null)
  const [gradeName, setGradeName] = useState<string>('')
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [loading, setLoading] = useState(true)
  const [brokenImages, setBrokenImages] = useState<Record<number, boolean>>({})
  const [accessDenied, setAccessDenied] = useState(false)

  useEffect(() => {
    if (authLoading) return
    if (!user) {
      router.push('/login')
      return
    }

    const fetchData = async () => {
      setLoading(true)
      if (profile && profile.role !== 'admin') {
        const assignedIds = getAssignedGradeIds(profile)
          const currentGradeNum = parseInt(gradeId, 10)
          if (!assignedIds.includes(currentGradeNum)) {
          setAccessDenied(true)
          setLoading(false)
          return
        }
      }
      try {
        // Fetch unit info & lessons in parallel
        const [unitRes, lessonsRes, gradesRes] = await Promise.allSettled([
          api.get(`/content/units/${unitId}`),
          api.get(`/content/units/${unitId}/lessons`),
          api.get('/content/grades')
        ])

        if (unitRes.status === 'fulfilled') {
          setUnit(unitRes.value.data)
          if (unitRes.value.data?.grades?.name) {
            setGradeName(unitRes.value.data.grades.name)
          }
        }

        if (lessonsRes.status === 'fulfilled') {
          setLessons(lessonsRes.value.data || [])
        }

        if (gradesRes.status === 'fulfilled' && !gradeName) {
          const currentGrade = gradesRes.value.data.find(
            (g: { id: number; name: string }) => String(g.id) === String(gradeId)
          )
          if (currentGrade) {
            setGradeName(currentGrade.name)
          }
        }
      } catch (err) {
        console.error('Error fetching unit lessons:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [user, gradeId, unitId, authLoading, router, gradeName])

  if (accessDenied) {
    return (
      <div className="min-h-screen bg-transparent text-[#112A45] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E3E8ED] rounded-3xl p-8 text-center shadow-xl backdrop-blur-xl space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-red-500/10 text-red-500 flex items-center justify-center mx-auto border border-red-500/20">
            <Lock className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-black text-[#112A45]">Access Restricted</h2>
          <p className="text-[#656D75] text-xs sm:text-sm leading-relaxed">
            You do not have permission to view units in this grade. You can only access materials for your assigned curriculum grade.
          </p>
          <div className="pt-2 flex flex-col sm:flex-row gap-2.5 justify-center">
            {profile && getAssignedGradeIds(profile).length > 0 ? (
              <Link
                href={`/grades/${getAssignedGradeIds(profile)[0]}`}
                className="bg-[#112A45] hover:bg-[#1a3d63] text-white font-bold text-xs px-4 py-2.5 rounded-xl transition"
              >
                Go to Your Assigned Grade
              </Link>
            ) : null}
            <Link
              href="/dashboard"
              className="bg-[#E3E8ED]/70 hover:bg-[#E3E8ED] text-[#112A45] font-bold text-xs px-4 py-2.5 rounded-xl transition"
            >
              Back to Dashboard
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-transparent">
        <div className="relative z-10 flex flex-col items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/graduation.svg"
            alt="Loading"
            className="w-24 h-24 object-contain animate-pulse"
          />
          <span className="text-[#112A45] font-bold text-sm tracking-wide animate-pulse">Loading lessons...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-transparent text-[#112A45] relative overflow-hidden flex flex-col transition-colors duration-300">
      
      {/* Header / Navbar */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-xl border-b border-[#E3E8ED] px-4 sm:px-6 py-3.5 sm:py-4 transition-all">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2 sm:gap-4">
            <Link 
              href={`/grades/${gradeId}`}
              className="flex items-center gap-1.5 text-[#656D75] hover:text-[#112A45] bg-white border border-[#E3E8ED] hover:bg-[#E3E8ED]/50 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl sm:rounded-2xl text-xs font-bold transition shadow-sm"
              title="Return to Grade Units"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{gradeName ? `${gradeName}` : 'All Units'}</span>
            </Link>
            <div className="h-6 w-px bg-[#E3E8ED] hidden sm:block" />
            <div className="flex items-center gap-2">
              <span className="text-sm sm:text-base font-extrabold tracking-tight bg-gradient-to-r from-[#112A45] to-[#25B8D9] bg-clip-text text-transparent">
                #ict_for_future
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {/* Profile Info Badge */}
            <Link
              href="/profile"
              className="hidden md:flex items-center gap-2 sm:gap-3 bg-white hover:bg-[#E3E8ED]/40 border border-[#E3E8ED] rounded-xl sm:rounded-2xl px-2.5 sm:px-3.5 py-1 sm:py-1.5 shadow-sm transition group"
              title="View and Edit Profile"
            >
              <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl overflow-hidden bg-[#25B8D9]/15 flex items-center justify-center text-[#112A45] font-bold text-xs shrink-0 border border-[#25B8D9]/30">
                {profile?.avatar_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profile.avatar_url}
                    alt={profile?.full_name || 'Profile'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  (profile?.full_name || user?.email || 'S')[0].toUpperCase()
                )}
              </div>
              <div className="hidden sm:block text-left">
                <p className="text-xs font-bold text-[#112A45] group-hover:text-[#25B8D9] transition leading-tight">
                  {profile?.full_name || user?.email?.split('@')[0]}
                </p>
                <p className="text-[11px] text-[#656D75] leading-tight truncate max-w-[130px]">
                  {user?.email}
                </p>
              </div>
              {profile?.is_verified ? (
                <span className="flex items-center gap-1 bg-[#25B8D9]/15 border border-[#25B8D9]/30 text-[#112A45] text-[10px] font-semibold px-2 py-0.5 rounded-full">
                  <CheckCircle2 className="w-2.5 h-2.5 text-[#25B8D9]" />
                  <span className="hidden md:inline">Verified</span>
                </span>
              ) : (
                <span className="flex items-center gap-1 bg-amber-500/10 border border-amber-500/20 text-amber-700 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                  <ShieldAlert className="w-2.5 h-2.5" />
                  <span className="hidden md:inline">Pending</span>
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10 relative z-10 space-y-6">
        
        {/* Breadcrumb Navigation */}
        <div className="flex items-center gap-2 text-xs font-medium text-[#656D75]">
          <Link href="/dashboard" className="hover:text-[#112A45] transition">
            Dashboard
          </Link>
          <span>/</span>
          <Link href={`/grades/${gradeId}`} className="hover:text-[#112A45] transition">
            {gradeName || `Grade ${gradeId}`}
          </Link>
          <span>/</span>
          <span className="text-[#112A45] font-semibold truncate max-w-[200px] sm:max-w-none">
            {unit?.name || 'Unit Lessons'}
          </span>
        </div>

        {/* Unit Header Banner */}
        <div className="bg-gradient-to-r from-white via-[#F4F7FA] to-[#E3E8ED]/60 border border-[#E3E8ED] rounded-3xl p-5 sm:p-7 relative overflow-hidden shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#25B8D9] text-xs font-bold tracking-wider uppercase">
                <BookOpen className="w-4 h-4" />
                <span>{gradeName ? `${gradeName} Curriculum` : 'Curriculum Unit'}</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-[#112A45]">
                {unit?.name || 'Curriculum Lessons'}
              </h1>
              <p className="text-[#656D75] text-xs sm:text-sm">
                Watch lecture recordings, practical tutorials, and study materials for this unit.
              </p>
            </div>

            <div className="self-start sm:self-auto shrink-0">
              <span className="inline-flex items-center gap-1.5 text-xs bg-[#25B8D9]/15 border border-[#25B8D9]/30 text-[#112A45] px-3.5 py-1.5 rounded-full font-bold">
                <Video className="w-3.5 h-3.5 text-[#25B8D9]" />
                <span>{lessons.length} Lesson{lessons.length !== 1 ? 's' : ''} available</span>
              </span>
            </div>
          </div>
        </div>

        {/* Pending Verification Notice */}
        {!profile?.is_verified && (
          <div className="flex items-start gap-3.5 bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4">
            <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold text-amber-800 text-xs sm:text-sm">
                Account Verification Required
              </h4>
              <p className="text-amber-700/90 text-xs mt-0.5 leading-relaxed">
                Your profile is pending admin approval. You can view lesson topics, and streaming links will unlock once your account is verified.
              </p>
            </div>
          </div>
        )}

        {/* Lessons Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
          {lessons.map(lesson => {
            const ytId = isYouTubeUrl(lesson.drive_url) ? extractYouTubeId(lesson.drive_url) : null
            const thumbSrc =
              getLessonThumbnail(lesson.thumbnail_url, lesson.drive_url) ||
              (ytId ? getYouTubeThumbnailUrl(ytId) : null)

            const cardClass = `bg-white border border-[#E3E8ED] rounded-3xl overflow-hidden group transition-all duration-300 shadow-sm hover:shadow-xl flex flex-col justify-between ${
              profile?.is_verified 
                ? 'hover:border-[#25B8D9]/60 hover:scale-[1.02]' 
                : 'opacity-75 cursor-not-allowed'
            }`

            const cardInner = (
              <>
              {/* Thumbnail Preview */}
              <div className="bg-[#E3E8ED]/50 border-b border-[#E3E8ED] h-44 flex items-center justify-center overflow-hidden relative">
                {thumbSrc && !brokenImages[lesson.id] ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img 
                    src={thumbSrc} 
                    alt={lesson.title} 
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      const fileId = extractDriveFileId(lesson.thumbnail_url || lesson.drive_url)
                      const target = e.currentTarget
                      if (fileId && !target.dataset.triedLh3) {
                        target.dataset.triedLh3 = 'true'
                        target.src = `https://lh3.googleusercontent.com/d/${fileId}`
                        return
                      }
                      setBrokenImages(prev => ({ ...prev, [lesson.id]: true }))
                    }}
                    className={`w-full h-full object-cover transition-transform duration-300 ${
                      profile?.is_verified ? 'group-hover:scale-105' : ''
                    }`} 
                  />
                ) : (
                  <div className="w-14 h-14 rounded-2xl bg-[#25B8D9]/15 flex items-center justify-center text-[#25B8D9]">
                    <Video className="w-7 h-7" />
                  </div>
                )}

                {/* Overlay Icon */}
                {profile?.is_verified ? (
                  <div className="absolute inset-0 bg-[#112A45]/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <div className="w-11 h-11 rounded-full bg-[#25B8D9] text-[#112A45] flex items-center justify-center shadow-lg">
                      {ytId ? <Play className="w-4 h-4 ml-0.5" /> : <ExternalLink className="w-4 h-4 ml-0.5" />}
                    </div>
                  </div>
                ) : (
                  <div className="absolute inset-0 bg-[#112A45]/30 flex items-center justify-center">
                    <div className="w-9 h-9 rounded-full bg-[#112A45]/85 backdrop-blur text-amber-400 flex items-center justify-center border border-amber-400/20 shadow">
                      <Lock className="w-4 h-4" />
                    </div>
                  </div>
                )}
              </div>

              {/* Lesson Metadata */}
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <h3 className="font-bold text-[#112A45] text-sm sm:text-base leading-snug group-hover:text-[#25B8D9] transition-colors">
                    {lesson.title}
                  </h3>
                  {lesson.description && (
                    <p className="text-[#656D75] text-xs line-clamp-3 leading-relaxed">
                      {lesson.description}
                    </p>
                  )}
                </div>
                
                {profile?.is_verified ? (
                  <div className="flex items-center gap-1.5 text-xs text-[#25B8D9] font-bold group-hover:text-[#112A45] transition-colors pt-2 border-t border-[#E3E8ED]">
                    <span>{ytId ? 'Watch Lesson' : 'Open Lesson Material'}</span>
                    {ytId ? <Play className="w-3.5 h-3.5" /> : <ExternalLink className="w-3.5 h-3.5" />}
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs text-amber-600 font-semibold pt-2 border-t border-[#E3E8ED]">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Locked (Verification Pending)</span>
                  </div>
                )}
              </div>
              </>
            )

            if (ytId && profile?.is_verified) {
              return (
                <Link key={lesson.id} href={`/watch/${lesson.id}`} className={cardClass}>
                  {cardInner}
                </Link>
              )
            }

            return (
              <a
                key={lesson.id}
                href={profile?.is_verified && !ytId ? lesson.drive_url : undefined}
                target="_blank"
                rel="noopener noreferrer"
                className={cardClass}
              >
                {cardInner}
              </a>
            )
          })}

          {lessons.length === 0 && (
            <div className="col-span-full py-16 text-center border border-dashed border-[#E3E8ED] rounded-3xl bg-white/70">
              <div className="w-12 h-12 bg-[#E3E8ED]/60 rounded-2xl flex items-center justify-center mx-auto mb-3 text-[#656D75]">
                <BookOpen className="w-6 h-6" />
              </div>
              <h3 className="font-bold text-[#112A45] text-sm mb-1">
                No lessons available yet
              </h3>
              <p className="text-[#656D75] text-xs max-w-sm mx-auto">
                No lesson recordings or study materials have been published in this unit yet. Check back soon!
              </p>
              <div className="mt-4">
                <Link
                  href={`/grades/${gradeId}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#25B8D9] hover:underline"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Choose another unit</span>
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
