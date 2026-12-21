'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/authStore'
import api from '@/lib/api'
import Link from 'next/link'
import { 
  GraduationCap, 
  BookOpen, 
  LogOut, 
  ChevronRight, 
  ShieldAlert, 
  CheckCircle2, 
  Sparkles, 
  Award,
  Layers,
  Clock,
  User,
  AlertCircle
} from 'lucide-react'

interface Grade {
  id: number
  name: string
  display_order: number
}

export default function Dashboard() {
  const router = useRouter()
  const { user, profile, loading, signOut } = useAuthStore()
  const [grades, setGrades] = useState<Grade[]>([])
  const [greeting, setGreeting] = useState('Welcome back')
  const [fetchingGrades, setFetchingGrades] = useState(true)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const hour = new Date().getHours()
      if (hour < 12) setGreeting('Good morning')
      else if (hour < 18) setGreeting('Good afternoon')
      else setGreeting('Good evening')
    }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    if (loading) return
    if (!user) {
      router.push('/login')
      return
    }
    let active = true
    api.get('/content/grades')
      .then(res => {
        if (active) setGrades(res.data)
      })
      .catch(err => {
        console.error("Error fetching grades:", err)
        if (active) setGrades([])
      })
      .finally(() => {
        if (active) setFetchingGrades(false)
      })
    return () => {
      active = false
    }
  }, [user, loading, router])

  const gradeGradients = [
    'from-[#112A45] to-[#25B8D9] shadow-[#25B8D9]/20 hover:shadow-[#25B8D9]/35',
    'from-[#25B8D9] to-[#112A45] shadow-[#112A45]/20 hover:shadow-[#112A45]/35',
    'from-[#112A45] to-[#1a3d63] shadow-[#112A45]/20 hover:shadow-[#25B8D9]/30',
    'from-[#25B8D9] to-[#1fa3c2] shadow-[#25B8D9]/20 hover:shadow-[#25B8D9]/35',
  ]

  const gradeIcons = [
    GraduationCap,
    BookOpen,
    Award,
    Layers
  ]

  const isAdmin = profile?.role === 'admin'

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-transparent">
        <div className="relative z-10 flex flex-col items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/graduation.svg"
            alt="Loading"
            className="w-24 h-24 object-contain animate-pulse"
          />
          <span className="text-[#112A45] font-bold text-sm tracking-wide animate-pulse">Loading workspace...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-transparent text-[#112A45] relative overflow-hidden transition-colors duration-300">

      {/* Header / Navbar */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-xl border-b border-[#E3E8ED] px-6 py-4 transition-all">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          {/* Logo */}
          <Link href="/dashboard" className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#112A45] to-[#25B8D9] flex items-center justify-center text-white shadow-lg shadow-[#25B8D9]/20">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-lg sm:text-xl font-black tracking-tight bg-gradient-to-r from-[#112A45] to-[#25B8D9] bg-clip-text text-transparent">
                #ict_for_future
              </span>
              <span className="text-[9px] uppercase font-bold tracking-widest text-[#656D75] -mt-1">
                Student Workspace
              </span>
            </div>
          </Link>

          {/* Right Action Bar (Profile + Sign Out) */}
          <div className="flex items-center gap-3 sm:gap-4">
            {/* Profile Info Badge (Desktop / Tablet view) */}
            <Link
              href="/profile"
              className="hidden md:flex items-center gap-3 bg-white hover:bg-[#E3E8ED]/40 border border-[#E3E8ED] rounded-2xl px-3.5 py-1.5 shadow-sm transition group"
              title="View and Edit Profile"
            >
              <div className="w-8 h-8 rounded-xl overflow-hidden bg-[#25B8D9]/15 flex items-center justify-center text-[#112A45] font-bold text-xs shrink-0 border border-[#25B8D9]/30">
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
              
              {/* Verification Status Badge */}
              {profile?.is_verified ? (
                <span className="flex items-center gap-1 bg-[#25B8D9]/15 border border-[#25B8D9]/30 text-[#112A45] text-[10px] font-semibold px-2 py-0.5 rounded-full">
                  <CheckCircle2 className="w-2.5 h-2.5 text-[#25B8D9]" />
                  <span>Verified</span>
                </span>
              ) : (
                <span className="flex items-center gap-1 bg-amber-500/10 border border-amber-500/20 text-amber-700 text-[10px] font-semibold px-2 py-0.5 rounded-full">
                  <ShieldAlert className="w-2.5 h-2.5" />
                  <span>Pending</span>
                </span>
              )}
            </Link>

            {/* Sign Out Button (Desktop / Tablet view) */}
            <button
              onClick={signOut}
              className="hidden md:flex items-center gap-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/30 text-red-600 text-xs font-semibold px-3.5 py-2.5 rounded-xl transition duration-200"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto px-6 py-8 sm:py-10 relative z-10 space-y-10">
        
        {/* Hero Greeting Section */}
        <section className="bg-gradient-to-r from-white via-[#F4F7FA] to-[#E3E8ED]/60 border border-[#E3E8ED] rounded-3xl p-6 sm:p-10 relative overflow-hidden shadow-xl shadow-[#112A45]/5">
          <div className="absolute top-0 right-0 w-64 h-64 bg-[#25B8D9]/10 rounded-full blur-3xl -z-10" />
          
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-[#25B8D9] text-xs font-bold tracking-wider uppercase">
                <Sparkles className="w-4 h-4" />
                <span>Student Learning Space</span>
                {isAdmin && (
                  <span className="bg-[#112A45]/10 text-[#112A45] border border-[#112A45]/20 text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider font-extrabold ml-2">
                    Admin Preview
                  </span>
                )}
              </div>
              <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-[#112A45]">
                {greeting}, {profile?.full_name || 'Student'}! 👋
              </h2>
              <p className="text-[#656D75] text-sm sm:text-base max-w-xl leading-relaxed">
                {isAdmin
                  ? 'Viewing all published curriculum grades with administrative privileges.'
                  : grades.length === 1
                    ? `Welcome back. Select your assigned curriculum (${grades[0].name}) to access study units, video lessons, and revision materials.`
                    : grades.length > 1
                      ? `Welcome back. Select from your ${grades.length} assigned grade curriculums below to view study units and lessons.`
                      : 'Welcome to your student workspace. Please wait for an administrator to assign your curriculum grade(s).'}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="/dashboard/tutes"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-white bg-[#112A45] hover:bg-[#1a3d63] px-4 py-1.5 rounded-xl shadow-sm shadow-[#112A45]/20 transition"
                >
                  <BookOpen className="w-3.5 h-3.5 text-[#25B8D9]" />
                  <span>Study Tutes</span>
                </Link>
                <Link
                  href="/profile"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-[#112A45] hover:text-[#25B8D9] bg-white hover:bg-[#E3E8ED]/40 border border-[#E3E8ED] px-3.5 py-1.5 rounded-xl shadow-xs transition"
                >
                  <User className="w-3.5 h-3.5 text-[#25B8D9]" />
                  <span>Manage Profile</span>
                </Link>
                {isAdmin && (
                  <Link
                    href="/admin/dashboard"
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#112A45] hover:text-[#25B8D9] bg-[#25B8D9]/15 border border-[#25B8D9]/30 px-3.5 py-1.5 rounded-xl transition"
                  >
                    <span>Admin Dashboard</span>
                  </Link>
                )}
              </div>
            </div>
            
            {/* Metrics card */}
            <div className="flex items-center gap-3.5 bg-white backdrop-blur border border-[#E3E8ED] rounded-2xl p-4 w-full md:w-auto min-w-[200px] shadow-sm">
              <div className="w-11 h-11 rounded-xl bg-[#25B8D9]/15 flex items-center justify-center text-[#25B8D9]">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-black text-[#112A45]">
                  {isAdmin
                    ? `${grades.length} Grades`
                    : grades.length === 1
                      ? grades[0].name
                      : grades.length > 1
                        ? `${grades.length} Grades`
                        : 'Not Assigned'}
                </p>
                <p className="text-xs text-[#656D75] font-medium">
                  {isAdmin ? 'Available Grades' : grades.length > 1 ? 'Enrolled Classes' : 'Assigned Grade'}
                </p>
              </div>
            </div>
          </div>

          {/* Pending Verification Notice */}
          {!profile?.is_verified && (
            <div className="mt-6 flex items-start gap-3.5 bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4">
              <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-amber-800 text-xs sm:text-sm">Account Verification Pending</h4>
                <p className="text-amber-700/90 text-xs mt-0.5 leading-relaxed">
                  Your registered student account is currently awaiting administrative approval. You can explore curriculum units, and lesson material links will unlock once the admin approves your account.
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Grade Selection Section */}
        <section className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-xl sm:text-2xl font-black tracking-tight text-[#112A45]">
                {isAdmin ? 'Curriculum Grades' : 'Your Assigned Curriculum'}
              </h3>
              <p className="text-[#656D75] text-xs sm:text-sm">
                {isAdmin
                  ? 'All class levels available in the system'
                  : 'Access your enrolled grade curriculum units and lesson archives'}
              </p>
            </div>
          </div>

          {fetchingGrades ? (
            <div className="text-center py-16 bg-white border border-[#E3E8ED] rounded-3xl flex flex-col items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/graduation.svg"
                alt="Loading"
                className="w-16 h-16 object-contain animate-pulse mb-3"
              />
              <p className="text-xs text-[#656D75] font-medium animate-pulse">Loading your assigned curriculum...</p>
            </div>
          ) : grades.length === 0 ? (
            <div className="text-center py-16 px-6 bg-white border border-[#E3E8ED] rounded-3xl max-w-2xl mx-auto shadow-sm">
              <div className="w-16 h-16 bg-amber-500/10 text-amber-600 flex items-center justify-center mx-auto mb-4 rounded-2xl border border-amber-500/20">
                <AlertCircle className="w-8 h-8" />
              </div>
              <h4 className="text-[#112A45] font-bold text-lg mb-2">
                {isAdmin ? 'No Grades Created Yet' : 'No Grades Assigned Yet'}
              </h4>
              <p className="text-[#656D75] text-xs sm:text-sm leading-relaxed max-w-md mx-auto">
                {isAdmin
                  ? 'You can create curriculum grades from the Admin Dashboard Studio.'
                  : 'Your student account is active, but an administrator has not assigned you to any class grades yet. Please contact your instructor or wait until your grade is assigned.'}
              </p>
              {isAdmin && (
                <div className="mt-5">
                  <Link
                    href="/admin/dashboard"
                    className="inline-flex items-center gap-2 bg-[#112A45] text-white text-xs font-bold px-4 py-2.5 rounded-xl hover:bg-[#1a3d63] transition"
                  >
                    Go to Admin Dashboard
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className={`grid grid-cols-1 ${grades.length === 1 ? 'max-w-md' : 'md:grid-cols-2 lg:grid-cols-3'} gap-6`}>
              {grades.map((grade, i) => {
                const IconComponent = gradeIcons[i % gradeIcons.length]
                return (
                  <Link key={grade.id} href={`/grades/${grade.id}`} className="group">
                    <div className={`relative h-56 bg-gradient-to-br ${gradeGradients[i % gradeGradients.length]} rounded-3xl p-6 flex flex-col justify-between overflow-hidden cursor-pointer shadow-lg hover:shadow-2xl hover:scale-[1.02] active:scale-[0.99] transition-all duration-300 border border-white/15 text-white`}>
                      {/* Decorative Background Icon */}
                      <div className="absolute -right-6 -bottom-6 opacity-15 group-hover:opacity-25 group-hover:scale-110 transition-all duration-300">
                        <IconComponent className="w-40 h-40" />
                      </div>
                      
                      {/* Card Top */}
                      <div className="flex justify-between items-start">
                        <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center text-white border border-white/20 shadow-inner">
                          <IconComponent className="w-6 h-6" />
                        </div>
                        <span className="text-[11px] bg-white/15 backdrop-blur-md px-3 py-1 rounded-full text-white font-semibold border border-white/15">
                          {isAdmin ? 'Curriculum' : 'Enrolled Class'}
                        </span>
                      </div>

                      {/* Card Bottom */}
                      <div className="space-y-1.5 relative z-10">
                        <div>
                          <p className="text-white/80 uppercase tracking-widest text-[10px] font-bold">
                            ICT Education
                          </p>
                          <h4 className="text-3xl font-black tracking-tight text-white">
                            {grade.name}
                          </h4>
                        </div>
                        <div className="flex items-center gap-1 text-white/90 font-bold text-xs pt-2 group-hover:gap-2 transition-all">
                          <span>Explore Units</span>
                          <ChevronRight className="w-4 h-4" />
                        </div>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </section>

      </main>
    </div>
  )
}
