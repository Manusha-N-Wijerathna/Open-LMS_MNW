'use client'

import React, { useState, useEffect, use, useMemo } from 'react'
import Link from 'next/link'
import api from '@/lib/api'
import { GradeResultsResponse, TermCardData, getTermSlug } from '@/lib/types/exam-result'
import {
  GraduationCap,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Layers,
  Sparkles,
  BookOpen,
  TrendingUp,
  AlertCircle,
  RefreshCw,
  Search,
  Users
} from 'lucide-react'

export default function GradeTermHubPage({
  params,
}: {
  params: Promise<{ gradeSlug: string }>
}) {
  const resolvedParams = use(params)
  const gradeSlug = resolvedParams.gradeSlug

  const [data, setData] = useState<GradeResultsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const handleRefresh = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.get<GradeResultsResponse>(`/content/exam-results/${gradeSlug}`)
      setData(res.data)
    } catch (err: unknown) {
      console.error('Error fetching exam results:', err)
      const errorMsg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        'Failed to load examination terms. Please try again later.'
      setError(errorMsg)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let ignore = false
    api
      .get<GradeResultsResponse>(`/content/exam-results/${gradeSlug}`)
      .then((res) => {
        if (!ignore) {
          setData(res.data)
          setLoading(false)
        }
      })
      .catch((err: unknown) => {
        if (!ignore) {
          console.error('Error fetching exam results:', err)
          const errorMsg =
            (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
            'Failed to load examination terms. Please try again later.'
          setError(errorMsg)
          setLoading(false)
        }
      })

    return () => {
      ignore = true
    }
  }, [gradeSlug])

  // Aggregate results into distinct terms given by the admin
  const termCards: TermCardData[] = useMemo(() => {
    if (!data?.results || data.results.length === 0) return []

    const termGroups: Record<string, typeof data.results> = {}

    data.results.forEach((r) => {
      const termName = (r.term || r.exams?.term || 'Evaluation Term').trim()
      if (!termGroups[termName]) {
        termGroups[termName] = []
      }
      termGroups[termName].push(r)
    })

    return Object.entries(termGroups).map(([termName, termResults]) => {
      const totalCandidates = termResults.length
      let totalMarks = 0
      let scoredCount = 0
      let highestMarks = 0
      let lowestMarks = 100
      let passedCount = 0
      let distinctionCount = 0
      const subjectsSet = new Set<string>()
      let academicYear = 2026

      termResults.forEach((r) => {
        if (r.academic_year) academicYear = r.academic_year
        if (r.subject) subjectsSet.add(r.subject)

        if (r.marks !== null && r.marks !== undefined) {
          const m = Number(r.marks)
          totalMarks += m
          scoredCount++
          if (m > highestMarks) highestMarks = m
          if (m < lowestMarks) lowestMarks = m
        }
        const letter = (r.grade_letter || '').trim().toUpperCase()
        if (['A', 'B', 'C', 'S', 'D'].includes(letter) || (r.marks !== null && r.marks !== undefined && r.marks >= 35)) {
          passedCount++
        }
        if (letter === 'A' || (r.marks !== null && r.marks !== undefined && r.marks >= 75)) {
          distinctionCount++
        }
      })

      const averageMarks = scoredCount > 0 ? Math.round((totalMarks / scoredCount) * 10) / 10 : 0
      const passRate = totalCandidates > 0 ? Math.round((passedCount / totalCandidates) * 100) : 0
      if (scoredCount === 0) lowestMarks = 0

      return {
        term: termName,
        slug: getTermSlug(termName),
        academic_year: academicYear,
        total_candidates: totalCandidates,
        average_marks: averageMarks,
        highest_marks: highestMarks,
        lowest_marks: lowestMarks,
        passed_count: passedCount,
        distinction_count: distinctionCount,
        pass_rate: passRate,
        subjects: Array.from(subjectsSet),
      }
    })
  }, [data])

  const filteredTerms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return termCards
    return termCards.filter(
      (t) =>
        t.term.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q) ||
        t.academic_year.toString().includes(q) ||
        t.subjects.some((s) => s.toLowerCase().includes(q))
    )
  }, [termCards, searchQuery])

  const formattedGradeName =
    data?.grade?.name ||
    gradeSlug
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ')

  const termCardGradients = [
    {
      badge: 'bg-[#25B8D9]/15 text-[#112A45] border-[#25B8D9]/30',
      accent: 'from-[#112A45] to-[#25B8D9]',
      borderHover: 'group-hover:border-[#25B8D9]/60',
      bar: 'from-[#112A45] to-[#25B8D9]',
    },
    {
      badge: 'bg-[#112A45]/10 text-[#112A45] border-[#112A45]/20',
      accent: 'from-[#25B8D9] to-[#112A45]',
      borderHover: 'group-hover:border-[#25B8D9]/60',
      bar: 'from-[#25B8D9] to-[#112A45]',
    },
  ]

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#112A45] flex flex-col font-sans selection:bg-[#25B8D9] selection:text-white transition-colors duration-300">
      {/* Top Header */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-xl border-b border-[#E3E8ED] transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#112A45] to-[#25B8D9] flex items-center justify-center text-white shadow-lg shadow-[#25B8D9]/20 group-hover:scale-105 transition-transform duration-300">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <span className="font-extrabold text-base tracking-tight text-[#112A45] block leading-tight">
                #ict_for_future
              </span>
              <span className="text-[10px] uppercase font-bold tracking-widest text-[#25B8D9] block">
                Exam Portal
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/exam-results"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E3E8ED] bg-white text-xs font-semibold text-[#112A45] hover:bg-[#E3E8ED]/60 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>All Grades</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Main Content Body */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 w-full space-y-8">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#656D75]">
            <Link href="/" className="hover:text-[#112A45] transition">
              Home
            </Link>
            <span>/</span>
            <Link href="/exam-results" className="hover:text-[#112A45] transition">
              Exam Results
            </Link>
            <span>/</span>
            <span className="text-[#112A45] font-bold">{formattedGradeName}</span>
          </div>

          <button
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E3E8ED] bg-white text-xs font-semibold text-[#656D75] hover:text-[#112A45] hover:bg-[#E3E8ED]/50 transition disabled:opacity-50 cursor-pointer shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Hero Section Banner */}
        <div className="relative overflow-hidden rounded-3xl bg-[#112A45] text-white p-7 sm:p-10 shadow-2xl border border-[#112A45]">
          <div className="absolute top-0 right-0 -mr-16 -mt-16 w-80 h-80 rounded-full bg-[#25B8D9]/15 blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-1/3 -mb-20 w-80 h-80 rounded-full bg-[#25B8D9]/10 blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
                {formattedGradeName} Exam Results
              </h1>
              <p className="text-sm sm:text-base text-[#E3E8ED]/85 leading-relaxed">
                Select an examination term below to inspect candidate performance, ranked score sheets, and certified mark listings.
              </p>
            </div>

            {/* Quick Metrics Badge */}
            <div className="flex flex-wrap md:flex-col gap-3 shrink-0">
              <div className="px-4 py-3 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md">
                <span className="text-[11px] font-bold text-[#E3E8ED]/70 uppercase tracking-wider block">
                  Active Terms
                </span>
                <span className="text-xl sm:text-2xl font-black text-white">
                  {termCards.length} {termCards.length === 1 ? 'Term' : 'Terms'}
                </span>
              </div>
              <div className="px-4 py-3 rounded-2xl bg-white/10 border border-white/15 backdrop-blur-md">
                <span className="text-[11px] font-bold text-[#E3E8ED]/70 uppercase tracking-wider block">
                  Total Candidates
                </span>
                <span className="text-xl sm:text-2xl font-black text-[#25B8D9]">
                  {data?.summary?.total_subjects || 0}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Loading Spinner */}
        {loading && (
          <div className="py-20 flex flex-col items-center justify-center space-y-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/graduation.svg"
              alt="Loading"
              className="w-20 h-20 object-contain animate-pulse"
            />
            <p className="text-xs sm:text-sm font-semibold text-[#112A45] animate-pulse">
              Retrieving examination terms for {formattedGradeName}...
            </p>
          </div>
        )}

        {/* Error Banner */}
        {error && !loading && (
          <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-600 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="flex-1">
              <h4 className="font-bold text-sm">Failed to Load Examination Terms</h4>
              <p className="text-xs mt-1 leading-relaxed opacity-90">{error}</p>
              <button
                onClick={handleRefresh}
                className="mt-3 px-3 py-1.5 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-500 transition"
              >
                Try Again
              </button>
            </div>
          </div>
        )}

        {/* Loaded Terms Section */}
        {!loading && !error && (
          <div className="space-y-6">
            {/* Search Filter Bar */}
            {termCards.length > 1 && (
              <div className="flex items-center justify-between gap-4">
                <div className="relative max-w-sm w-full">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#656D75] pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search examination terms..."
                    className="w-full pl-10 pr-4 py-2 rounded-2xl bg-white border border-[#E3E8ED] text-xs sm:text-sm text-[#112A45] placeholder:text-[#656D75]/70 focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/35 shadow-sm"
                  />
                </div>
                <span className="text-xs font-semibold text-[#656D75]">
                  Showing {filteredTerms.length} of {termCards.length} Terms
                </span>
              </div>
            )}

            {/* Term Cards Grid */}
            {filteredTerms.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredTerms.map((termItem, idx) => {
                  const style = termCardGradients[idx % termCardGradients.length]
                  const targetUrl = `/exam-results/${gradeSlug}/${termItem.slug}`

                  return (
                    <Link
                      key={termItem.term}
                      href={targetUrl}
                      className={`group relative rounded-3xl bg-white border border-[#E3E8ED] p-6 sm:p-7 shadow-sm hover:shadow-xl hover:shadow-[#112A45]/10 transition-all duration-300 flex flex-col justify-between hover:-translate-y-1 cursor-pointer overflow-hidden ${style.borderHover}`}
                    >
                      {/* Top Accent Strip */}
                      <div className={`absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r ${style.accent}`} />

                      <div className="space-y-4">
                        {/* Header Badges */}
                        <div className="flex items-start justify-between gap-3">
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-extrabold border shadow-xs ${style.badge}`}
                          >
                            <Calendar className="w-3.5 h-3.5" />
                            <span>{termItem.academic_year}</span>
                          </span>

                          <span className="text-[11px] font-bold text-[#656D75] flex items-center gap-1">
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>{termItem.subjects.join(', ') || 'ICT'}</span>
                          </span>
                        </div>

                        {/* Term Name given by admin */}
                        <div>
                          <h3 className="text-lg sm:text-xl font-black text-[#112A45] tracking-tight group-hover:text-[#25B8D9] transition-colors">
                            {termItem.term}
                          </h3>
                          <p className="text-xs text-[#656D75] mt-1 flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-[#656D75]" />
                            <span>{termItem.total_candidates} Candidates Evaluated</span>
                          </p>
                        </div>

                        {/* Performance Metrics Box */}
                        <div className="p-4 rounded-2xl bg-[#E3E8ED]/35 border border-[#E3E8ED] space-y-3">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#656D75] font-semibold flex items-center gap-1">
                              <TrendingUp className="w-3.5 h-3.5 text-[#25B8D9]" />
                              <span>Average Score</span>
                            </span>
                            <span className="font-extrabold text-[#112A45]">
                              {termItem.average_marks}%
                            </span>
                          </div>

                          {/* Progress bar */}
                          <div className="w-full bg-[#E3E8ED] h-2 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full bg-gradient-to-r ${style.bar} transition-all duration-500`}
                              style={{ width: `${Math.min(100, Math.max(0, termItem.average_marks))}%` }}
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#E3E8ED] text-[11px]">
                            <div>
                              <span className="text-[#656D75] block">Top Score</span>
                              <span className="font-bold text-[#25B8D9]">
                                {termItem.highest_marks}%
                              </span>
                            </div>
                            <div>
                              <span className="text-[#656D75] block">Distinctions (&apos;A&apos;)</span>
                              <span className="font-bold text-[#112A45]">
                                {termItem.distinction_count} Students
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Footer Action Button */}
                      <div className="pt-5 mt-5 border-t border-[#E3E8ED] flex items-center justify-between text-xs font-bold text-[#112A45] group-hover:text-[#25B8D9] group-hover:translate-x-1 transition-all">
                        <span>View Term Results</span>
                        <ArrowRight className="w-4 h-4 text-[#25B8D9]" />
                      </div>
                    </Link>
                  )
                })}
              </div>
            ) : (
              /* Empty State */
              <div className="p-12 sm:p-16 rounded-3xl bg-white border border-[#E3E8ED] text-center space-y-4 shadow-sm">
                <div className="w-16 h-16 rounded-2xl bg-[#25B8D9]/15 border border-[#25B8D9]/30 text-[#25B8D9] flex items-center justify-center mx-auto text-2xl">
                  <Layers className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-black text-[#112A45]">
                  No Examination Terms Published Yet
                </h3>
                <p className="text-xs sm:text-sm text-[#656D75] max-w-md mx-auto leading-relaxed">
                  Results for {formattedGradeName} have not yet been categorized into examination terms by the admin. Please check back soon or browse other grades.
                </p>
                <div className="pt-2">
                  <Link
                    href="/exam-results"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#112A45] hover:bg-[#1a3d63] transition shadow-md shadow-[#112A45]/20"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 text-[#25B8D9]" />
                    <span>Back to All Grades</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
