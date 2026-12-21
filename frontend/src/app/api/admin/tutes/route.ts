import { NextRequest, NextResponse } from 'next/server'
import { adminSupabase } from '@/lib/supabase/admin'
import { requireAdmin, jsonError } from '@/lib/auth/authorization'
import { validateAndNormalizeDriveLink } from '@/lib/drive'
import { CreateTuteInput, Tute } from '@/lib/types/tute'

function formatTuteRow(row: Record<string, unknown>): Tute {
  const gradeObj = row.grades as { id?: number; name?: string } | null | undefined
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    description: row.description ? String(row.description) : null,
    drive_link: String(row.drive_link ?? ''),
    grade_id: Number(row.grade_id),
    unit_number: String(row.unit_number ?? ''),
    unit_title: String(row.unit_title ?? ''),
    created_by: row.created_by ? String(row.created_by) : null,
    created_at: String(row.created_at ?? ''),
    grade_name: gradeObj?.name ? String(gradeObj.name) : undefined,
  }
}

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(request)
  if ('errorResponse' in auth) {
    return auth.errorResponse
  }

  try {
    const { searchParams } = new URL(request.url)
    const gradeIdParam = searchParams.get('grade_id')
    const unitParam = searchParams.get('unit_number')

    let query = adminSupabase
      .from('tutes')
      .select('*, grades(id, name)')
      .order('created_at', { ascending: false })

    if (gradeIdParam) {
      const parsedGradeId = parseInt(gradeIdParam, 10)
      if (!isNaN(parsedGradeId)) {
        query = query.eq('grade_id', parsedGradeId)
      }
    }

    if (unitParam && unitParam.trim()) {
      query = query.eq('unit_number', unitParam.trim())
    }

    const { data, error } = await query

    if (error) {
      console.error('Error fetching tutes for admin:', error)
      return jsonError(error.message || 'Failed to fetch tutes', 500)
    }

    const tutes = (data || []).map((row) => formatTuteRow(row as Record<string, unknown>))
    return NextResponse.json({ tutes })
  } catch (err) {
    console.error('Unexpected error in GET /api/admin/tutes:', err)
    return jsonError('Internal server error', 500)
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request)
  if ('errorResponse' in auth) {
    return auth.errorResponse
  }

  try {
    const body = (await request.json()) as Partial<CreateTuteInput>
    const title = typeof body.title === 'string' ? body.title.trim() : ''
    const description = typeof body.description === 'string' && body.description.trim()
      ? body.description.trim()
      : null
    const unitNumber = typeof body.unit_number === 'string' ? body.unit_number.trim() : ''
    const unitTitle = typeof body.unit_title === 'string' ? body.unit_title.trim() : ''
    const parsedGradeId = typeof body.grade_id === 'number'
      ? body.grade_id
      : parseInt(String(body.grade_id ?? ''), 10)

    if (!title) {
      return jsonError('Tute title is required', 400)
    }
    if (isNaN(parsedGradeId)) {
      return jsonError('Valid grade is required', 400)
    }
    if (!unitNumber) {
      return jsonError('Unit number is required', 400)
    }
    if (!unitTitle) {
      return jsonError('Unit title is required', 400)
    }

    const driveCheck = validateAndNormalizeDriveLink(body.drive_link)
    if (!driveCheck.valid || !driveCheck.normalizedUrl) {
      return jsonError(driveCheck.error || 'Invalid Google Drive link', 400)
    }

    const { data: gradeExists, error: gradeErr } = await adminSupabase
      .from('grades')
      .select('id, name')
      .eq('id', parsedGradeId)
      .maybeSingle()

    if (gradeErr) {
      console.error('Error verifying grade for tute:', gradeErr)
      return jsonError('Failed to verify grade', 500)
    }
    if (!gradeExists) {
      return jsonError('Selected grade was not found', 404)
    }

    const { data: inserted, error: insertError } = await adminSupabase
      .from('tutes')
      .insert({
        title,
        description,
        drive_link: driveCheck.normalizedUrl,
        grade_id: parsedGradeId,
        unit_number: unitNumber,
        unit_title: unitTitle,
        created_by: auth.user.id,
      })
      .select('*, grades(id, name)')
      .single()

    if (insertError) {
      console.error('Error creating tute:', insertError)
      return jsonError(insertError.message || 'Failed to assign tute', 500)
    }

    return NextResponse.json({ tute: formatTuteRow(inserted as Record<string, unknown>) }, { status: 201 })
  } catch (err) {
    console.error('Unexpected error in POST /api/admin/tutes:', err)
    return jsonError('Invalid request body or server error', 400)
  }
}
