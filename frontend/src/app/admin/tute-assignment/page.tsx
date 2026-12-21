'use client'

import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  BookOpen,
  ExternalLink,
  Pencil,
  Trash2,
  Plus,
  Search,
  AlertCircle,
  CheckCircle2,
  X,
  Menu,
  Filter,
  Link2,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import api from '@/lib/api'
import { AdminSidebar } from '@/components/admin/AdminSidebar'
import { validateAndNormalizeDriveLink } from '@/lib/drive'
import { Tute } from '@/lib/types/tute'

interface Grade {
  id: number
  name: string
  display_order: number
}

interface AdminProfile {
  id: string
  full_name: string | null
  role: string
}

function getApiErrorMessage(err: unknown, fallback: string): string {
  const apiErr = err as { response?: { data?: { detail?: string; error?: string } } }
  return apiErr?.response?.data?.detail || apiErr?.response?.data?.error || fallback
}

export default function AdminTuteAssignmentPage() {
  const router = useRouter()
  const [verifying, setVerifying] = useState(true)
  const [adminUser, setAdminUser] = useState<AdminProfile | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)

  const [grades, setGrades] = useState<Grade[]>([])
  const [tutes, setTutes] = useState<Tute[]>([])
  const [loadingTutes, setLoadingTutes] = useState(true)

  // Form state (used for Create & Edit)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [gradeId, setGradeId] = useState<string>('')
  const [unitNumber, setUnitNumber] = useState('')
  const [unitTitle, setUnitTitle] = useState('')
  const [driveLink, setDriveLink] = useState('')
  const [driveError, setDriveError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Filter state
  const [filterGrade, setFilterGrade] = useState<string>('all')
  const [filterUnit, setFilterUnit] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState<Tute | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Toast feedback
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type })
    window.setTimeout(() => setToast(null), 4000)
  }, [])

  const fetchData = useCallback(async () => {
    setLoadingTutes(true)
    try {
      const [gradesRes, tutesRes] = await Promise.all([
        api.get('/content/grades'),
        api.get('/admin/tutes'),
      ])
      const fetchedGrades = Array.isArray(gradesRes.data) ? (gradesRes.data as Grade[]) : []
      setGrades(fetchedGrades)
      setGradeId((prev) => (prev || (fetchedGrades[0] ? String(fetchedGrades[0].id) : '')))

      const fetchedTutes = Array.isArray(tutesRes.data?.tutes) ? (tutesRes.data.tutes as Tute[]) : []
      setTutes(fetchedTutes)
    } catch (err: unknown) {
      showToast(getApiErrorMessage(err, 'Failed to load tutes and grades'), 'error')
    } finally {
      setLoadingTutes(false)
    }
  }, [showToast])

  useEffect(() => {
    const mobileTimer =
      typeof window !== 'undefined' && window.innerWidth < 768
        ? window.setTimeout(() => setSidebarOpen(false), 0)
        : null
    let active = true
    const verifyAdmin = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) {
          router.push('/admin/login')
          return
        }
        const res = await api.get('/admin/users/me')
        if (res.data?.role !== 'admin') {
          await supabase.auth.signOut()
          router.push('/admin/login')
          return
        }
        if (active) {
          setAdminUser(res.data)
          setVerifying(false)
          void fetchData()
        }
      } catch {
        if (active) {
          await supabase.auth.signOut()
          router.push('/admin/login')
        }
      }
    }
    void verifyAdmin()
    return () => {
      active = false
      if (mobileTimer !== null) window.clearTimeout(mobileTimer)
    }
  }, [fetchData, router])

  const resetForm = () => {
    setEditingId(null)
    setTitle('')
    setDescription('')
    setUnitNumber('')
    setUnitTitle('')
    setDriveLink('')
    setDriveError(null)
    setFormError(null)
    if (grades[0]) {
      setGradeId(String(grades[0].id))
    }
  }

  const handleEditClick = (tute: Tute) => {
    setEditingId(tute.id)
    setTitle(tute.title)
    setDescription(tute.description || '')
    setGradeId(String(tute.grade_id))
    setUnitNumber(tute.unit_number)
    setUnitTitle(tute.unit_title)
    setDriveLink(tute.drive_link)
    setDriveError(null)
    setFormError(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleDriveLinkChange = (value: string) => {
    setDriveLink(value)
    if (!value.trim()) {
      setDriveError(null)
      return
    }
    const validation = validateAndNormalizeDriveLink(value)
    setDriveError(validation.valid ? null : validation.error || 'Invalid Google Drive URL')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    if (!title.trim()) {
      setFormError('Tute title is required.')
      return
    }
    if (!gradeId) {
      setFormError('Please select a grade.')
      return
    }
    if (!unitNumber.trim() || !unitTitle.trim()) {
      setFormError('Both Unit Number and Unit Title are required.')
      return
    }

    const driveCheck = validateAndNormalizeDriveLink(driveLink)
    if (!driveCheck.valid || !driveCheck.normalizedUrl) {
      setDriveError(driveCheck.error || 'Please enter a valid https://drive.google.com/ URL.')
      return
    }

    setSaving(true)
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        grade_id: parseInt(gradeId, 10),
        unit_number: unitNumber.trim(),
        unit_title: unitTitle.trim(),
        drive_link: driveCheck.normalizedUrl,
      }

      if (editingId) {
        await api.put(`/admin/tutes/${editingId}`, payload)
        showToast('Tute updated successfully.', 'success')
      } else {
        await api.post('/admin/tutes', payload)
        showToast('Tute assigned successfully.', 'success')
      }

      resetForm()
      await fetchData()
    } catch (err: unknown) {
      setFormError(getApiErrorMessage(err, 'Failed to save tute assignment.'))
    } finally {
      setSaving(false)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await api.delete(`/admin/tutes/${deleteTarget.id}`)
      showToast(`Deleted "${deleteTarget.title}".`, 'success')
      if (editingId === deleteTarget.id) {
        resetForm()
      }
      setDeleteTarget(null)
      await fetchData()
    } catch (err: unknown) {
      showToast(getApiErrorMessage(err, 'Failed to delete tute.'), 'error')
    } finally {
      setDeleting(false)
    }
  }

  const uniqueUnits = useMemo(() => {
    const map = new Map<string, string>()
    tutes.forEach((t) => {
      if (filterGrade !== 'all' && String(t.grade_id) !== filterGrade) return
      if (!map.has(t.unit_number)) {
        map.set(t.unit_number, t.unit_title)
      }
    })
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
  }, [tutes, filterGrade])

  const filteredTutes = useMemo(() => {
    return tutes.filter((t) => {
      if (filterGrade !== 'all' && String(t.grade_id) !== filterGrade) return false
      if (filterUnit !== 'all' && t.unit_number !== filterUnit) return false
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase()
        const matchTitle = t.title.toLowerCase().includes(q)
        const matchUnit = t.unit_number.toLowerCase().includes(q) || t.unit_title.toLowerCase().includes(q)
        const matchDesc = (t.description || '').toLowerCase().includes(q)
        if (!matchTitle && !matchUnit && !matchDesc) return false
      }
      return true
    })
  }, [tutes, filterGrade, filterUnit, searchQuery])

  if (verifying) {
    return (
      <div className="min-h-screen bg-[#F4F7FA] flex flex-col items-center justify-center relative overflow-hidden">
        <div className="relative z-10 flex flex-col items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/graduation.svg"
            alt="Loading"
            className="w-24 h-24 sm:w-28 sm:h-28 object-contain animate-pulse"
          />
          <p className="text-[#112A45] font-bold tracking-wide animate-pulse text-sm">
            Verifying administrative access...
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-dvh bg-[#F4F7FA] text-[#112A45] flex relative overflow-hidden">
      <AdminSidebar
        activeTab="tute-assignment"
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        adminName={adminUser?.full_name || 'Administrator'}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E3E8ED] px-4 sm:px-8 h-16 sm:h-20 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((prev) => !prev)}
              className="p-2 rounded-xl border border-[#E3E8ED] bg-white hover:bg-[#F4F7FA] text-[#112A45] transition cursor-pointer"
              title="Toggle sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-[#112A45] tracking-tight flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#25B8D9]" />
                <span>Tute Assignment</span>
              </h1>
              <p className="text-xs text-[#656D75] hidden sm:block">
                Assign Google Drive study tutorials organized by Grade and Unit
              </p>
            </div>
          </div>

          <div className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#25B8D9]/15 text-[#112A45] border border-[#25B8D9]/30">
            {tutes.length} {tutes.length === 1 ? 'Tute' : 'Tutes'} Assigned
          </div>
        </header>

        {/* Main Content */}
        <main className="p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-8">
          {/* Toast Notification */}
          {toast && (
            <div
              className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl border text-xs sm:text-sm font-semibold shadow-sm ${
                toast.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
          )}

          {/* Create / Edit Tute Form Card */}
          <section className="bg-white border border-[#E3E8ED] rounded-3xl p-6 sm:p-8 shadow-sm">
            <div className="flex items-center justify-between gap-4 mb-6">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#112A45] flex items-center gap-2">
                  {editingId ? (
                    <>
                      <Pencil className="w-4 h-4 text-[#25B8D9]" />
                      <span>Edit Assigned Tute</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4 text-[#25B8D9]" />
                      <span>Assign New Tute</span>
                    </>
                  )}
                </h2>
                <p className="text-xs text-[#656D75] mt-0.5">
                  Students enrolled in the selected grade will immediately see this tutorial under its unit.
                </p>
              </div>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-xl border border-[#E3E8ED] bg-[#F4F7FA] hover:bg-[#E3E8ED] text-[#112A45] transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel Edit</span>
                </button>
              )}
            </div>

            {formError && (
              <div className="mb-5 flex items-center gap-2 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Tute Title */}
              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-xs font-bold text-[#112A45]">
                  Tute Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder='e.g., Unit 03: Number Systems Complete Tute'
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E3E8ED] bg-[#F4F7FA]/60 focus:bg-white text-sm text-[#112A45] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30 focus:border-[#25B8D9] transition"
                  required
                />
              </div>

              {/* Grade */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#112A45]">
                  Grade <span className="text-red-500">*</span>
                </label>
                <select
                  value={gradeId}
                  onChange={(e) => setGradeId(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E3E8ED] bg-[#F4F7FA]/60 focus:bg-white text-sm text-[#112A45] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30 focus:border-[#25B8D9] transition cursor-pointer"
                  required
                >
                  <option value="" disabled>
                    Select a grade...
                  </option>
                  {grades.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Unit Number & Unit Title */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#112A45]">
                    Unit Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={unitNumber}
                    onChange={(e) => setUnitNumber(e.target.value)}
                    placeholder="e.g., Unit 03"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E3E8ED] bg-[#F4F7FA]/60 focus:bg-white text-sm text-[#112A45] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30 focus:border-[#25B8D9] transition"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#112A45]">
                    Unit Title <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={unitTitle}
                    onChange={(e) => setUnitTitle(e.target.value)}
                    placeholder="e.g., Number Systems"
                    className="w-full px-4 py-2.5 rounded-xl border border-[#E3E8ED] bg-[#F4F7FA]/60 focus:bg-white text-sm text-[#112A45] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30 focus:border-[#25B8D9] transition"
                    required
                  />
                </div>
              </div>

              {/* Google Drive Link */}
              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-xs font-bold text-[#112A45]">
                  Google Drive Link <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Link2 className="w-4 h-4 text-[#656D75] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="url"
                    value={driveLink}
                    onChange={(e) => handleDriveLinkChange(e.target.value)}
                    placeholder="https://drive.google.com/file/d/..."
                    className={`w-full pl-10 pr-4 py-2.5 rounded-xl border bg-[#F4F7FA]/60 focus:bg-white text-sm text-[#112A45] focus:outline-none focus:ring-2 transition ${
                      driveError
                        ? 'border-red-400 focus:ring-red-200 focus:border-red-500'
                        : 'border-[#E3E8ED] focus:ring-[#25B8D9]/30 focus:border-[#25B8D9]'
                    }`}
                    required
                  />
                </div>
                {driveError && (
                  <p className="text-xs font-semibold text-red-600 flex items-center gap-1.5 mt-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{driveError}</span>
                  </p>
                )}
              </div>

              {/* Description (Optional) */}
              <div className="md:col-span-2 space-y-1.5">
                <label className="block text-xs font-bold text-[#112A45]">
                  Description <span className="text-[#656D75] font-normal">(Optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short summary of what this tutorial covers..."
                  className="w-full px-4 py-2.5 rounded-xl border border-[#E3E8ED] bg-[#F4F7FA]/60 focus:bg-white text-sm text-[#112A45] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30 focus:border-[#25B8D9] transition resize-none"
                />
              </div>

              <div className="md:col-span-2 flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={saving || Boolean(driveError)}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#112A45] hover:bg-[#1a3c61] disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-md shadow-[#112A45]/20 transition cursor-pointer active:scale-95"
                >
                  {editingId ? <Pencil className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  <span>
                    {saving
                      ? editingId
                        ? 'Updating Tute...'
                        : 'Assigning Tute...'
                      : editingId
                        ? 'Save Changes'
                        : 'Assign Tute'}
                  </span>
                </button>
              </div>
            </form>
          </section>

          {/* Assigned Tutes List & Filters */}
          <section className="bg-white border border-[#E3E8ED] rounded-3xl p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <h2 className="text-base sm:text-lg font-extrabold text-[#112A45]">
                  Assigned Tutes
                </h2>
                <p className="text-xs text-[#656D75]">
                  Filter by grade or unit to manage existing tutorials.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Search */}
                <div className="relative flex-1 sm:flex-initial min-w-[200px]">
                  <Search className="w-4 h-4 text-[#656D75] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search tutes..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E3E8ED] bg-[#F4F7FA] text-xs font-medium text-[#112A45] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30 focus:border-[#25B8D9]"
                  />
                </div>

                {/* Grade Filter */}
                <div className="flex items-center gap-1.5">
                  <Filter className="w-3.5 h-3.5 text-[#656D75]" />
                  <select
                    value={filterGrade}
                    onChange={(e) => {
                      setFilterGrade(e.target.value)
                      setFilterUnit('all')
                    }}
                    className="px-3 py-2 rounded-xl border border-[#E3E8ED] bg-[#F4F7FA] text-xs font-bold text-[#112A45] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30 cursor-pointer"
                  >
                    <option value="all">All Grades</option>
                    {grades.map((g) => (
                      <option key={g.id} value={String(g.id)}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Unit Filter */}
                <select
                  value={filterUnit}
                  onChange={(e) => setFilterUnit(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-[#E3E8ED] bg-[#F4F7FA] text-xs font-bold text-[#112A45] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30 cursor-pointer"
                >
                  <option value="all">All Units</option>
                  {uniqueUnits.map(([num, uTitle]) => (
                    <option key={num} value={num}>
                      {num} — {uTitle}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loadingTutes ? (
              <div className="py-16 flex flex-col items-center justify-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/graduation.svg" alt="Loading" className="w-16 h-16 object-contain animate-pulse" />
                <p className="text-xs font-bold text-[#112A45] animate-pulse">Loading assigned tutes...</p>
              </div>
            ) : filteredTutes.length === 0 ? (
              <div className="py-14 text-center border border-dashed border-[#E3E8ED] rounded-2xl bg-[#F4F7FA]/50 space-y-2">
                <BookOpen className="w-10 h-10 text-[#656D75] mx-auto" />
                <p className="text-sm font-bold text-[#112A45]">No matching tutes found</p>
                <p className="text-xs text-[#656D75]">
                  {tutes.length === 0
                    ? 'Use the form above to assign your first study tute.'
                    : 'Try clearing or adjusting your grade/unit filters.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-[#E3E8ED]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7FA] border-b border-[#E3E8ED] text-[11px] font-extrabold uppercase tracking-wider text-[#656D75]">
                      <th className="py-3.5 px-4">Grade</th>
                      <th className="py-3.5 px-4">Unit</th>
                      <th className="py-3.5 px-4">Tute Title</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E8ED] text-sm">
                    {filteredTutes.map((tute) => (
                      <tr key={tute.id} className="hover:bg-[#F4F7FA]/60 transition">
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-[#112A45]/5 text-[#112A45] border border-[#E3E8ED]">
                            {tute.grade_name || `Grade ${tute.grade_id}`}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex flex-col">
                            <span className="inline-flex w-fit items-center px-2 py-0.5 rounded-md text-[11px] font-extrabold bg-[#25B8D9]/15 text-[#112A45] border border-[#25B8D9]/30">
                              {tute.unit_number}
                            </span>
                            <span className="text-xs text-[#656D75] mt-0.5">{tute.unit_title}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 max-w-md">
                          <p className="font-bold text-[#112A45] leading-snug">{tute.title}</p>
                          {tute.description && (
                            <p className="text-xs text-[#656D75] line-clamp-2 mt-0.5">{tute.description}</p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap text-right">
                          <div className="inline-flex items-center justify-end gap-2">
                            <a
                              href={tute.drive_link}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#25B8D9]/30 bg-[#25B8D9]/10 hover:bg-[#25B8D9]/20 text-[#112A45] text-xs font-bold transition"
                              title="Open Google Drive Link"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Open Link</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => handleEditClick(tute)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-[#E3E8ED] bg-white hover:bg-[#F4F7FA] text-[#112A45] text-xs font-bold transition cursor-pointer"
                              title="Edit Tute"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(tute)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold transition cursor-pointer"
                              title="Delete Tute"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </main>
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-[#112A45]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#E3E8ED] rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-[#112A45] text-base">Delete Assigned Tute?</h3>
                <p className="text-xs text-[#656D75]">This action cannot be undone.</p>
              </div>
            </div>
            <p className="text-sm text-[#112A45] bg-[#F4F7FA] p-3 rounded-xl border border-[#E3E8ED]">
              Are you sure you want to remove <span className="font-bold">&ldquo;{deleteTarget.title}&rdquo;</span>?
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-4 py-2 rounded-xl border border-[#E3E8ED] bg-white hover:bg-[#F4F7FA] text-xs font-bold text-[#112A45] transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-50 text-xs font-bold text-white transition cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete Tute'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
