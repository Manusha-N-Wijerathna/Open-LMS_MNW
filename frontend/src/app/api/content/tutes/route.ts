import { NextRequest, NextResponse } from 'next/server'
import { adminSupabase } from '@/lib/supabase/admin'
import { requireUser, getAssignedGradeIds, jsonError } from '@/lib/auth/authorization'
import { Tute } from '@/lib/types/tute'

export async function GET(request: NextRequest) {
  const auth = await requireUser(request)
  if ('errorResponse' in auth) {
    return auth.errorResponse
  }

  try {
    const { profile } = auth

    let query = adminSupabase
      .from('tutes')
      .select('*, grades(id, name)')
      .order('unit_number', { ascending: true })
      .order('created_at', { ascending: false })

    if (profile.role !== 'admin') {
      const assignedGradeIds = getAssignedGradeIds(profile)
      if (assignedGradeIds.length === 0) {
        return NextResponse.json({ tutes: [], assignedGrades: [] })
      }
      query = query.in('grade_id', assignedGradeIds)
    }

    const { data, error } = await query

    if (error) {
      console.error('Error fetching student tutes:', error)
      return jsonError('Failed to fetch study tutes', 500)
    }

    const tutes: Tute[] = (data || []).map((row) => {
      const r = row as Record<string, unknown>
      const gradeObj = r.grades as { name?: string } | null | undefined
      return {
        id: String(r.id),
        title: String(r.title ?? ''),
        description: r.description ? String(r.description) : null,
        drive_link: String(r.drive_link ?? ''),
        grade_id: Number(r.grade_id),
        unit_number: String(r.unit_number ?? ''),
        unit_title: String(r.unit_title ?? ''),
        created_by: r.created_by ? String(r.created_by) : null,
        created_at: String(r.created_at ?? ''),
        grade_name: gradeObj?.name ? String(gradeObj.name) : undefined,
      }
    })

    return NextResponse.json({ tutes })
  } catch (err) {
    console.error('Unexpected error in GET /api/content/tutes:', err)
    return jsonError('Internal server error', 500)
  }
}
