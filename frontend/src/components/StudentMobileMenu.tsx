'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/authStore'
import {
  User,
  LogOut,
  GraduationCap,
  X,
  Download,
  Award,
  BookOpen,
} from 'lucide-react'

export function StudentMobileMenu() {
  const [isOpen, setIsOpen] = useState(false)
  const { user, profile, signOut } = useAuthStore()
  const pathname = usePathname()
  const [prevPathname, setPrevPathname] = useState(pathname)
  const router = useRouter()

  // Close menu on route change without triggering cascading effect renders
  if (pathname !== prevPathname) {
    setPrevPathname(pathname)
    setIsOpen(false)
  }

  // If user is not logged in, don't show the student floating menu
  if (!user) return null

  const avatarUrl = profile?.avatar_url
  const initialLetter = (profile?.full_name || user?.email || 'S')[0].toUpperCase()

  const handleSignOut = async () => {
    setIsOpen(false)
    await signOut()
    router.push('/login')
  }

  return (
    <div className="md:hidden">
      {/* Dimmed Backdrop when menu is open */}
      {isOpen && (
        <div
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 bg-[#112A45]/50 backdrop-blur-xs z-50 transition-opacity duration-300 animate-fadeIn"
          aria-hidden="true"
        />
      )}

      {/* Floating Action Menu Container */}
      <div className="fixed bottom-6 right-5 z-50 flex flex-col items-end gap-3 pointer-events-none">
        
        {/* Expanded Options (appear as rounded buttons floating upwards) */}
        {isOpen && (
          <div className="flex flex-col items-end gap-3 mb-1 pointer-events-auto transition-all duration-300">
            
            {/* 1. Student Identity Capsule (Mini Profile Status) */}
            <div className="flex items-center gap-2.5 bg-white/95 backdrop-blur-xl border border-[#E3E8ED] rounded-2xl px-3.5 py-2 shadow-xl animate-slideUp">
              <div className="w-7 h-7 rounded-xl overflow-hidden bg-[#25B8D9]/15 text-[#112A45] font-bold text-xs flex items-center justify-center">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  initialLetter
                )}
              </div>
              <div className="text-left max-w-[150px]">
                <p className="text-xs font-bold text-[#112A45] truncate">
                  {profile?.full_name || user?.email?.split('@')[0]}
                </p>
                <p className="text-[10px] text-[#656D75] truncate">
                  {profile?.is_verified ? 'Verified Student' : 'Pending Verification'}
                </p>
              </div>
            </div>

            {/* 2. Profile Button */}
            <Link
              href="/profile"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 group animate-slideUp [animation-delay:40ms]"
            >
              <span className="bg-white/95 backdrop-blur-md text-[#112A45] border border-[#E3E8ED] text-xs font-bold px-3 py-1.5 rounded-full shadow-lg">
                My Profile
              </span>
              <div className={`w-12 h-12 rounded-full shadow-lg flex items-center justify-center transition-transform active:scale-95 border-2 ${
                pathname === '/profile'
                  ? 'bg-[#112A45] text-white border-[#25B8D9] ring-2 ring-[#25B8D9]/40'
                  : 'bg-white text-[#112A45] border-[#E3E8ED]'
              }`}>
                <User className="w-5 h-5" />
              </div>
            </Link>

            {/* 3. Dashboard Button */}
            <Link
              href="/dashboard"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 group animate-slideUp [animation-delay:80ms]"
            >
              <span className="bg-white/95 backdrop-blur-md text-[#112A45] border border-[#E3E8ED] text-xs font-bold px-3 py-1.5 rounded-full shadow-lg">
                Dashboard
              </span>
              <div className={`w-12 h-12 rounded-full shadow-lg flex items-center justify-center transition-transform active:scale-95 border-2 ${
                pathname === '/dashboard'
                  ? 'bg-[#112A45] text-white border-[#25B8D9] ring-2 ring-[#25B8D9]/40'
                  : 'bg-white text-[#112A45] border-[#E3E8ED]'
              }`}>
                <GraduationCap className="w-5 h-5" />
              </div>
            </Link>

            {/* 3.25. Study Tutes Button */}
            <Link
              href="/dashboard/tutes"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 group animate-slideUp [animation-delay:90ms]"
            >
              <span className="bg-white/95 backdrop-blur-md text-[#112A45] border border-[#E3E8ED] text-xs font-bold px-3 py-1.5 rounded-full shadow-lg">
                Study Tutes
              </span>
              <div className={`w-12 h-12 rounded-full shadow-lg flex items-center justify-center transition-transform active:scale-95 border-2 ${
                pathname.startsWith('/dashboard/tutes')
                  ? 'bg-[#112A45] text-white border-[#25B8D9] ring-2 ring-[#25B8D9]/40'
                  : 'bg-white text-[#25B8D9] border-[#E3E8ED]'
              }`}>
                <BookOpen className="w-5 h-5" />
              </div>
            </Link>

            {/* 3.5. Exam Results Button */}
            <Link
              href="/exam-results"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-3 group animate-slideUp [animation-delay:100ms]"
            >
              <span className="bg-white/95 backdrop-blur-md text-[#112A45] border border-[#E3E8ED] text-xs font-bold px-3 py-1.5 rounded-full shadow-lg">
                Exam Results
              </span>
              <div className={`w-12 h-12 rounded-full shadow-lg flex items-center justify-center transition-transform active:scale-95 border-2 ${
                pathname.startsWith('/exam-results')
                  ? 'bg-[#112A45] text-white border-[#25B8D9] ring-2 ring-[#25B8D9]/40'
                  : 'bg-white text-[#25B8D9] border-[#E3E8ED]'
              }`}>
                <Award className="w-5 h-5" />
              </div>
            </Link>

            {/* 4. Install App Button */}
            <button
              type="button"
              onClick={() => {
                setIsOpen(false)
                window.dispatchEvent(new CustomEvent('open-pwa-install'))
              }}
              className="flex items-center gap-3 group animate-slideUp [animation-delay:140ms] cursor-pointer"
            >
              <span className="bg-white/95 backdrop-blur-md text-[#112A45] border border-[#E3E8ED] text-xs font-bold px-3 py-1.5 rounded-full shadow-lg">
                Install App
              </span>
              <div className="w-12 h-12 rounded-full bg-gradient-to-r from-[#112A45] to-[#25B8D9] text-white border-2 border-[#25B8D9]/40 shadow-lg flex items-center justify-center transition-transform active:scale-95">
                <Download className="w-5 h-5" />
              </div>
            </button>

            {/* 5. Logout Button */}
            <button
              type="button"
              onClick={handleSignOut}
              className="flex items-center gap-3 group animate-slideUp [animation-delay:160ms] cursor-pointer"
            >
              <span className="bg-red-500/90 backdrop-blur-md text-white border border-red-400/30 text-xs font-bold px-3 py-1.5 rounded-full shadow-lg">
                Sign Out
              </span>
              <div className="w-12 h-12 rounded-full bg-red-600 text-white border-2 border-red-400 shadow-xl shadow-red-500/30 flex items-center justify-center transition-transform active:scale-95">
                <LogOut className="w-5 h-5" />
              </div>
            </button>

          </div>
        )}

        {/* Main Floating Trigger Button (Bottom Rounded Button) */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          aria-expanded={isOpen}
          aria-label="Student Actions Menu"
          className={`pointer-events-auto w-14 h-14 rounded-full shadow-2xl flex items-center justify-center transition-all duration-300 active:scale-90 border-2 cursor-pointer ${
            isOpen
              ? 'bg-[#112A45] text-white border-[#25B8D9]/40 rotate-90 scale-105'
              : 'bg-gradient-to-tr from-[#112A45] to-[#25B8D9] text-white border-white/40 shadow-[#112A45]/30 hover:scale-105'
          }`}
        >
          {isOpen ? (
            <X className="w-6 h-6" />
          ) : (
            <div className="relative w-full h-full flex items-center justify-center">
              {avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarUrl}
                  alt="Profile"
                  className="w-11 h-11 rounded-full object-cover border border-white/40"
                />
              ) : (
                <div className="flex flex-col items-center justify-center">
                  <User className="w-6 h-6" />
                </div>
              )}
              {/* Online / Active Indicator Dot */}
              <span className="absolute top-0 right-0 w-3.5 h-3.5 bg-[#25B8D9] border-2 border-white rounded-full" />
            </div>
          )}
        </button>

      </div>
    </div>
  )
}
