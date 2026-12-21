'use client'

import React, { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  BookOpen,
  ArrowLeft,
  ExternalLink,
  Search,
  ChevronDown,
  ChevronRight,
  Layers,
  Filter,
  LogOut,
  GraduationCap,
  Sparkles,
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import api from '@/lib/api'
import { Tute } from '@/lib/types/tute'
import { formatDriveOpenUrl } from '@/lib/drive'
import { StudentMobileMenu } from '@/components/StudentMobileMenu'

interface UnitGroup {
  key: string
  unitNumber: string
  unitTitle: string
  items: Tute[]
}

export default function StudentTutesPage() {
  const router = useRouter()
  const { user, loading, signOut } = useAuthStore()

  const [tutes, setTutes] = useState<Tute[]>([])
  const [fetching, setFetching] = useState(true)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedUnit, setSelectedUnit] = useState<string>('all')
  const [collapsedUnits, setCollapsedUnits] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (loading) return
    if (!user) {
      router.push('/login')
      return
    }

    let active = true
    api.get('/content/tutes')
      .then((res) => {
        if (active) {
          const list = Array.isArray(res.data?.tutes) ? (res.data.tutes as Tute[]) : []
          setTutes(list)
        }
      })
      .catch(() => {
        if (active) setTutes([])
      })
      .finally(() => {
        if (active) setFetching(false)
      })

    return () => {
      active = false
    }
  }, [user, loading, router])

  const unitOptions = useMemo(() => {
    const map = new Map<string, string>()
    tutes.forEach((t) => {
      if (!map.has(t.unit_number)) {
        map.set(t.unit_number, t.unit_title)
      }
    })
    return Array.from(map.entries()).sort((a, b) =>
      a[0].localeCompare(b[0], undefined, { numeric: true })
    )
  }, [tutes])

  const groupedUnits = useMemo<UnitGroup[]>(() => {
    const filtered = tutes.filter((t) => {
      if (selectedUnit !== 'all' && t.unit_number !== selectedUnit) return false
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase()
        const matchTitle = t.title.toLowerCase().includes(q)
        const matchDesc = (t.description || '').toLowerCase().includes(q)
        const matchUnit = t.unit_number.toLowerCase().includes(q) || t.unit_title.toLowerCase().includes(q)
        if (!matchTitle && !matchDesc && !matchUnit) return false
      }
      return true
    })

    const groups = new Map<string, UnitGroup>()
    filtered.forEach((item) => {
      const key = `${item.unit_number}::${item.unit_title}`
      const existing = groups.get(key)
      if (existing) {
        existing.items.push(item)
      } else {
        groups.set(key, {
          key,
          unitNumber: item.unit_number,
          unitTitle: item.unit_title,
          items: [item],
        })
      }
    })

    return Array.from(groups.values()).sort((a, b) =>
      a.unitNumber.localeCompare(b.unitNumber, undefined, { numeric: true })
    )
  }, [tutes, selectedUnit, searchQuery])

  const toggleUnit = (key: string) => {
    setCollapsedUnits((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-transparent flex flex-col items-center justify-center p-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/graduation.svg"
          alt="Loading"
          className="w-24 h-24 object-contain animate-pulse mb-4"
        />
        <p className="text-[#112A45] text-sm font-bold tracking-wide animate-pulse">
          Loading your study tutes...
        </p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-transparent text-[#112A45] relative overflow-hidden transition-colors duration-300">
      {/* Header / Navbar */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-xl border-b border-[#E3E8ED] px-6 py-4 transition-all">
        <div className="max-w-6xl mx-auto flex justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <Link href="/dashboard" className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#112A45] to-[#25B8D9] flex items-center justify-center text-white shadow-lg shadow-[#25B8D9]/20">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="text-lg sm:text-xl font-black tracking-tight bg-gradient-to-r from-[#112A45] to-[#25B8D9] bg-clip-text text-transparent">
                  #ict_for_future
                </span>
                <span className="text-[9px] uppercase font-bold tracking-widest text-[#656D75] -mt-1">
                  Study Tutes
                </span>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E3E8ED] bg-white hover:bg-[#E3E8ED]/40 text-xs font-bold text-[#112A45] shadow-xs transition"
            >
              <ArrowLeft className="w-4 h-4 text-[#25B8D9]" />
              <span className="hidden sm:inline">Back to Dashboard</span>
            </Link>

            <button
              type="button"
              onClick={signOut}
              className="hidden md:flex items-center gap-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/30 text-red-600 text-xs font-semibold px-3.5 py-2.5 rounded-xl transition duration-200 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 sm:py-10 relative z-10 space-y-8">
        {/* Hero Intro + Filter Bar */}
        <section className="bg-gradient-to-r from-white via-[#F4F7FA] to-[#E3E8ED]/60 border border-[#E3E8ED] rounded-3xl p-6 sm:p-10 relative overflow-hidden shadow-xl shadow-[#112A45]/5 space-y-6">
          <div className="absolute top-0 right-0 w-64 h-64 bg-[#25B8D9]/10 rounded-full blur-3xl -z-10" />
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <h2 className="text-2xl sm:text-4xl font-black tracking-tight text-[#112A45]">
                Assigned Study Tutes
              </h2>
              <p className="text-xs sm:text-sm text-[#656D75] max-w-xl leading-relaxed">
                Access downloadable PDF tutorials and revision sheets assigned to your grade.
              </p>
            </div>

            <div className="flex items-center gap-3.5 bg-white backdrop-blur border border-[#E3E8ED] rounded-2xl p-4 w-full md:w-auto min-w-[200px] shadow-sm">
              <div className="w-11 h-11 rounded-xl bg-[#25B8D9]/15 flex items-center justify-center text-[#25B8D9]">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xl sm:text-2xl font-black text-[#112A45]">{tutes.length}</p>
                <p className="text-xs text-[#656D75] font-medium">
                  {tutes.length === 1 ? 'Tutorial Available' : 'Tutorials Available'}
                </p>
              </div>
            </div>
          </div>

          {/* Search & Unit Filter */}
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#656D75] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by tute title, unit, or topic..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E3E8ED] bg-[#F4F7FA]/60 focus:bg-white text-sm text-[#112A45] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30 focus:border-[#25B8D9] transition"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-[#656D75] shrink-0" />
              <select
                value={selectedUnit}
                onChange={(e) => setSelectedUnit(e.target.value)}
                className="w-full sm:w-56 px-3.5 py-2.5 rounded-xl border border-[#E3E8ED] bg-[#F4F7FA]/60 focus:bg-white text-xs sm:text-sm font-bold text-[#112A45] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30 cursor-pointer"
              >
                <option value="all">All Units</option>
                {unitOptions.map(([num, uTitle]) => (
                  <option key={num} value={num}>
                    {num} — {uTitle}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        {/* Loading Skeletons */}
        {fetching ? (
          <div className="space-y-6">
            <div className="flex items-center justify-center gap-3 py-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/graduation.svg" alt="Loading" className="w-12 h-12 object-contain animate-pulse" />
              <span className="text-xs font-bold text-[#112A45] animate-pulse">Fetching assigned tutes...</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="bg-white border border-[#E3E8ED] rounded-2xl p-6 space-y-4 animate-pulse shadow-xs"
                >
                  <div className="h-5 w-20 bg-[#E3E8ED] rounded-lg" />
                  <div className="h-5 w-3/4 bg-[#E3E8ED] rounded" />
                  <div className="h-4 w-full bg-[#E3E8ED] rounded" />
                  <div className="h-10 w-full bg-[#E3E8ED] rounded-xl mt-2" />
                </div>
              ))}
            </div>
          </div>
        ) : groupedUnits.length === 0 ? (
          <div className="bg-white border border-[#E3E8ED] rounded-3xl p-12 text-center shadow-sm space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-[#25B8D9]/15 text-[#25B8D9] flex items-center justify-center mx-auto">
              <BookOpen className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-extrabold text-[#112A45]">
              {tutes.length === 0
                ? 'No tutes have been assigned to your grade yet.'
                : 'No tutes match your search or unit filter.'}
            </h3>
            <p className="text-xs sm:text-sm text-[#656D75] max-w-md mx-auto">
              {tutes.length === 0
                ? 'Check back later or contact your instructor if you expect study tutorials for your enrolled grade.'
                : 'Try clearing the search box or selecting "All Units".'}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {groupedUnits.map((group) => {
              const isCollapsed = Boolean(collapsedUnits[group.key])
              return (
                <section
                  key={group.key}
                  className="bg-white border border-[#E3E8ED] rounded-3xl overflow-hidden shadow-sm"
                >
                  {/* Expandable Unit Header */}
                  <button
                    type="button"
                    onClick={() => toggleUnit(group.key)}
                    className="w-full px-6 py-4 bg-[#F4F7FA]/70 hover:bg-[#F4F7FA] border-b border-[#E3E8ED] flex items-center justify-between gap-4 text-left transition cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <span className="px-3 py-1 rounded-xl bg-[#112A45] text-[#25B8D9] text-xs font-extrabold tracking-wide shadow-xs">
                        {group.unitNumber}
                      </span>
                      <div>
                        <h3 className="text-base sm:text-lg font-extrabold text-[#112A45]">
                          {group.unitTitle}
                        </h3>
                        <p className="text-xs text-[#656D75]">
                          {group.items.length} {group.items.length === 1 ? 'Tute' : 'Tutes'}
                        </p>
                      </div>
                    </div>
                    {isCollapsed ? (
                      <ChevronRight className="w-5 h-5 text-[#656D75]" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-[#656D75]" />
                    )}
                  </button>

                  {!isCollapsed && (
                    <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                      {group.items.map((tute) => {
                        const safeHref = formatDriveOpenUrl(tute.drive_link) || tute.drive_link
                        return (
                          <div
                            key={tute.id}
                            className="bg-white border border-[#E3E8ED] hover:border-[#25B8D9]/50 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-xs hover:shadow-md transition-all"
                          >
                            <div className="space-y-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#25B8D9]/15 border border-[#25B8D9]/30 text-[#112A45] text-[11px] font-extrabold">
                                  {tute.unit_number}
                                </span>
                                {tute.grade_name && (
                                  <span className="text-[11px] font-semibold text-[#656D75]">
                                    {tute.grade_name}
                                  </span>
                                )}
                              </div>
                              <h4 className="font-extrabold text-[#112A45] text-base leading-snug">
                                {tute.title}
                              </h4>
                              {tute.description && (
                                <p className="text-xs text-[#656D75] leading-relaxed line-clamp-3">
                                  {tute.description}
                                </p>
                              )}
                            </div>

                            <a
                              href={safeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#112A45] hover:bg-[#1a3c61] text-white text-xs font-bold shadow-sm shadow-[#112A45]/20 transition active:scale-95"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>View / Download Tute</span>
                            </a>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </section>
              )
            })}
          </div>
        )}
      </main>

      <StudentMobileMenu />
    </div>
  )
}
