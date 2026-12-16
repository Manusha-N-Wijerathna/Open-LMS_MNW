'use client'
import { useEffect, useState, useRef, useCallback } from 'react'
import dynamic from 'next/dynamic'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'
import api from '@/lib/api'
import { formatDriveThumbnail, getLessonThumbnail, extractDriveFileId } from '@/lib/drive'
import { AdminSidebar, AdminTab } from '@/components/admin/AdminSidebar'

const StudioLoader = () => (
    <div className="py-20 flex flex-col items-center justify-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/graduation.svg" alt="Loading" className="w-16 h-16 object-contain animate-pulse" />
        <p className="text-xs font-bold text-[#112A45] animate-pulse">Loading studio...</p>
    </div>
)

const BannerGeneratorStudio = dynamic(
    () => import('@/components/admin/BannerGeneratorStudio').then(m => m.BannerGeneratorStudio),
    { loading: StudioLoader, ssr: false }
)
const ExamManagerStudio = dynamic(
    () => import('@/components/admin/ExamManagerStudio').then(m => m.ExamManagerStudio),
    { loading: StudioLoader, ssr: false }
)
const BulkLessonUploadModal = dynamic(
    () => import('@/components/admin/BulkLessonUploadModal').then(m => m.BulkLessonUploadModal),
    { ssr: false }
)
const PastPapersStudio = dynamic(
    () => import('@/components/admin/PastPapersStudio').then(m => m.PastPapersStudio),
    { loading: StudioLoader, ssr: false }
)
const ExamResultsStudio = dynamic(
    () => import('@/components/admin/ExamResultsStudio').then(m => m.ExamResultsStudio),
    { loading: StudioLoader, ssr: false }
)

function getApiErrorMessage(err: unknown, fallback: string): string {
    const apiErr = err as { response?: { data?: { detail?: string; error?: string } } }
    return apiErr?.response?.data?.detail || apiErr?.response?.data?.error || fallback
}

interface Profile {
    id: string
    full_name: string | null
    role: string
    is_verified: boolean
    grade_id?: number | null
    grade_ids?: number[] | null
    created_at: string
}
interface Grade {
    id: number
    name: string
    display_order: number
}
interface Unit {
    id: number
    name: string
    grade_id: number
    display_order: number
}
interface Lesson {
    id: number
    title: string
    description: string | null
    thumbnail_url: string | null
    drive_url: string
    unit_id: number
    display_order: number
    created_at: string
}

interface Toast {
    id: string
    message: string
    type: 'success' | 'error' | 'info'
}

export default function AdminDashboard() {
    const router = useRouter()

    // Auth & App state
    const [verifying, setVerifying] = useState(true)
    const [adminUser, setAdminUser] = useState<Profile | null>(null)
    const [activeTab, setActiveTab] = useState<AdminTab>('users')
    const [broadcastLesson, setBroadcastLesson] = useState<{ title: string; url?: string } | null>(null)
    const [sidebarOpen, setSidebarOpen] = useState(true)

    // Data lists
    const [users, setUsers] = useState<Profile[]>([])
    const [grades, setGrades] = useState<Grade[]>([])
    const [units, setUnits] = useState<Unit[]>([])
    const [lessons, setLessons] = useState<Lesson[]>([])
    const [brokenThumbnails, setBrokenThumbnails] = useState<Record<number, boolean>>({})

    // Selections
    const [selectedGrade, setSelectedGrade] = useState<number | null>(null)
    const [selectedUnit, setSelectedUnit] = useState<number | null>(null)

    // Filtering & Searching
    const [userSearchQuery, setUserSearchQuery] = useState('')
    const [userFilter, setUserFilter] = useState<'all' | 'pending' | 'verified'>('all')
    const [gradeFilter, setGradeFilter] = useState<'all' | 'unassigned' | number>('all')
    const [updatingGradeForUser, setUpdatingGradeForUser] = useState<string | null>(null)
    const [showAssignGradesModal, setShowAssignGradesModal] = useState(false)
    const [selectedStudentForGrades, setSelectedStudentForGrades] = useState<Profile | null>(null)
    const [selectedGradeIdsForModal, setSelectedGradeIdsForModal] = useState<number[]>([])
    const [savingStudentGrades, setSavingStudentGrades] = useState(false)

    // Toast Notifications
    const [toasts, setToasts] = useState<Toast[]>([])

    // Grade & Unit Modal State
    const [showAddGrade, setShowAddGrade] = useState(false)
    const [editingGrade, setEditingGrade] = useState<Grade | null>(null)
    const [newGradeName, setNewGradeName] = useState('')
    const [newGradeOrder, setNewGradeOrder] = useState(0)

    const [showAddUnit, setShowAddUnit] = useState(false)
    const [editingUnit, setEditingUnit] = useState<Unit | null>(null)
    const [newUnitName, setNewUnitName] = useState('')
    const [newUnitOrder, setNewUnitOrder] = useState(0)

    // Content search
    const [lessonSearchQuery, setLessonSearchQuery] = useState('')

    // Lesson Modal State
    const [showLessonModal, setShowLessonModal] = useState(false)
    const [showBulkLessonModal, setShowBulkLessonModal] = useState(false)
    const [lessonModalMode, setLessonModalMode] = useState<'create' | 'edit'>('create')
    const [editingLessonId, setEditingLessonId] = useState<number | null>(null)
    const [lessonForm, setLessonForm] = useState({
        title: '',
        description: '',
        thumbnail_url: '',
        drive_url: '',
        display_order: 0
    })
    const [savingLesson, setSavingLesson] = useState(false)
    const [previewBroken, setPreviewBroken] = useState(false)

    // Custom Confirmation Dialog State
    const [confirmDialog, setConfirmDialog] = useState<{
        show: boolean
        title: string
        message: string
        confirmText?: string
        onConfirm: () => void
    }>({ show: false, title: '', message: '', onConfirm: () => {} })

    const toastIdRef = useRef(0)

    const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
        toastIdRef.current += 1
        const id = `toast-${toastIdRef.current}`
        setToasts(prev => [...prev, { id, message, type }])
        setTimeout(() => {
            setToasts(prev => prev.filter(t => t.id !== id))
        }, 4000)
    }, [])

    const handleTabChange = (tab: AdminTab) => {
        setActiveTab(tab)
        if (typeof window !== 'undefined') {
            const url = new URL(window.location.href)
            url.searchParams.set('tab', tab)
            window.history.replaceState({}, '', url.toString())
            if (window.innerWidth < 768) {
                setSidebarOpen(false)
            }
        }
    }

    // Fetch lists
    const fetchUsers = useCallback(async () => {
        try {
            const res = await api.get('/admin/users')
            setUsers(res.data)
        } catch (err) {
            console.error("Error fetching users:", err)
            showToast("Failed to fetch users", "error")
        }
    }, [showToast])

    const fetchGrades = useCallback(async () => {
        try {
            const res = await api.get('/content/grades')
            setGrades(res.data)
            if (res.data.length > 0) {
                setSelectedGrade(prev => (prev === null ? res.data[0].id : prev))
            }
        } catch (err) {
            console.error("Error fetching grades:", err)
            showToast("Failed to fetch grades", "error")
        }
    }, [showToast])

    const fetchUnits = useCallback(async (gradeId: number) => {
        try {
            const res = await api.get(`/content/grades/${gradeId}/units`)
            setUnits(res.data)
            if (res.data.length > 0) {
                setSelectedUnit(res.data[0].id)
            } else {
                setSelectedUnit(null)
            }
        } catch (err) {
            console.error("Error fetching units:", err)
            setUnits([])
            setSelectedUnit(null)
            showToast("Failed to fetch units", "error")
        }
    }, [showToast])

    const fetchLessons = useCallback(async (unitId: number) => {
        try {
            const res = await api.get(`/content/units/${unitId}/lessons`)
            setLessons(res.data)
        } catch (err) {
            console.error("Error fetching lessons:", err)
            setLessons([])
            showToast("Failed to fetch lessons", "error")
        }
    }, [showToast])

    // Check for direct tab query parameter on mount
    useEffect(() => {
        if (typeof window === 'undefined') return
        const params = new URLSearchParams(window.location.search)
        const tabParam = params.get('tab')
        let nextTab: AdminTab | null = null
        if (tabParam === 'broadcast' || tabParam === 'announcements') {
            nextTab = 'broadcast'
        } else if (tabParam === 'exams' || tabParam === 'timers') {
            nextTab = 'exams'
        } else if (tabParam === 'past-papers' || tabParam === 'papers') {
            nextTab = 'past-papers'
        } else if (tabParam === 'exam-results' || tabParam === 'results') {
            nextTab = 'exam-results'
        } else if (tabParam === 'content') {
            nextTab = 'content'
        } else if (tabParam === 'users') {
            nextTab = 'users'
        }
        if (nextTab) {
            const timer = window.setTimeout(() => setActiveTab(nextTab), 0)
            return () => window.clearTimeout(timer)
        }
    }, [])

    // Auth verification on mount
    useEffect(() => {
        let active = true
        const checkAuth = async () => {
            try {
                const { data: { session } } = await supabase.auth.getSession()
                if (!session) {
                    router.push('/admin/login')
                    return
                }
                const res = await api.get('/admin/users/me')
                if (res.data.role !== 'admin') {
                    await supabase.auth.signOut()
                    router.push('/admin/login')
                    return
                }
                if (active) {
                    setAdminUser(res.data)
                    setVerifying(false)
                    void fetchUsers()
                    void fetchGrades()
                }
            } catch (err) {
                console.error("Auth check failed:", err)
                if (active) {
                    await supabase.auth.signOut()
                    router.push('/admin/login')
                }
            } finally {
                if (active) {
                    setVerifying(false)
                }
            }
        }
        void checkAuth()
        return () => { active = false }
    }, [fetchGrades, fetchUsers, router])

    // Grade change trigger
    useEffect(() => {
        const timer = window.setTimeout(() => {
            if (selectedGrade !== null) {
                void fetchUnits(selectedGrade)
            } else {
                setUnits([])
                setSelectedUnit(null)
            }
        }, 0)
        return () => window.clearTimeout(timer)
    }, [selectedGrade, fetchUnits])

    // Unit change trigger
    useEffect(() => {
        const timer = window.setTimeout(() => {
            if (selectedUnit !== null) {
                void fetchLessons(selectedUnit)
            } else {
                setLessons([])
            }
        }, 0)
        return () => window.clearTimeout(timer)
    }, [selectedUnit, fetchLessons])

    // User Operations
    const handleVerifyUser = async (id: string, name: string) => {
        try {
            await api.patch(`/admin/users/${id}/verify`)
            showToast(`${name || 'User'} has been verified!`, "success")
            setUsers(prev => prev.map(u => u.id === id ? { ...u, is_verified: true } : u))
            fetchUsers()
        } catch (err: unknown) {
            const axiosErr = err as { response?: { data?: { detail?: string; error?: string } } }
            const msg = axiosErr?.response?.data?.detail || axiosErr?.response?.data?.error || "Failed to verify user"
            showToast(msg, "error")
        }
    }

    const handleRejectUser = async (id: string, name: string) => {
        setConfirmDialog({
            show: true,
            title: "Revoke Video & Lesson Access",
            message: `Are you sure you want to revoke video viewing permissions for ${name || 'this student'}? They will no longer be able to watch lesson videos until re-approved.`,
            confirmText: "Revoke Access",
            onConfirm: async () => {
                try {
                    await api.patch(`/admin/users/${id}/reject`)
                    showToast(`Video viewing access revoked for ${name || 'User'}`, "info")
                    setUsers(prev => prev.map(u => u.id === id ? { ...u, is_verified: false } : u))
                    fetchUsers()
                } catch (err: unknown) {
                    const axiosErr = err as { response?: { data?: { detail?: string; error?: string } } }
                    const msg = axiosErr?.response?.data?.detail || axiosErr?.response?.data?.error || "Failed to revoke verification"
                    showToast(msg, "error")
                }
                setConfirmDialog(prev => ({ ...prev, show: false }))
            }
        })
    }

    const handleDeleteUser = async (id: string, name: string) => {
        setConfirmDialog({
            show: true,
            title: "Delete Student Account",
            message: `Are you sure you want to permanently delete the account for ${name || 'this student'}? This will remove their credentials and profile completely. This action cannot be undone.`,
            confirmText: "Delete Account",
            onConfirm: async () => {
                try {
                    await api.delete(`/admin/users/${id}`)
                    showToast(`Student account for "${name || 'User'}" has been permanently deleted`, "success")
                    setUsers(prev => prev.filter(u => u.id !== id))
                    fetchUsers()
                } catch (err: unknown) {
                    const axiosErr = err as { response?: { data?: { detail?: string; error?: string } } }
                    const msg = axiosErr?.response?.data?.detail || axiosErr?.response?.data?.error || "Failed to delete student account"
                    showToast(msg, "error")
                }
                setConfirmDialog(prev => ({ ...prev, show: false }))
            }
        })
    }

        const openAssignGradesModal = (student: Profile) => {
        setSelectedStudentForGrades(student)
        const currentIds = Array.isArray(student.grade_ids) && student.grade_ids.length > 0
            ? [...student.grade_ids]
            : student.grade_id ? [student.grade_id] : []
        setSelectedGradeIdsForModal(currentIds)
        setShowAssignGradesModal(true)
    }

    const handleSaveStudentGrades = async () => {
        if (!selectedStudentForGrades) return
        setSavingStudentGrades(true)
        try {
            await api.patch(`/admin/users/${selectedStudentForGrades.id}/grade`, {
                grade_ids: selectedGradeIdsForModal
            })
            const updatedIds = selectedGradeIdsForModal
            setUsers(prev => prev.map(u => u.id === selectedStudentForGrades.id
                ? { ...u, grade_ids: updatedIds, grade_id: updatedIds[0] || null }
                : u
            ))
            const gradeNames = grades
                .filter(g => updatedIds.includes(g.id))
                .map(g => g.name)
                .join(', ')

            showToast(
                updatedIds.length > 0
                    ? `Assigned (${gradeNames}) to ${selectedStudentForGrades.full_name || 'Student'}`
                    : `Cleared grade assignments for ${selectedStudentForGrades.full_name || 'Student'}`,
                'success'
            )
            setShowAssignGradesModal(false)
            setSelectedStudentForGrades(null)
        } catch (err: unknown) {
            const axiosErr = err as { response?: { data?: { detail?: string; error?: string } } }
            const msg = axiosErr?.response?.data?.detail || axiosErr?.response?.data?.error || 'Failed to update student grades'
            showToast(msg, 'error')
        } finally {
            setSavingStudentGrades(false)
        }
    }

    const handleAssignGrade = async (userId: string, studentName: string, gradeId: number | null) => {
        setUpdatingGradeForUser(userId)
        try {
            await api.patch(`/admin/users/${userId}/grade`, { grade_id: gradeId })
            const assignedGradeObj = grades.find(g => g.id === gradeId)
            const gradeLabel = assignedGradeObj ? assignedGradeObj.name : 'Unassigned'
            showToast(
                gradeId
                    ? `Assigned ${gradeLabel} to ${studentName || 'Student'}`
                    : `Removed grade assignment for ${studentName || 'Student'}`,
                'success'
            )
            setUsers(prev => prev.map(u => u.id === userId ? { ...u, grade_id: gradeId } : u))
        } catch (err: unknown) {
            const axiosErr = err as { response?: { data?: { detail?: string; error?: string } } }
            const msg = axiosErr?.response?.data?.detail || axiosErr?.response?.data?.error || 'Failed to update student grade'
            showToast(msg, 'error')
        } finally {
            setUpdatingGradeForUser(null)
        }
    }

    // Grade Operations
    const openCreateGradeModal = () => {
        setEditingGrade(null)
        setNewGradeName('')
        setNewGradeOrder(grades.length + 1)
        setShowAddGrade(true)
    }

    const openEditGradeModal = (grade: Grade) => {
        setEditingGrade(grade)
        setNewGradeName(grade.name)
        setNewGradeOrder(grade.display_order)
        setShowAddGrade(true)
    }

    const handleSaveGrade = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!newGradeName.trim()) return
        try {
            if (editingGrade) {
                const res = await api.put(`/admin/grades/${editingGrade.id}`, {
                    name: newGradeName,
                    display_order: newGradeOrder
                })
                showToast(`Grade "${res.data.name}" updated!`, "success")
            } else {
                const res = await api.post('/admin/grades', {
                    name: newGradeName,
                    display_order: newGradeOrder
                })
                showToast(`Grade "${res.data.name}" created!`, "success")
                setSelectedGrade(res.data.id)
            }
            setNewGradeName('')
            setNewGradeOrder(0)
            setShowAddGrade(false)
            setEditingGrade(null)
            await fetchGrades()
        } catch (err: unknown) {
            const apiErr = err as { response?: { data?: { detail?: string; error?: string } } }
            showToast(apiErr?.response?.data?.detail || apiErr?.response?.data?.error || "Failed to save grade", "error")
        }
    }

    const handleDeleteGrade = async (gradeId: number, gradeName: string) => {
        setConfirmDialog({
            show: true,
            title: "Delete Grade",
            message: `Are you sure you want to delete Grade: "${gradeName}"? This cannot be undone.`,
            confirmText: "Delete",
            onConfirm: async () => {
                try {
                    await api.delete(`/admin/grades/${gradeId}`)
                    showToast(`Grade "${gradeName}" deleted successfully`, "success")
                    setSelectedGrade(null)
                    await fetchGrades()
                } catch (err: unknown) {
                    showToast(getApiErrorMessage(err, "Failed to delete grade. Make sure it has no units."), "error")
                }
                setConfirmDialog(prev => ({ ...prev, show: false }))
            }
        })
    }

    // Unit Operations
    const openCreateUnitModal = () => {
        setEditingUnit(null)
        setNewUnitName('')
        setNewUnitOrder(units.length + 1)
        setShowAddUnit(true)
    }

    const openEditUnitModal = (unit: Unit) => {
        setEditingUnit(unit)
        setNewUnitName(unit.name)
        setNewUnitOrder(unit.display_order)
        setShowAddUnit(true)
    }

    const handleSaveUnit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!newUnitName.trim() || selectedGrade === null) return
        try {
            if (editingUnit) {
                const res = await api.put(`/admin/units/${editingUnit.id}`, {
                    name: newUnitName,
                    display_order: newUnitOrder,
                    grade_id: selectedGrade
                })
                showToast(`Unit "${res.data.name}" updated!`, "success")
            } else {
                const res = await api.post('/admin/units', {
                    name: newUnitName,
                    grade_id: selectedGrade,
                    display_order: newUnitOrder
                })
                showToast(`Unit "${res.data.name}" created!`, "success")
                setSelectedUnit(res.data.id)
            }
            setNewUnitName('')
            setNewUnitOrder(0)
            setShowAddUnit(false)
            setEditingUnit(null)
            await fetchUnits(selectedGrade)
        } catch (err: unknown) {
            showToast(getApiErrorMessage(err, "Failed to save unit"), "error")
        }
    }

    const handleDeleteUnit = async (unitId: number, unitName: string) => {
        if (selectedGrade === null) return
        setConfirmDialog({
            show: true,
            title: "Delete Unit",
            message: `Are you sure you want to delete Unit: "${unitName}"? This cannot be undone.`,
            confirmText: "Delete",
            onConfirm: async () => {
                try {
                    await api.delete(`/admin/units/${unitId}`)
                    showToast(`Unit "${unitName}" deleted successfully`, "success")
                    setSelectedUnit(null)
                    await fetchUnits(selectedGrade)
                } catch (err: unknown) {
                    showToast(getApiErrorMessage(err, "Failed to delete unit. Make sure it has no lessons."), "error")
                }
                setConfirmDialog(prev => ({ ...prev, show: false }))
            }
        })
    }

    // Lesson Operations
    const openCreateLessonModal = () => {
        setLessonModalMode('create')
        setEditingLessonId(null)
        setPreviewBroken(false)
        setLessonForm({
            title: '',
            description: '',
            thumbnail_url: '',
            drive_url: '',
            display_order: lessons.length
        })
        setShowLessonModal(true)
    }

    const openEditLessonModal = (lesson: Lesson) => {
        setLessonModalMode('edit')
        setEditingLessonId(lesson.id)
        setPreviewBroken(false)
        setLessonForm({
            title: lesson.title,
            description: lesson.description || '',
            thumbnail_url: lesson.thumbnail_url || '',
            drive_url: lesson.drive_url,
            display_order: lesson.display_order
        })
        setShowLessonModal(true)
    }

    const handleSaveLesson = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!lessonForm.title.trim() || !lessonForm.drive_url.trim() || selectedUnit === null) {
            showToast("Title and Google Drive Link are required", "error")
            return
        }
        setSavingLesson(true)
        try {
            if (lessonModalMode === 'create') {
                await api.post('/admin/lessons', {
                    ...lessonForm,
                    unit_id: selectedUnit
                })
                showToast("Lesson created successfully", "success")
            } else if (lessonModalMode === 'edit' && editingLessonId !== null) {
                await api.put(`/admin/lessons/${editingLessonId}`, {
                    title: lessonForm.title,
                    description: lessonForm.description,
                    thumbnail_url: lessonForm.thumbnail_url,
                    drive_url: lessonForm.drive_url,
                    display_order: lessonForm.display_order
                })
                showToast("Lesson updated successfully", "success")
            }
            setShowLessonModal(false)
            await fetchLessons(selectedUnit)
        } catch (err: unknown) {
            showToast(getApiErrorMessage(err, "Failed to save lesson"), "error")
        } finally {
            setSavingLesson(false)
        }
    }

    const handleDeleteLesson = (lessonId: number, lessonTitle: string) => {
        if (selectedUnit === null) return
        setConfirmDialog({
            show: true,
            title: "Delete Lesson",
            message: `Are you sure you want to delete lesson: "${lessonTitle}"? This cannot be undone.`,
            confirmText: "Delete",
            onConfirm: async () => {
                try {
                    await api.delete(`/admin/lessons/${lessonId}`)
                    showToast(`Lesson "${lessonTitle}" deleted`, "success")
                    await fetchLessons(selectedUnit)
                } catch (err) {
                    showToast("Failed to delete lesson", "error")
                }
                setConfirmDialog(prev => ({ ...prev, show: false }))
            }
        })
    }

    const handleReorderLesson = async (lesson: Lesson, direction: 'up' | 'down') => {
        if (selectedUnit === null) return
        const sorted = [...lessons].sort((a, b) => a.display_order - b.display_order)
        const index = sorted.findIndex(l => l.id === lesson.id)
        if (index === -1) return
        const targetIndex = direction === 'up' ? index - 1 : index + 1
        if (targetIndex < 0 || targetIndex >= sorted.length) return

        const otherLesson = sorted[targetIndex]
        const currentOrder = lesson.display_order
        const otherOrder = otherLesson.display_order

        const newCurrentOrder = currentOrder === otherOrder
            ? (direction === 'up' ? otherOrder - 1 : otherOrder + 1)
            : otherOrder
        const newOtherOrder = currentOrder

        try {
            await Promise.all([
                api.put(`/admin/lessons/${lesson.id}`, { display_order: newCurrentOrder }),
                api.put(`/admin/lessons/${otherLesson.id}`, { display_order: newOtherOrder })
            ])
            await fetchLessons(selectedUnit)
            showToast("Lesson order updated", "success")
        } catch {
            showToast("Failed to update lesson order", "error")
        }
    }

    // Sign out handler
    const handleSignOut = async () => {
        await supabase.auth.signOut()
        showToast("Signed out successfully", "info")
        router.push('/admin/login')
    }

    // Filtering users lists
    const pendingUsers = users.filter(u => !u.is_verified && u.role !== 'admin')
    const verifiedUsers = users.filter(u => u.is_verified && u.role !== 'admin')

    const getFilteredUsers = () => {
        let result = users.filter(u => u.role !== 'admin')
        if (userFilter === 'pending') result = pendingUsers
        if (userFilter === 'verified') result = verifiedUsers

        if (gradeFilter === 'unassigned') {
            result = result.filter(u => {
                const ids = Array.isArray(u.grade_ids) && u.grade_ids.length > 0
                    ? u.grade_ids
                    : u.grade_id ? [u.grade_id] : []
                return ids.length === 0
            })
        } else if (typeof gradeFilter === 'number') {
            result = result.filter(u => {
                const ids = Array.isArray(u.grade_ids) && u.grade_ids.length > 0
                    ? u.grade_ids
                    : u.grade_id ? [u.grade_id] : []
                return ids.includes(gradeFilter)
            })
        }

        if (userSearchQuery.trim()) {
            const query = userSearchQuery.toLowerCase()
            result = result.filter(u =>
                (u.full_name || '').toLowerCase().includes(query) ||
                u.id.toLowerCase().includes(query)
            )
        }
        return result
    }

    // Stats calculations
    const stats = {
        totalStudents: users.filter(u => u.role !== 'admin').length,
        pendingApprovals: pendingUsers.length,
        totalGrades: grades.length,
        selectedUnitLessons: lessons.length
    }

    // Render loading state
    if (verifying) {
        return (
            <div className="min-h-screen bg-[#F4F7FA] flex flex-col items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 bg-[linear-gradient(to_right,#25B8D914_1px,transparent_1px),linear-gradient(to_bottom,#25B8D914_1px,transparent_1px)] bg-[size:40px_40px] pointer-events-none opacity-60" />
                <div className="relative z-10 flex flex-col items-center gap-4">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                        src="/graduation.svg"
                        alt="Loading"
                        className="w-24 h-24 sm:w-28 sm:h-28 object-contain animate-pulse"
                    />
                    <p className="text-[#112A45] font-bold tracking-wide animate-pulse text-sm">Verifying administrative access...</p>
                </div>
            </div>
        )
    }

    return (
        <div className="h-dvh bg-transparent text-[#112A45] flex relative overflow-hidden transition-colors duration-300">

            {/* Collapsible Sidebar */}
            <AdminSidebar
                activeTab={activeTab}
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
                onTabChange={handleTabChange}
                pendingUsersCount={pendingUsers.length}
                adminName={adminUser?.full_name || 'Admin User'}
            />

            {/* Main Area */}
            <div className="flex-1 flex flex-col min-w-0 h-dvh overflow-y-auto">
                {/* Header */}
                <header className="h-16 sm:h-20 border-b border-[#E3E8ED] flex items-center justify-between px-4 sm:px-6 md:px-10 shrink-0 bg-white/85 backdrop-blur-md sticky top-0 z-20">
                    <div className="flex items-center gap-3 sm:gap-4">
                        <button 
                            onClick={() => setSidebarOpen(!sidebarOpen)} 
                            className="p-2 rounded-xl text-[#656D75] hover:text-[#112A45] hover:bg-[#F4F7FA] transition-colors flex items-center justify-center"
                            title={sidebarOpen ? "Hide sidebar" : "Show sidebar"}
                            aria-label="Toggle sidebar"
                        >
                            <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>
                        <h1 className="text-base sm:text-xl font-bold tracking-tight text-[#112A45] capitalize truncate">
                            {activeTab === 'users' ? 'Users Management' : activeTab === 'content' ? 'Content Library' : activeTab === 'past-papers' ? 'Past Papers Archive' : activeTab === 'exams' ? 'Exam Timers Studio' : activeTab === 'exam-results' ? 'Exam Results Management' : 'Video Announcement Studio'}
                        </h1>
                    </div>

                    <div className="flex items-center gap-3 sm:gap-4">
                        {/* Quick Server Status */}
                        <div className="hidden sm:flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1 text-[11px] text-emerald-700 font-medium font-mono">
                            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping" />
                            <span>System API Active</span>
                        </div>
                    </div>
                </header>

                <main className="flex-1 p-4 sm:p-6 md:p-10 space-y-6 sm:space-y-8 max-w-7xl mx-auto w-full">
                    {/* Top Stats Bar */}
                    {activeTab !== 'broadcast' && activeTab !== 'exams' && activeTab !== 'past-papers' && activeTab !== 'exam-results' && (
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
                        {/* Card 1: Total Students */}
                        <div className="bg-white border border-[#E3E8ED] rounded-2xl p-5 flex items-center gap-4 relative group hover:border-[#25B8D9]/50 transition-all duration-300 shadow-sm">
                            <div className="w-12 h-12 rounded-xl bg-[#25B8D9]/15 flex items-center justify-center text-[#112A45]">
                                <svg className="w-6 h-6 text-[#25B8D9]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M17.982 18.725A7.488 7.488 0 0012 15.75a7.488 7.488 0 00-5.982 2.975m11.963 0a9 9 0 10-11.963 0m11.963 0A8.966 8.966 0 0112 21a8.966 8.966 0 01-5.982-2.275M15 9.75a3 3 0 11-6 0 3 3 0 016 0z" />
                                </svg>
                            </div>
                            <div>
                                <p className="text-xs font-semibold text-[#656D75] uppercase tracking-wider">Total Students</p>
                                <h3 className="text-2xl font-black mt-0.5 text-[#112A45] tracking-tight">{stats.totalStudents}</h3>
                            </div>
                        </div>

                        {/* Card 2: Pending Approvals */}
                        <div className="bg-white border border-[#E3E8ED] rounded-2xl p-5 flex items-center gap-4 relative group hover:border-amber-300 transition-all duration-300 shadow-sm">
                            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                                stats.pendingApprovals > 0 ? 'bg-amber-50 text-amber-600 animate-pulse' : 'bg-[#F4F7FA] text-[#656D75]'
                            }`}>
                                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                                </svg>
                            </div>
                            <div>
                                <p className="text-xs font-semibold text-[#656D75] uppercase tracking-wider">Pending Approvals</p>
                                <h3 className={`text-2xl font-black mt-0.5 tracking-tight ${
                                    stats.pendingApprovals > 0 ? 'text-amber-600' : 'text-[#112A45]'
                                }`}>{stats.pendingApprovals}</h3>
                            </div>
                        </div>

                        {/* Card 3: Course Grades */}
                        <div className="bg-white border border-[#E3E8ED] rounded-2xl p-5 flex items-center gap-4 relative group hover:border-[#25B8D9]/50 transition-all duration-300 shadow-sm">
                            <div className="w-12 h-12 rounded-xl bg-[#112A45]/10 flex items-center justify-center text-[#112A45]">
                                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.436 60.436 0 00-.491 6.347A48.62 48.62 0 0112 20.9c4.956-1.54 9.435-4.003 13.01-7.106m-22.96 0A48.474 48.474 0 015.753 8.284m12.446.084A48.474 48.474 0 0118.242 18m2.46-12.03a60.47 60.47 0 00-4.918-3.472m-1.077-1.168A48.554 48.554 0 0012 3c-2.202 0-4.312.273-6.328.791m10.262 1.636A48.67 48.67 0 0012 6c-1.343 0-2.65-.107-3.928-.314m8.54 1.135a59.842 59.842 0 01-3.642 12.286" />
                                </svg>
                            </div>
                            <div>
                                <p className="text-xs font-semibold text-[#656D75] uppercase tracking-wider">Total Grades</p>
                                <h3 className="text-2xl font-black mt-0.5 text-[#112A45] tracking-tight">{stats.totalGrades}</h3>
                            </div>
                        </div>

                        {/* Card 4: Unit Lessons */}
                        <div className="bg-white border border-[#E3E8ED] rounded-2xl p-5 flex items-center gap-4 relative group hover:border-emerald-300 transition-all duration-300 shadow-sm">
                            <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
                                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.375 19.5h17.25m-17.25 0a1.125 1.125 0 01-1.125-1.125M3.375 19.5h7.5c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125h-7.5c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125zm0-4.5h7.5c.621 0 1.125-.504 1.125-1.125V12.375c0-.621-.504-1.125-1.125-1.125h-7.5c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125zm0-4.5h7.5C12 9.375 12.5 8.87 12.5 8.25v-1.5c0-.621-.504-1.125-1.125-1.125h-7.5C3.25 5.625 2.75 6.13 2.75 6.75v1.5C2.75 8.87 3.25 9.375 3.375 9.375zm10.5 10.125h7.5c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125h-7.5c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125zm0-4.5h7.5c.621 0 1.125-.504 1.125-1.125V12.375c0-.621-.504-1.125-1.125-1.125h-7.5c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125zm0-4.5h7.5C22.75 9.375 23.25 8.87 23.25 8.25v-1.5c0-.621-.504-1.125-1.125-1.125h-7.5c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
                                </svg>
                            </div>
                            <div>
                                <p className="text-xs font-semibold text-[#656D75] uppercase tracking-wider">Active Unit Lessons</p>
                                <h3 className="text-2xl font-black mt-0.5 text-[#112A45] tracking-tight">{selectedUnit ? stats.selectedUnitLessons : '—'}</h3>
                            </div>
                        </div>
                    </div>
                    )}

                    {/* ──────────────── USERS TAB ──────────────── */}
                    {activeTab === 'users' && (
                        <div className="space-y-6">
                            {/* Search and Filters */}
                            <div className="flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between bg-white border border-[#E3E8ED] p-4 rounded-2xl shadow-sm">
                                <div className="relative flex-1">
                                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-[#656D75]">
                                        <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                        </svg>
                                    </div>
                                    <input
                                        type="text"
                                        placeholder="Search students by name or ID..."
                                        value={userSearchQuery}
                                        onChange={e => setUserSearchQuery(e.target.value)}
                                        className="w-full bg-[#F4F7FA] border border-[#E3E8ED] rounded-xl pl-11 pr-4 py-2.5 text-sm placeholder-[#656D75] text-[#112A45] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30 focus:border-[#25B8D9] transition-all"
                                    />
                                </div>

                                <div className="flex gap-1.5 bg-[#F4F7FA] p-1 rounded-xl border border-[#E3E8ED]">
                                    {(['all', 'pending', 'verified'] as const).map((mode) => (
                                        <button
                                            key={mode}
                                            onClick={() => setUserFilter(mode)}
                                            className={`px-4 py-2 rounded-lg text-xs font-semibold capitalize transition-all ${
                                                userFilter === mode
                                                    ? 'bg-[#112A45] text-white shadow-md'
                                                    : 'text-[#656D75] hover:text-[#112A45]'
                                            }`}
                                        >
                                            {mode} ({
                                                mode === 'all' ? users.filter(u => u.role !== 'admin').length :
                                                mode === 'pending' ? pendingUsers.length : verifiedUsers.length
                                            })
                                        </button>
                                    ))}
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-xs font-semibold text-[#656D75] hidden sm:inline">Grade:</span>
                                    <select
                                        value={gradeFilter === 'all' ? 'all' : gradeFilter === 'unassigned' ? 'unassigned' : String(gradeFilter)}
                                        onChange={(e) => {
                                            const val = e.target.value
                                            if (val === 'all') setGradeFilter('all')
                                            else if (val === 'unassigned') setGradeFilter('unassigned')
                                            else setGradeFilter(parseInt(val, 10))
                                        }}
                                        className="bg-[#F4F7FA] border border-[#E3E8ED] rounded-xl px-3 py-2 text-xs font-semibold text-[#112A45] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30 cursor-pointer"
                                    >
                                        <option value="all">All Grades</option>
                                        <option value="unassigned">Unassigned Only</option>
                                        {grades.map(g => (
                                            <option key={g.id} value={g.id}>{g.name}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Pending Verifications Section */}
                            {(userFilter === 'all' || userFilter === 'pending') && pendingUsers.length > 0 && (
                                <section className="space-y-4">
                                    <div className="flex items-center gap-2">
                                        <div className="w-2.5 h-2.5 bg-amber-500 rounded-full animate-ping" />
                                        <h2 className="font-bold tracking-wide text-[#112A45] uppercase text-xs">Awaiting Approvals ({pendingUsers.length})</h2>
                                    </div>
                                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {pendingUsers.map(u => (
                                            <div key={u.id} className="bg-white border border-amber-200 hover:border-amber-400 rounded-2xl p-5 relative transition-all group shadow-sm">
                                                <div className="absolute top-4 right-4 text-[10px] font-mono text-[#656D75]">{new Date(u.created_at).toLocaleDateString()}</div>
                                                <div className="flex items-start gap-3.5">
                                                    <div className="w-11 h-11 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600 font-extrabold text-sm border border-amber-200">
                                                        {u.full_name?.charAt(0).toUpperCase() || '?'}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <h4 className="font-bold text-[#112A45] truncate text-sm">{u.full_name || 'Anonymous User'}</h4>
                                                        <p className="text-[10px] text-[#656D75] font-mono truncate mt-0.5">{u.id}</p>
                                                    </div>
                                                </div>
                                                <div className="flex gap-2.5 mt-5 border-t border-[#E3E8ED] pt-4">
                                                    <button
                                                        onClick={() => handleVerifyUser(u.id, u.full_name || '')}
                                                        className="flex-1 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 hover:border-transparent py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5"
                                                    >
                                                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                                                        </svg>
                                                        Approve
                                                    </button>
                                                    <button
                                                        onClick={() => handleRejectUser(u.id, u.full_name || '')}
                                                        className="bg-red-50 hover:bg-red-600 text-red-600 hover:text-white border border-red-200 hover:border-transparent px-3 py-2 rounded-xl text-xs font-bold transition-all"
                                                    >
                                                        Reject
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </section>
                            )}

                            {/* Main User List Card */}
                            <div className="bg-white border border-[#E3E8ED] rounded-2xl overflow-hidden shadow-sm">
                                <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-[#E3E8ED] flex items-center justify-between">
                                    <h3 className="font-bold text-[#112A45] text-xs sm:text-sm uppercase tracking-wider">Student Registry</h3>
                                    <span className="text-[11px] sm:text-xs text-[#656D75] font-mono">Count: {getFilteredUsers().length}</span>
                                </div>

                                {getFilteredUsers().length === 0 ? (
                                    <div className="py-16 sm:py-20 text-center px-4">
                                        <div className="text-4xl mb-4 opacity-50">👥</div>
                                        <p className="text-[#656D75] text-sm font-semibold">No registry matching filters found.</p>
                                        <p className="text-[#656D75] text-xs mt-1">Try refining search parameters or filters.</p>
                                    </div>
                                ) : (
                                    <>
                                        {/* Mobile Card List (< md) */}
                                        <div className="block md:hidden divide-y divide-[#E3E8ED] p-3 space-y-3">
                                            {getFilteredUsers().map(u => (
                                                <div key={u.id} className="bg-[#F4F7FA] border border-[#E3E8ED] rounded-xl p-3.5 space-y-3 shadow-xs">
                                                    <div className="flex items-center justify-between gap-3">
                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs border shrink-0 ${
                                                                u.is_verified
                                                                    ? 'bg-[#25B8D9]/15 text-[#112A45] border-[#25B8D9]/30'
                                                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                                            }`}>
                                                                {u.full_name?.charAt(0).toUpperCase() || '?'}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <p className="font-bold text-[#112A45] text-xs sm:text-sm truncate">{u.full_name || 'Anonymous Student'}</p>
                                                                <p className="text-[10px] text-[#656D75] font-mono truncate">{u.id}</p>
                                                            </div>
                                                        </div>
                                                        <div>
                                                            {u.is_verified ? (
                                                                <span className="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-full text-[10px] font-semibold">
                                                                    <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                                                                    Verified
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex items-center gap-1 bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded-full text-[10px] font-semibold">
                                                                    <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse" />
                                                                    Pending
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    
                                                    <div className="flex items-center justify-between text-xs py-2 border-t border-[#E3E8ED]">
                                                        <span className="text-[#656D75] font-medium text-[11px]">Assigned Grades:</span>
                                                        {(() => {
                                                            const studentGradeIds = Array.isArray(u.grade_ids) && u.grade_ids.length > 0
                                                                ? u.grade_ids
                                                                : u.grade_id ? [u.grade_id] : []
                                                            const assignedObjs = grades.filter(g => studentGradeIds.includes(g.id))
                                                            return (
                                                                <div className="flex items-center gap-1.5">
                                                                    <div className="flex flex-wrap items-center gap-1 justify-end max-w-[160px]">
                                                                        {assignedObjs.length > 0 ? (
                                                                            assignedObjs.map(g => (
                                                                                <span key={g.id} className="bg-[#25B8D9]/15 text-[#112A45] border border-[#25B8D9]/30 px-1.5 py-0.5 rounded text-[10px] font-bold">
                                                                                    {g.name}
                                                                                </span>
                                                                            ))
                                                                        ) : (
                                                                            <span className="text-[#656D75] italic text-[11px]">None</span>
                                                                        )}
                                                                    </div>
                                                                    <button
                                                                        onClick={() => openAssignGradesModal(u)}
                                                                        className="text-[10px] font-bold text-[#112A45] hover:text-[#25B8D9] px-2 py-1 rounded-lg bg-[#25B8D9]/10 border border-[#25B8D9]/25 cursor-pointer"
                                                                    >
                                                                        Manage
                                                                    </button>
                                                                </div>
                                                            )
                                                        })()}
                                                    </div>

                                                    <div className="flex items-center justify-between text-[11px] text-[#656D75] pt-2 border-t border-[#E3E8ED]">
                                                        <span>Joined: {new Date(u.created_at).toLocaleDateString()}</span>
                                                        <div className="flex items-center gap-2">
                                                            {u.is_verified ? (
                                                                <button
                                                                    onClick={() => handleRejectUser(u.id, u.full_name || '')}
                                                                    className="text-xs font-bold text-amber-700 hover:text-amber-800 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 transition-all cursor-pointer"
                                                                    title="Revoke video viewing permission"
                                                                >
                                                                    Revoke Access
                                                                </button>
                                                            ) : (
                                                                <button
                                                                    onClick={() => handleVerifyUser(u.id, u.full_name || '')}
                                                                    className="text-xs font-bold bg-emerald-600 text-white px-2.5 py-1.5 rounded-lg shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
                                                                    title="Approve access to lessons & videos"
                                                                >
                                                                    Approve Access
                                                                </button>
                                                            )}
                                                            <button
                                                                onClick={() => handleDeleteUser(u.id, u.full_name || '')}
                                                                className="text-xs font-bold text-red-600 hover:bg-red-50 p-1.5 rounded-lg border border-red-200 transition-all cursor-pointer flex items-center gap-1"
                                                                title="Permanently delete student account"
                                                            >
                                                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                                                                </svg>
                                                                <span>Delete</span>
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>

                                        {/* Desktop Table (>= md) */}
                                        <div className="hidden md:block overflow-x-auto">
                                            <table className="w-full text-left border-collapse">
                                                <thead>
                                                    <tr className="border-b border-[#E3E8ED] bg-[#F4F7FA]">
                                                        <th className="px-6 py-4 text-xs font-extrabold text-[#656D75] uppercase tracking-widest">Student Information</th>
                                                        <th className="px-6 py-4 text-xs font-extrabold text-[#656D75] uppercase tracking-widest">Status</th>
                                                        <th className="px-6 py-4 text-xs font-extrabold text-[#656D75] uppercase tracking-widest">Assigned Grade</th>
                                                        <th className="px-6 py-4 text-xs font-extrabold text-[#656D75] uppercase tracking-widest">Enrollment Date</th>
                                                        <th className="px-6 py-4 text-right"></th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-[#E3E8ED]">
                                                    {getFilteredUsers().map(u => (
                                                        <tr key={u.id} className="hover:bg-[#F4F7FA] transition-colors group">
                                                            <td className="px-6 py-4">
                                                                <div className="flex items-center gap-3">
                                                                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center font-bold text-xs border ${
                                                                        u.is_verified
                                                                            ? 'bg-[#25B8D9]/15 text-[#112A45] border-[#25B8D9]/30'
                                                                            : 'bg-amber-50 text-amber-700 border-amber-200'
                                                                    }`}>
                                                                        {u.full_name?.charAt(0).toUpperCase() || '?'}
                                                                    </div>
                                                                    <div>
                                                                        <p className="font-bold text-[#112A45] text-sm">{u.full_name || 'Anonymous Student'}</p>
                                                                        <p className="text-[10px] text-[#656D75] font-mono mt-0.5">{u.id}</p>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="px-6 py-4">
                                                                {u.is_verified ? (
                                                                    <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full text-xs font-semibold">
                                                                        <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                                                                        Verified
                                                                    </span>
                                                                ) : (
                                                                    <span className="inline-flex items-center gap-1.5 bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-0.5 rounded-full text-xs font-semibold">
                                                                        <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse" />
                                                                        Pending
                                                                    </span>
                                                                )}
                                                            </td>

                                                            <td className="px-6 py-4">
                                                                {(() => {
                                                                    const studentGradeIds = Array.isArray(u.grade_ids) && u.grade_ids.length > 0
                                                                        ? u.grade_ids
                                                                        : u.grade_id ? [u.grade_id] : []
                                                                    const assignedObjs = grades.filter(g => studentGradeIds.includes(g.id))
                                                                    
                                                                    return (
                                                                        <div className="flex items-center gap-2">
                                                                            <div className="flex flex-wrap items-center gap-1.5 max-w-[220px]">
                                                                                {assignedObjs.length > 0 ? (
                                                                                    assignedObjs.map(g => (
                                                                                        <span
                                                                                            key={g.id}
                                                                                            className="inline-flex items-center gap-1 bg-[#25B8D9]/15 text-[#112A45] border border-[#25B8D9]/30 px-2 py-0.5 rounded-lg text-[11px] font-bold"
                                                                                        >
                                                                                            {g.name}
                                                                                        </span>
                                                                                    ))
                                                                                ) : (
                                                                                    <span className="text-xs text-[#656D75] italic">No grades</span>
                                                                                )}
                                                                            </div>
                                                                            <button
                                                                                onClick={() => openAssignGradesModal(u)}
                                                                                className="p-1.5 rounded-lg text-[#656D75] hover:text-[#112A45] hover:bg-[#F4F7FA] border border-[#E3E8ED] transition cursor-pointer shrink-0"
                                                                                title="Assign Multiple Grades"
                                                                            >
                                                                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                                                                                </svg>
                                                                            </button>
                                                                        </div>
                                                                    )
                                                                })()}
                                                            </td>
                                                            <td className="px-6 py-4 text-[#656D75] font-mono text-xs">
                                                                {new Date(u.created_at).toLocaleDateString(undefined, {
                                                                    year: 'numeric',
                                                                    month: 'long',
                                                                    day: 'numeric'
                                                                })}
                                                            </td>
                                                            <td className="px-6 py-4 text-right">
                                                                <div className="flex items-center justify-end gap-2">
                                                                    {u.is_verified ? (
                                                                        <button
                                                                            onClick={() => handleRejectUser(u.id, u.full_name || '')}
                                                                            className="text-xs font-bold text-amber-700 hover:text-amber-800 px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 transition-all cursor-pointer"
                                                                            title="Revoke permission to watch videos"
                                                                        >
                                                                            Revoke Access
                                                                        </button>
                                                                    ) : (
                                                                        <button
                                                                            onClick={() => handleVerifyUser(u.id, u.full_name || '')}
                                                                            className="text-xs font-bold bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white border border-emerald-200 hover:border-transparent px-3 py-1.5 rounded-lg transition-all cursor-pointer"
                                                                            title="Approve access to curriculum & videos"
                                                                        >
                                                                            Approve Access
                                                                        </button>
                                                                    )}
                                                                    <button
                                                                        onClick={() => handleDeleteUser(u.id, u.full_name || '')}
                                                                        className="p-1.5 text-[#656D75] hover:text-red-600 hover:bg-red-50 rounded-lg border border-transparent hover:border-red-200 transition-all cursor-pointer"
                                                                        title="Permanently delete student account"
                                                                    >
                                                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                                                                        </svg>
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    )}

                    {/* ──────────────── CONTENT TAB ──────────────── */}
                    {activeTab === 'content' && (() => {
                        const selectedGradeObj = grades.find(g => g.id === selectedGrade)
                        const selectedUnitObj = units.find(u => u.id === selectedUnit)
                        const filteredLessons = lessons.filter(l => 
                            l.title.toLowerCase().includes(lessonSearchQuery.toLowerCase()) || 
                            (l.description && l.description.toLowerCase().includes(lessonSearchQuery.toLowerCase()))
                        )
                        const sortedLessons = [...filteredLessons].sort((a, b) => a.display_order - b.display_order)

                        return (
                            <div className="space-y-6">
                                {/* Curriculum Navigation & Breadcrumb Banner */}
                                <div className="bg-white border border-[#E3E8ED] rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                                    <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                                        <div className="flex items-center gap-1.5 font-bold text-[#112A45]">
                                            <span className="w-2.5 h-2.5 rounded-full bg-[#25B8D9] animate-pulse" />
                                            <span>Curriculum Studio</span>
                                        </div>

                                        <svg className="w-4 h-4 text-[#656D75] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                        </svg>

                                        {/* Grade Badge */}
                                        {selectedGradeObj ? (
                                            <button 
                                                onClick={() => setSelectedUnit(null)}
                                                className="inline-flex items-center gap-1.5 font-semibold text-[#112A45] bg-[#25B8D9]/15 border border-[#25B8D9]/30 px-2.5 py-1 rounded-lg hover:brightness-110 transition cursor-pointer"
                                                title="Current Grade (click to view units)"
                                            >
                                                <span>📚 {selectedGradeObj.name}</span>
                                            </button>
                                        ) : (
                                            <span className="text-[#656D75] italic">Select a Grade</span>
                                        )}

                                        {selectedGradeObj && (
                                            <>
                                                <svg className="w-4 h-4 text-[#656D75] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                                </svg>

                                                {/* Unit Badge */}
                                                {selectedUnitObj ? (
                                                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#112A45] bg-[#E3E8ED] border border-[#E3E8ED] px-2.5 py-1 rounded-lg">
                                                        <span>📁 {selectedUnitObj.name}</span>
                                                    </span>
                                                ) : (
                                                    <span className="text-[#656D75] italic">Select a Unit</span>
                                                )}
                                            </>
                                        )}
                                    </div>

                                    {/* Quick Creation Actions */}
                                    <div className="flex items-center gap-2 shrink-0">
                                        <button
                                            onClick={openCreateGradeModal}
                                            className="px-3 py-2 rounded-xl text-xs font-bold text-[#112A45] bg-[#F4F7FA] hover:bg-[#E3E8ED] border border-[#E3E8ED] transition flex items-center gap-1.5 cursor-pointer active:scale-95"
                                        >
                                            <svg className="w-3.5 h-3.5 text-[#25B8D9]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7-7H5" />
                                            </svg>
                                            <span>New Grade</span>
                                        </button>

                                        {selectedGrade !== null && (
                                            <button
                                                onClick={openCreateUnitModal}
                                                className="px-3 py-2 rounded-xl text-xs font-bold text-[#112A45] bg-[#F4F7FA] hover:bg-[#E3E8ED] border border-[#E3E8ED] transition flex items-center gap-1.5 cursor-pointer active:scale-95"
                                            >
                                                <svg className="w-3.5 h-3.5 text-[#25B8D9]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7-7H5" />
                                                </svg>
                                                <span>New Unit</span>
                                            </button>
                                        )}

                                        <button
                                            onClick={() => setShowBulkLessonModal(true)}
                                            className="px-3 py-2 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition flex items-center gap-1.5 cursor-pointer active:scale-95"
                                            title="Upload lessons in bulk using a CSV file"
                                        >
                                            <svg className="w-3.5 h-3.5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                                            </svg>
                                            <span>Upload CSV</span>
                                        </button>

                                        {selectedUnit !== null && (
                                            <button
                                                onClick={openCreateLessonModal}
                                                className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#112A45] hover:bg-[#1a3c61] shadow-md shadow-[#112A45]/20 transition flex items-center gap-1.5 cursor-pointer active:scale-95"
                                            >
                                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7-7H5" />
                                                </svg>
                                                <span>Add Lesson</span>
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Main Studio 2-Column Split */}
                                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                                    {/* Left Column: Grade & Unit Navigation */}
                                    <div className="lg:col-span-4 space-y-6">
                                        {/* 1. Grades Card */}
                                        <div className="bg-white border border-[#E3E8ED] rounded-2xl p-4 shadow-sm space-y-3">
                                            <div className="flex items-center justify-between pb-2.5 border-b border-[#E3E8ED]">
                                                <div className="flex items-center gap-2">
                                                    <h3 className="font-extrabold text-[#112A45] text-xs uppercase tracking-wider">1. Grades</h3>
                                                    <span className="text-[10px] font-bold bg-[#F4F7FA] text-[#656D75] px-2 py-0.5 rounded-full border border-[#E3E8ED]">
                                                        {grades.length}
                                                    </span>
                                                </div>
                                                <button
                                                    onClick={openCreateGradeModal}
                                                    className="text-xs text-[#25B8D9] hover:text-[#112A45] font-bold flex items-center gap-1 hover:underline cursor-pointer"
                                                >
                                                    + Add Grade
                                                </button>
                                            </div>

                                            <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                                                {grades.length === 0 ? (
                                                    <div className="py-8 text-center text-[#656D75] text-xs">
                                                        No grades created yet.
                                                    </div>
                                                ) : (
                                                    grades.map(g => (
                                                        <div
                                                            key={g.id}
                                                            onClick={() => {
                                                                setSelectedGrade(g.id)
                                                                setSelectedUnit(null)
                                                            }}
                                                            className={`w-full flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all border text-left group ${
                                                                selectedGrade === g.id
                                                                    ? 'bg-[#25B8D9]/10 border-[#25B8D9] text-[#112A45] shadow-sm ring-1 ring-[#25B8D9]/30'
                                                                    : 'bg-[#F4F7FA] border-[#E3E8ED] text-[#112A45] hover:bg-[#E3E8ED]/50'
                                                            }`}
                                                        >
                                                            <div className="flex items-center gap-2.5 min-w-0">
                                                                <span className={`w-2 h-2 rounded-full shrink-0 ${
                                                                    selectedGrade === g.id ? 'bg-[#25B8D9] animate-pulse ring-2 ring-[#25B8D9]/30' : 'bg-[#656D75]/40'
                                                                }`} />
                                                                <span className="font-bold text-xs sm:text-sm truncate">{g.name}</span>
                                                            </div>
                                                            <div className="flex items-center gap-1 shrink-0">
                                                                <span className="text-[10px] font-mono text-[#656D75] px-1.5 py-0.5 rounded bg-white border border-[#E3E8ED]">
                                                                    #{g.display_order}
                                                                </span>
                                                                {/* Edit Grade Button */}
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation()
                                                                        openEditGradeModal(g)
                                                                    }}
                                                                    className="opacity-0 group-hover:opacity-100 text-[#656D75] hover:text-[#112A45] hover:bg-white transition p-1 rounded-md cursor-pointer"
                                                                    title="Edit Grade"
                                                                >
                                                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                                                                    </svg>
                                                                </button>
                                                                {/* Delete Grade Button */}
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation()
                                                                        handleDeleteGrade(g.id, g.name)
                                                                    }}
                                                                    className="opacity-0 group-hover:opacity-100 text-[#656D75] hover:text-red-500 hover:bg-red-50 transition p-1 rounded-md"
                                                                    title="Delete Grade"
                                                                >
                                                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                                                                    </svg>
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        </div>

                                        {/* 2. Units Card */}
                                        <div className="bg-white border border-[#E3E8ED] rounded-2xl p-4 shadow-sm space-y-3">
                                            <div className="flex items-center justify-between pb-2.5 border-b border-[#E3E8ED]">
                                                <div className="flex items-center gap-2">
                                                    <h3 className="font-extrabold text-[#112A45] text-xs uppercase tracking-wider">
                                                        2. Units {selectedGradeObj ? `(${selectedGradeObj.name})` : ''}
                                                    </h3>
                                                    {selectedGrade !== null && (
                                                        <span className="text-[10px] font-bold bg-[#F4F7FA] text-[#656D75] px-2 py-0.5 rounded-full border border-[#E3E8ED]">
                                                            {units.length}
                                                        </span>
                                                    )}
                                                </div>
                                                {selectedGrade !== null && (
                                                    <button
                                                        onClick={openCreateUnitModal}
                                                        className="text-xs text-[#25B8D9] hover:text-[#112A45] font-bold flex items-center gap-1 hover:underline cursor-pointer"
                                                    >
                                                        + Add Unit
                                                    </button>
                                                )}
                                            </div>

                                            {selectedGrade === null ? (
                                                <div className="bg-[#F4F7FA] border border-dashed border-[#E3E8ED] rounded-xl py-8 px-4 text-center">
                                                    <span className="text-2xl block mb-2 opacity-50">👈</span>
                                                    <p className="text-[#112A45] text-xs font-semibold">Select a grade above</p>
                                                    <p className="text-[#656D75] text-[11px] mt-0.5">Click any grade to view and manage its units.</p>
                                                </div>
                                            ) : (
                                                <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                                                    {units.length === 0 ? (
                                                        <div className="py-8 text-center px-4">
                                                            <p className="text-[#656D75] text-xs font-medium">No units in {selectedGradeObj?.name}.</p>
                                                            <button
                                                                onClick={openCreateUnitModal}
                                                                className="mt-2 text-xs font-bold text-[#25B8D9] hover:underline"
                                                            >
                                                                Create the first unit
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        units.map(u => (
                                                            <div
                                                                key={u.id}
                                                                onClick={() => setSelectedUnit(u.id)}
                                                                className={`w-full flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all border text-left group ${
                                                                    selectedUnit === u.id
                                                                        ? 'bg-[#25B8D9]/10 border-[#25B8D9] text-[#112A45] shadow-sm ring-1 ring-[#25B8D9]/30'
                                                                        : 'bg-[#F4F7FA] border-[#E3E8ED] text-[#112A45] hover:bg-[#E3E8ED]/50'
                                                                }`}
                                                            >
                                                                <div className="flex items-center gap-2.5 min-w-0">
                                                                    <span className={`w-2 h-2 rounded-full shrink-0 ${
                                                                        selectedUnit === u.id ? 'bg-[#25B8D9] animate-pulse ring-2 ring-[#25B8D9]/30' : 'bg-[#656D75]/40'
                                                                    }`} />
                                                                    <span className="font-bold text-xs sm:text-sm truncate">{u.name}</span>
                                                                </div>
                                                                <div className="flex items-center gap-1 shrink-0">
                                                                    <span className="text-[10px] font-mono text-[#656D75] px-1.5 py-0.5 rounded bg-white border border-[#E3E8ED]">
                                                                        #{u.display_order}
                                                                    </span>
                                                                    {/* Edit Unit Button */}
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation()
                                                                            openEditUnitModal(u)
                                                                        }}
                                                                        className="opacity-0 group-hover:opacity-100 text-[#656D75] hover:text-[#112A45] hover:bg-white transition p-1 rounded-md cursor-pointer"
                                                                        title="Edit Unit"
                                                                    >
                                                                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                                                                        </svg>
                                                                    </button>
                                                                    {/* Delete Unit Button */}
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation()
                                                                            handleDeleteUnit(u.id, u.name)
                                                                        }}
                                                                        className="opacity-0 group-hover:opacity-100 text-[#656D75] hover:text-red-500 hover:bg-red-50 transition p-1 rounded-md"
                                                                        title="Delete Unit"
                                                                    >
                                                                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                                                                        </svg>
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Right Column: Lessons Studio Stage */}
                                    <div className="lg:col-span-8 min-w-0 space-y-4">
                                        {selectedUnit === null ? (
                                            /* No Unit Selected Empty Studio */
                                            <div className="bg-white border border-[#E3E8ED] rounded-3xl p-10 sm:p-14 text-center shadow-sm">
                                                <div className="w-16 h-16 rounded-2xl bg-[#25B8D9]/15 border border-[#25B8D9]/30 flex items-center justify-center mx-auto mb-4 text-[#25B8D9] shadow-sm">
                                                    <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
                                                    </svg>
                                                </div>
                                                <h3 className="text-base sm:text-lg font-black text-[#112A45]">Curriculum Lesson Studio</h3>
                                                <p className="text-xs sm:text-sm text-[#656D75] max-w-md mx-auto mt-1 leading-relaxed">
                                                    {selectedGrade === null 
                                                        ? 'Select a Grade on the left to start browsing and managing lessons.'
                                                        : `Grade "${selectedGradeObj?.name}" selected. Now choose or create a Unit to view and edit its video lessons.`
                                                    }
                                                </p>
                                            </div>
                                        ) : (
                                            /* Active Unit Lesson Studio */
                                            <div className="space-y-4">
                                                {/* Studio Header Bar */}
                                                <div className="bg-white border border-[#E3E8ED] rounded-2xl p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <h3 className="text-base sm:text-lg font-black text-[#112A45] truncate">
                                                                {selectedUnitObj?.name}
                                                            </h3>
                                                            <span className="text-[10px] font-bold bg-[#25B8D9]/15 text-[#112A45] border border-[#25B8D9]/30 px-2 py-0.5 rounded-full shrink-0">
                                                                {lessons.length} {lessons.length === 1 ? 'Lesson' : 'Lessons'}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-[#656D75] mt-0.5">
                                                            Curriculum path: <span className="font-semibold text-[#112A45]">{selectedGradeObj?.name}</span> &gt; {selectedUnitObj?.name}
                                                        </p>
                                                    </div>

                                                    <div className="flex items-center gap-2.5">
                                                        {/* Search within lessons */}
                                                        {lessons.length > 2 && (
                                                            <div className="relative">
                                                                <input
                                                                    type="text"
                                                                    placeholder="Search lessons..."
                                                                    value={lessonSearchQuery}
                                                                    onChange={e => setLessonSearchQuery(e.target.value)}
                                                                    className="w-36 sm:w-48 bg-[#F4F7FA] border border-[#E3E8ED] rounded-xl pl-8 pr-3 py-1.5 text-xs text-[#112A45] placeholder-[#656D75] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30"
                                                                />
                                                                <svg className="w-3.5 h-3.5 text-[#656D75] absolute left-2.5 top-2.5 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                                                </svg>
                                                                {lessonSearchQuery && (
                                                                    <button 
                                                                        onClick={() => setLessonSearchQuery('')}
                                                                        className="absolute right-2 top-2 text-[#656D75] hover:text-[#112A45] text-xs"
                                                                    >
                                                                        ✕
                                                                    </button>
                                                                )}
                                                            </div>
                                                        )}

                                                        <button
                                                            onClick={openCreateLessonModal}
                                                            className="bg-[#112A45] hover:bg-[#1a3c61] text-white px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-[#112A45]/20 cursor-pointer active:scale-95 shrink-0"
                                                        >
                                                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7-7H5" />
                                                            </svg>
                                                            <span>Add Lesson</span>
                                                        </button>

                                                        <button
                                                            onClick={() => setShowBulkLessonModal(true)}
                                                            className="px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition flex items-center gap-1.5 cursor-pointer active:scale-95 shrink-0"
                                                            title="Bulk upload lessons via CSV"
                                                        >
                                                            <svg className="w-3.5 h-3.5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                                                            </svg>
                                                            <span>Upload CSV</span>
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Lessons Cards List */}
                                                <div className="space-y-3">
                                                    {sortedLessons.length === 0 ? (
                                                        <div className="bg-white border border-[#E3E8ED] rounded-2xl py-14 text-center px-4 shadow-sm">
                                                            <div className="text-3xl mb-3 opacity-40">🎬</div>
                                                            {lessonSearchQuery ? (
                                                                <>
                                                                    <p className="text-[#112A45] text-xs font-bold">No lessons matched &quot;{lessonSearchQuery}&quot;</p>
                                                                    <button 
                                                                        onClick={() => setLessonSearchQuery('')}
                                                                        className="mt-2 text-xs text-[#25B8D9] font-bold hover:underline"
                                                                    >
                                                                        Clear search query
                                                                    </button>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <p className="text-[#112A45] text-xs font-bold">No lessons in this unit yet.</p>
                                                                    <p className="text-[#656D75] text-[11px] mt-0.5">Attach your first Google Drive video lesson to this unit.</p>
                                                                    <button
                                                                        onClick={openCreateLessonModal}
                                                                        className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#112A45] hover:bg-[#1a3c61] transition shadow-md shadow-[#112A45]/20 cursor-pointer"
                                                                    >
                                                                        + Create First Lesson
                                                                    </button>
                                                                    <button
                                                                        onClick={() => setShowBulkLessonModal(true)}
                                                                        className="mt-4 ml-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition cursor-pointer"
                                                                    >
                                                                        <svg className="w-3.5 h-3.5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
                                                                        </svg>
                                                                        <span>Upload CSV</span>
                                                                    </button>
                                                                </>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        sortedLessons.map((lesson, idx) => (
                                                            <div 
                                                                key={lesson.id} 
                                                                className="bg-white border border-[#E3E8ED] hover:border-[#25B8D9]/50 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:gap-5 items-start sm:items-center shadow-xs hover:shadow-md transition-all duration-200 group"
                                                            >
                                                                {/* Video Thumbnail Box */}
                                                                <div className="w-full sm:w-28 h-32 sm:h-20 rounded-xl bg-[#F4F7FA] border border-[#E3E8ED] flex items-center justify-center shrink-0 overflow-hidden shadow-inner relative group-hover:ring-1 group-hover:ring-[#25B8D9]/40 transition">
                                                                    {getLessonThumbnail(lesson.thumbnail_url, lesson.drive_url) && !brokenThumbnails[lesson.id] ? (
                                                                        <img 
                                                                            src={getLessonThumbnail(lesson.thumbnail_url, lesson.drive_url)!} 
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
                                                                                setBrokenThumbnails(prev => ({ ...prev, [lesson.id]: true }))
                                                                            }}
                                                                            className="w-full h-full object-cover" 
                                                                        />
                                                                    ) : (
                                                                        <div className="flex flex-col items-center justify-center text-[#656D75]">
                                                                            <svg className="w-7 h-7 text-[#25B8D9]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                                                                                <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                                                <path strokeLinecap="round" strokeLinejoin="round" d="M15.91 11.672a.375.375 0 010 .656l-5.603 3.113a.375.375 0 01-.557-.328V8.887c0-.286.307-.466.557-.327l5.603 3.112z" />
                                                                            </svg>
                                                                            <span className="text-[9px] mt-1 font-mono uppercase">Video</span>
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                {/* Content Details */}
                                                                <div className="flex-1 min-w-0">
                                                                    <div className="flex flex-wrap items-center gap-2 mb-1">
                                                                        <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-md bg-[#F4F7FA] border border-[#E3E8ED] text-[#656D75]">
                                                                            Lesson #{lesson.display_order}
                                                                        </span>

                                                                        <a
                                                                            href={lesson.drive_url}
                                                                            target="_blank"
                                                                            rel="noopener noreferrer"
                                                                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#112A45] hover:text-[#25B8D9] bg-[#25B8D9]/15 px-2 py-0.5 rounded-md border border-[#25B8D9]/30 hover:brightness-105 transition"
                                                                            title="Open Google Drive video in new tab"
                                                                        >
                                                                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                                <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
                                                                            </svg>
                                                                            <span>Drive Video</span>
                                                                        </a>
                                                                    </div>

                                                                    <h4 className="font-bold text-[#112A45] text-sm sm:text-base leading-snug">
                                                                        {lesson.title}
                                                                    </h4>

                                                                    <p className="text-xs text-[#656D75] line-clamp-2 mt-1 leading-relaxed">
                                                                        {lesson.description || 'No description provided for this lesson.'}
                                                                    </p>
                                                                </div>

                                                                {/* Action Controls & Reordering */}
                                                                <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center border-t sm:border-t-0 pt-3 sm:pt-0 w-full sm:w-auto justify-end border-[#E3E8ED]">
                                                                    {/* Move Up */}
                                                                    <button
                                                                        onClick={() => handleReorderLesson(lesson, 'up')}
                                                                        disabled={idx === 0}
                                                                        className="p-1.5 rounded-lg text-[#656D75] hover:text-[#112A45] hover:bg-[#F4F7FA] disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
                                                                        title="Move lesson up"
                                                                    >
                                                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 15l7-7 7 7" />
                                                                        </svg>
                                                                    </button>

                                                                    {/* Move Down */}
                                                                    <button
                                                                        onClick={() => handleReorderLesson(lesson, 'down')}
                                                                        disabled={idx === sortedLessons.length - 1}
                                                                        className="p-1.5 rounded-lg text-[#656D75] hover:text-[#112A45] hover:bg-[#F4F7FA] disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
                                                                        title="Move lesson down"
                                                                    >
                                                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                                                                        </svg>
                                                                    </button>

                                                                    {/* Broadcast / Announcement Button */}
                                                                    <button
                                                                        onClick={() => {
                                                                            setBroadcastLesson({
                                                                                title: lesson.title,
                                                                                url: `https://ictforfuturelms.vercel.app/`
                                                                            })
                                                                            setActiveTab('broadcast')
                                                                        }}
                                                                        className="text-xs font-bold text-[#112A45] hover:text-[#25B8D9] px-2.5 py-1.5 rounded-lg bg-[#25B8D9]/15 hover:bg-[#25B8D9]/25 transition flex items-center gap-1 cursor-pointer"
                                                                        title="Create Announcement Banner for this lesson"
                                                                    >
                                                                        <svg className="w-3.5 h-3.5 text-[#25B8D9]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                            <path strokeLinecap="round" strokeLinejoin="round" d="m15.75 10.5 4.72-4.72a.75.75 0 0 1 1.28.53v11.38a.75.75 0 0 1-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25h-9A2.25 2.25 0 0 0 2.25 7.5v9a2.25 2.25 0 0 0 2.25 2.25Z" />
                                                                        </svg>
                                                                        <span className="hidden sm:inline">Banner</span>
                                                                    </button>

                                                                    {/* Edit Button */}
                                                                    <button
                                                                        onClick={() => openEditLessonModal(lesson)}
                                                                        className="text-xs font-bold text-[#112A45] hover:text-[#25B8D9] px-3 py-1.5 rounded-lg bg-[#F4F7FA] hover:bg-[#E3E8ED] transition flex items-center gap-1 cursor-pointer"
                                                                    >
                                                                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                                                                        </svg>
                                                                        <span>Edit</span>
                                                                    </button>

                                                                    {/* Delete Button */}
                                                                    <button
                                                                        onClick={() => handleDeleteLesson(lesson.id, lesson.title)}
                                                                        className="p-1.5 text-[#656D75] hover:text-red-500 hover:bg-red-50 transition rounded-lg cursor-pointer"
                                                                        title="Delete Lesson"
                                                                    >
                                                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                                                                        </svg>
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        ))
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )
                    })()}

                    {/* ──────────────── VIDEO ANNOUNCEMENTS & BANNER STUDIO TAB ──────────────── */}
                    {activeTab === 'broadcast' && (
                        <BannerGeneratorStudio
                            initialLesson={broadcastLesson}
                            availableLessons={lessons.map(l => ({
                                id: l.id,
                                title: l.title,
                                description: l.description,
                                created_at: l.created_at
                            }))}
                            onNotify={showToast}
                        />
                    )}

                    {/* ──────────────── EXAM TIMERS & COUNTDOWN STUDIO TAB ──────────────── */}
                    {activeTab === 'exams' && (
                        <ExamManagerStudio onNotify={showToast} />
                    )}

                    {/* ──────────────── PAST PAPERS ARCHIVE TAB ──────────────── */}
                    {activeTab === 'past-papers' && (
                        <PastPapersStudio embedded onNotify={showToast} />
                    )}

                    {/* ──────────────── EXAM RESULTS MANAGEMENT TAB ──────────────── */}
                    {activeTab === 'exam-results' && (
                        <ExamResultsStudio embedded onNotify={showToast} />
                    )}
                </main>
            </div>

            
            {/* ── ASSIGN GRADES MODAL ── */}
            {showAssignGradesModal && selectedStudentForGrades && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112A45]/40 backdrop-blur-md p-4 animate-fade-in">
                    <div className="bg-white border border-[#E3E8ED] rounded-3xl w-full max-w-lg shadow-2xl overflow-hidden relative">
                        {/* Modal Header */}
                        <div className="px-6 py-5 border-b border-[#E3E8ED] flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-[#25B8D9]/15 text-[#112A45] flex items-center justify-center font-black text-sm border border-[#25B8D9]/30">
                                    {selectedStudentForGrades.full_name?.charAt(0).toUpperCase() || 'S'}
                                </div>
                                <div>
                                    <h3 className="font-extrabold text-[#112A45] text-base">
                                        Assign Multiple Grades
                                    </h3>
                                    <p className="text-xs text-[#656D75] mt-0.5">
                                        For: <span className="font-bold text-[#112A45]">{selectedStudentForGrades.full_name || 'Student'}</span>
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => {
                                    setShowAssignGradesModal(false)
                                    setSelectedStudentForGrades(null)
                                }}
                                className="text-[#656D75] hover:text-[#112A45] transition p-1.5 rounded-xl hover:bg-[#F4F7FA] cursor-pointer"
                            >
                                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="p-6 space-y-4">
                            <div className="flex items-center justify-between text-xs">
                                <span className="text-[#656D75] font-medium">
                                    Select all grades this student can access:
                                </span>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setSelectedGradeIdsForModal(grades.map(g => g.id))}
                                        className="text-xs font-bold text-[#25B8D9] hover:underline cursor-pointer"
                                    >
                                        Select All
                                    </button>
                                    <span className="text-[#E3E8ED]">|</span>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedGradeIdsForModal([])}
                                        className="text-xs font-bold text-[#656D75] hover:text-[#112A45] hover:underline cursor-pointer"
                                    >
                                        Clear All
                                    </button>
                                </div>
                            </div>

                            {grades.length === 0 ? (
                                <div className="py-8 text-center text-[#656D75] text-xs italic">
                                    No curriculum grades exist yet.
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[300px] overflow-y-auto pr-1">
                                    {grades.map(grade => {
                                        const isSelected = selectedGradeIdsForModal.includes(grade.id)
                                        return (
                                            <div
                                                key={grade.id}
                                                onClick={() => {
                                                    setSelectedGradeIdsForModal(prev =>
                                                        isSelected
                                                            ? prev.filter(id => id !== grade.id)
                                                            : [...prev, grade.id]
                                                    )
                                                }}
                                                className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-3 ${
                                                    isSelected
                                                        ? 'bg-[#25B8D9]/10 border-[#25B8D9] text-[#112A45] shadow-xs'
                                                        : 'bg-[#F4F7FA] border-[#E3E8ED] hover:border-[#25B8D9]/50 text-[#112A45]'
                                                }`}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className={`w-5 h-5 rounded-lg flex items-center justify-center border transition-all ${
                                                        isSelected
                                                            ? 'bg-[#112A45] border-[#112A45] text-white'
                                                            : 'border-[#E3E8ED] bg-white'
                                                    }`}>
                                                        {isSelected && (
                                                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                                                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                                                            </svg>
                                                        )}
                                                    </div>
                                                    <div>
                                                        <p className="font-extrabold text-sm">{grade.name}</p>
                                                        <p className="text-[10px] text-[#656D75] font-mono">Order #{grade.display_order}</p>
                                                    </div>
                                                </div>
                                                {isSelected && (
                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#112A45] bg-[#25B8D9]/20 px-2 py-0.5 rounded-full">
                                                        Selected
                                                    </span>
                                                )}
                                            </div>
                                        )
                                    })}
                                </div>
                            )}

                            <div className="pt-2 text-[11px] text-[#656D75] flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-[#25B8D9]" />
                                <span>{selectedGradeIdsForModal.length} grade(s) assigned</span>
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="px-6 py-4 border-t border-[#E3E8ED] bg-[#F4F7FA] flex justify-end gap-2.5">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowAssignGradesModal(false)
                                    setSelectedStudentForGrades(null)
                                }}
                                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#656D75] hover:bg-[#E3E8ED] transition cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={savingStudentGrades}
                                onClick={handleSaveStudentGrades}
                                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-[#112A45] hover:bg-[#1a3c61] text-white shadow-md shadow-[#112A45]/20 transition cursor-pointer flex items-center gap-2 disabled:opacity-50"
                            >
                                {savingStudentGrades ? (
                                    <>
                                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                        <span>Saving...</span>
                                    </>
                                ) : (
                                    <span>Save Grade Assignments</span>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── ADD GRADE MODAL ── */}
            {showAddGrade && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112A45]/40 backdrop-blur-md p-4 animate-fade-in">
                    <div className="bg-white border border-[#E3E8ED] rounded-2xl w-full max-w-md shadow-2xl overflow-hidden relative">
                        <div className="px-6 py-4 border-b border-[#E3E8ED] flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-[#25B8D9]/15 text-[#112A45] flex items-center justify-center font-bold">
                                    📚
                                </div>
                                <h3 className="font-extrabold text-[#112A45] text-sm sm:text-base">
                                    {editingGrade ? 'Edit Grade' : 'Create New Grade'}
                                </h3>
                            </div>
                            <button
                                onClick={() => {
                                    setShowAddGrade(false)
                                    setEditingGrade(null)
                                }}
                                className="text-[#656D75] hover:text-[#112A45] transition p-1 cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSaveGrade} className="p-6 space-y-4">
                            <div>
                                <label className="text-xs font-bold text-[#112A45] uppercase tracking-wider block mb-1.5">
                                    Grade Name *
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Grade 12 (Advanced ICT)"
                                    value={newGradeName}
                                    onChange={e => setNewGradeName(e.target.value)}
                                    className="w-full bg-[#F4F7FA] border border-[#E3E8ED] rounded-xl px-4 py-2.5 text-sm text-[#112A45] placeholder-[#656D75] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30"
                                    required
                                    autoFocus
                                />
                            </div>

                            <div>
                                <label className="text-xs font-bold text-[#112A45] uppercase tracking-wider block mb-1.5">
                                    Display Order
                                </label>
                                <input
                                    type="number"
                                    value={newGradeOrder}
                                    onChange={e => setNewGradeOrder(parseInt(e.target.value) || 0)}
                                    className="w-full bg-[#F4F7FA] border border-[#E3E8ED] rounded-xl px-4 py-2.5 text-sm text-[#112A45] placeholder-[#656D75] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30"
                                />
                                <p className="text-[11px] text-[#656D75] mt-1">Controls sorting in student curriculum views.</p>
                            </div>

                            <div className="flex gap-2.5 justify-end pt-3 border-t border-[#E3E8ED]">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowAddGrade(false)
                                        setEditingGrade(null)
                                    }}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold text-[#656D75] hover:bg-[#F4F7FA] transition cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-5 py-2 rounded-xl text-xs font-bold bg-[#112A45] hover:bg-[#1a3c61] text-white shadow-md shadow-[#112A45]/20 transition cursor-pointer"
                                >
                                    {editingGrade ? 'Save Changes' : 'Create Grade'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── ADD / EDIT UNIT MODAL ── */}
            {showAddUnit && selectedGrade !== null && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112A45]/40 backdrop-blur-md p-4 animate-fade-in">
                    <div className="bg-white border border-[#E3E8ED] rounded-2xl w-full max-w-md shadow-2xl overflow-hidden relative">
                        <div className="px-6 py-4 border-b border-[#E3E8ED] flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-[#25B8D9]/15 text-[#112A45] flex items-center justify-center font-bold">
                                    📁
                                </div>
                                <div>
                                    <h3 className="font-extrabold text-[#112A45] text-sm sm:text-base">
                                        {editingUnit ? 'Edit Unit' : 'Create New Unit'}
                                    </h3>
                                    <p className="text-[11px] text-[#656D75]">
                                        Target: {grades.find(g => g.id === selectedGrade)?.name}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => {
                                    setShowAddUnit(false)
                                    setEditingUnit(null)
                                }}
                                className="text-[#656D75] hover:text-[#112A45] transition p-1 cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSaveUnit} className="p-6 space-y-4">
                            <div>
                                <label className="text-xs font-bold text-[#112A45] uppercase tracking-wider block mb-1.5">
                                    Unit Name *
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Unit 1: Programming Concepts"
                                    value={newUnitName}
                                    onChange={e => setNewUnitName(e.target.value)}
                                    className="w-full bg-[#F4F7FA] border border-[#E3E8ED] rounded-xl px-4 py-2.5 text-sm text-[#112A45] placeholder-[#656D75] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30"
                                    required
                                    autoFocus
                                />
                            </div>

                            <div>
                                <label className="text-xs font-bold text-[#112A45] uppercase tracking-wider block mb-1.5">
                                    Display Order
                                </label>
                                <input
                                    type="number"
                                    value={newUnitOrder}
                                    onChange={e => setNewUnitOrder(parseInt(e.target.value) || 0)}
                                    className="w-full bg-[#F4F7FA] border border-[#E3E8ED] rounded-xl px-4 py-2.5 text-sm text-[#112A45] placeholder-[#656D75] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30"
                                />
                                <p className="text-[11px] text-[#656D75] mt-1">Controls order inside the parent grade.</p>
                            </div>

                            <div className="flex gap-2.5 justify-end pt-3 border-t border-[#E3E8ED]">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowAddUnit(false)
                                        setEditingUnit(null)
                                    }}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold text-[#656D75] hover:bg-[#F4F7FA] transition cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-5 py-2 rounded-xl text-xs font-bold bg-[#112A45] hover:bg-[#1a3c61] text-white shadow-md shadow-[#112A45]/20 transition cursor-pointer"
                                >
                                    {editingUnit ? 'Save Changes' : 'Create Unit'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── LESSON MODAL OVERLAY ── */}
            {showLessonModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112A45]/40 backdrop-blur-md p-3 sm:p-4 animate-fade-in overflow-y-auto">
                    <div className="bg-white border border-[#E3E8ED] rounded-3xl w-full max-w-xl shadow-2xl overflow-hidden relative max-h-[92vh] flex flex-col my-auto">
                        <div className="px-6 py-4.5 border-b border-[#E3E8ED] flex items-center justify-between shrink-0 bg-[#F4F7FA]">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#112A45] to-[#25B8D9] text-white flex items-center justify-center text-sm shadow-md shadow-[#25B8D9]/20">
                                    📹
                                </div>
                                <div>
                                    <h3 className="font-extrabold text-[#112A45] text-sm sm:text-base">
                                        {lessonModalMode === 'create' ? 'Create New Lesson' : 'Edit Lesson'}
                                    </h3>
                                    <p className="text-[11px] text-[#656D75]">
                                        Unit: {units.find(u => u.id === selectedUnit)?.name || 'Current Unit'}
                                    </p>
                                </div>
                            </div>
                            <button
                                onClick={() => setShowLessonModal(false)}
                                className="text-[#656D75] hover:text-[#112A45] transition p-1.5 rounded-lg hover:bg-[#E3E8ED]"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSaveLesson} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
                            <div>
                                <label className="text-xs font-bold text-[#112A45] uppercase tracking-wider block mb-1.5">
                                    Lesson Title *
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Introduction to Python Functions"
                                    value={lessonForm.title}
                                    onChange={e => setLessonForm({ ...lessonForm, title: e.target.value })}
                                    className="w-full bg-[#F4F7FA] border border-[#E3E8ED] rounded-xl px-4 py-2.5 text-sm text-[#112A45] placeholder-[#656D75] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30"
                                    required
                                />
                            </div>

                            <div>
                                <label className="text-xs font-bold text-[#112A45] uppercase tracking-wider block mb-1.5">
                                    Description
                                </label>
                                <textarea
                                    placeholder="Summary of topics covered, prerequisites, or notes..."
                                    value={lessonForm.description}
                                    onChange={e => setLessonForm({ ...lessonForm, description: e.target.value })}
                                    className="w-full bg-[#F4F7FA] border border-[#E3E8ED] rounded-xl px-4 py-2.5 text-sm text-[#112A45] placeholder-[#656D75] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30 h-20 resize-none"
                                />
                            </div>

                            <div>
                                <label className="text-xs font-bold text-[#112A45] uppercase tracking-wider block mb-1.5">
                                    Google Drive Video Link *
                                </label>
                                <input
                                    type="url"
                                    placeholder="https://drive.google.com/file/d/..."
                                    value={lessonForm.drive_url}
                                    onChange={e => {
                                        setPreviewBroken(false)
                                        setLessonForm({ ...lessonForm, drive_url: e.target.value })
                                    }}
                                    className="w-full bg-[#F4F7FA] border border-[#E3E8ED] rounded-xl px-4 py-2.5 text-sm text-[#112A45] placeholder-[#656D75] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30"
                                    required
                                />
                                <p className="text-[11px] text-[#656D75] mt-1">Paste any Google Drive share link to the video file.</p>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                                <div>
                                    <div className="flex justify-between items-center mb-1.5">
                                        <label className="text-xs font-bold text-[#112A45] uppercase tracking-wider">
                                            Thumbnail URL
                                        </label>
                                        {lessonForm.drive_url && !lessonForm.thumbnail_url && (
                                            <button
                                                type="button"
                                                onClick={() => setLessonForm({ ...lessonForm, thumbnail_url: lessonForm.drive_url })}
                                                className="text-[10px] text-[#25B8D9] hover:underline font-semibold cursor-pointer"
                                            >
                                                Use Drive Link
                                            </button>
                                        )}
                                    </div>
                                    <input
                                        type="url"
                                        placeholder="Google Drive link or Image URL"
                                        value={lessonForm.thumbnail_url}
                                        onChange={e => {
                                            setPreviewBroken(false)
                                            setLessonForm({ ...lessonForm, thumbnail_url: e.target.value })
                                        }}
                                        className="w-full bg-[#F4F7FA] border border-[#E3E8ED] rounded-xl px-4 py-2.5 text-sm text-[#112A45] placeholder-[#656D75] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30"
                                    />
                                </div>
                                <div>
                                    <label className="text-xs font-bold text-[#112A45] uppercase tracking-wider block mb-1.5">
                                        Display Order
                                    </label>
                                    <input
                                        type="number"
                                        value={lessonForm.display_order}
                                        onChange={e => setLessonForm({ ...lessonForm, display_order: parseInt(e.target.value) || 0 })}
                                        className="w-full bg-[#F4F7FA] border border-[#E3E8ED] rounded-xl px-4 py-2.5 text-sm text-[#112A45] placeholder-[#656D75] focus:outline-none focus:ring-2 focus:ring-[#25B8D9]/30"
                                    />
                                </div>
                            </div>

                            {/* Live Thumbnail Preview & Status */}
                            {(lessonForm.thumbnail_url || lessonForm.drive_url) && (
                                <div className="bg-[#F4F7FA] border border-[#E3E8ED] rounded-2xl p-3.5 flex gap-3.5 items-center">
                                    <div className="w-20 h-14 rounded-xl bg-white border border-[#E3E8ED] flex items-center justify-center shrink-0 overflow-hidden relative shadow-inner">
                                        {getLessonThumbnail(lessonForm.thumbnail_url, lessonForm.drive_url) && !previewBroken ? (
                                            <img 
                                                src={getLessonThumbnail(lessonForm.thumbnail_url, lessonForm.drive_url)!} 
                                                alt="Thumbnail preview" 
                                                referrerPolicy="no-referrer"
                                                onError={(e) => {
                                                    const fileId = extractDriveFileId(lessonForm.thumbnail_url || lessonForm.drive_url)
                                                    const target = e.currentTarget
                                                    if (fileId && !target.dataset.triedLh3) {
                                                        target.dataset.triedLh3 = 'true'
                                                        target.src = `https://lh3.googleusercontent.com/d/${fileId}`
                                                        return
                                                    }
                                                    setPreviewBroken(true)
                                                }}
                                                onLoad={() => setPreviewBroken(false)}
                                                className="w-full h-full object-cover" 
                                            />
                                        ) : (
                                            <div className="text-[10px] text-[#656D75] font-mono text-center px-1">
                                                {previewBroken ? "No Preview" : "Loading..."}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-1.5 text-xs font-semibold">
                                            {extractDriveFileId(lessonForm.thumbnail_url || lessonForm.drive_url) ? (
                                                <span className="text-[#112A45] flex items-center gap-1 font-bold">
                                                    <span>📁 Google Drive File Detected</span>
                                                </span>
                                            ) : (
                                                <span className="text-[#656D75]">Custom Image Link</span>
                                            )}
                                        </div>
                                        <p className="text-[11px] text-[#656D75] mt-1">
                                            {!previewBroken 
                                                ? "✅ Thumbnail preview ready for student dashboard" 
                                                : "⚠️ Preview not available. Please verify the Google Drive file is shared to 'Anyone with the link' (Viewer)"
                                            }
                                        </p>
                                    </div>
                                </div>
                            )}

                            {/* Google Drive Tip Box */}
                            <div className="bg-[#25B8D9]/10 border border-[#25B8D9]/25 rounded-xl p-3 text-[11px] text-[#656D75] flex items-start gap-2.5">
                                <span className="text-base shrink-0">💡</span>
                                <div>
                                    <strong className="text-[#112A45]">Google Drive Access Notice:</strong> Ensure the file&apos;s General Access in Google Drive is set to <span className="text-[#112A45] font-bold">&quot;Anyone with the link&quot; (Viewer)</span> so verified students can stream the video.
                                </div>
                            </div>

                            <div className="flex gap-2.5 justify-end pt-3 border-t border-[#E3E8ED]">
                                <button
                                    type="button"
                                    onClick={() => setShowLessonModal(false)}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold text-[#656D75] hover:bg-[#F4F7FA] transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingLesson}
                                    className="px-5 py-2 rounded-xl text-xs font-bold bg-[#112A45] hover:bg-[#1a3c61] text-white shadow-md shadow-[#112A45]/20 transition disabled:opacity-50 cursor-pointer"
                                >
                                    {savingLesson ? 'Saving...' : 'Save Lesson'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── BULK LESSON UPLOAD MODAL ── */}
            <BulkLessonUploadModal
                isOpen={showBulkLessonModal}
                onClose={() => setShowBulkLessonModal(false)}
                selectedGradeId={selectedGrade}
                gradeName={grades.find(g => g.id === selectedGrade)?.name}
                selectedUnitId={selectedUnit}
                units={units.filter(u => selectedGrade === null || u.grade_id === selectedGrade)}
                onSuccess={async (_count, unitId) => {
                    setSelectedUnit(unitId)
                    await fetchLessons(unitId)
                }}
                onToast={showToast}
            />

            {/* ── CUSTOM CONFIRMATION DIALOG OVERLAY ── */}
            {confirmDialog.show && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#112A45]/40 backdrop-blur-md px-4 animate-fade-in">
                    <div className="bg-white border border-[#E3E8ED] rounded-2xl w-full max-w-md shadow-2xl p-6 relative">
                        <h4 className="font-extrabold text-[#112A45] text-base tracking-tight mb-2">{confirmDialog.title}</h4>
                        <p className="text-[#656D75] text-xs leading-relaxed mb-6">{confirmDialog.message}</p>
                        <div className="flex justify-end gap-3">
                            <button
                                onClick={() => setConfirmDialog(prev => ({ ...prev, show: false }))}
                                className="text-xs font-semibold text-[#656D75] hover:bg-[#F4F7FA] px-4 py-2 rounded-xl transition"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={confirmDialog.onConfirm}
                                className="text-xs font-bold bg-red-600 hover:bg-red-500 text-white px-4 py-2 rounded-xl shadow-lg shadow-red-600/20 transition cursor-pointer"
                            >
                                {confirmDialog.confirmText || 'Confirm'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── TOAST STACK ── */}
            <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2.5 max-w-sm w-full">
                {toasts.map(t => (
                    <div
                        key={t.id}
                        className={`p-4 rounded-xl border backdrop-blur-xl shadow-xl flex items-start gap-3 transition-all duration-300 animate-slide-in ${
                            t.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' :
                            t.type === 'error' ? 'bg-red-50 border-red-200 text-red-700' :
                            'bg-white border-[#25B8D9]/40 text-[#112A45]'
                        }`}
                    >
                        {t.type === 'success' && (
                            <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                        )}
                        {t.type === 'error' && (
                            <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                            </svg>
                        )}
                        {t.type === 'info' && (
                            <svg className="w-5 h-5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 111.063.852l-.708 2.836a.75.75 0 001.063.852l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
                            </svg>
                        )}
                        <p className="text-xs font-semibold leading-relaxed flex-1">{t.message}</p>
                    </div>
                ))}
            </div>
        </div>
    )
}