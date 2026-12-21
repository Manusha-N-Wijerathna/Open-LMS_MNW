import { NextRequest, NextResponse } from 'next/server'
import { adminSupabase } from '@/lib/supabase/admin'
import { requireAdmin, jsonError } from '@/lib/auth/authorization'
import { validateAndNormalizeDriveLink } from '@/lib/drive'
import { UpdateTuteInput } from '@/lib/types/tute'

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request)
  if ('errorResponse' in auth) {
    return auth.errorResponse
  }

  try {
    const { id } = await context.params
    if (!id) {
      return jsonError('Tute ID is required', 400)
    }

    const body = (await request.json()) as UpdateTuteInput
    const updatePayload: Record<string, unknown> = {}

    if (body.title !== undefined) {
      const trimmed = body.title.trim()
      if (!trimmed) return jsonError('Tute title cannot be empty', 400)
      updatePayload.title = trimmed
    }

    if (body.description !== undefined) {
      updatePayload.description = body.description && body.description.trim()
        ? body.description.trim()
        : null
    }

    if (body.unit_number !== undefined) {
      const trimmed = body.unit_number.trim()
      if (!trimmed) return jsonError('Unit number cannot be empty', 400)
      updatePayload.unit_number = trimmed
    }

    if (body.unit_title !== undefined) {
      const trimmed = body.unit_title.trim()
      if (!trimmed) return jsonError('Unit title cannot be empty', 400)
      updatePayload.unit_title = trimmed
    }

    if (body.grade_id !== undefined) {
      const parsedGradeId = typeof body.grade_id === 'number'
        ? body.grade_id
        : parseInt(String(body.grade_id), 10)
      if (isNaN(parsedGradeId)) return jsonError('Valid grade_id is required', 400)
      updatePayload.grade_id = parsedGradeId
    }

    if (body.drive_link !== undefined) {
      const driveCheck = validateAndNormalizeDriveLink(body.drive_link)
      if (!driveCheck.valid || !driveCheck.normalizedUrl) {
        return jsonError(driveCheck.error || 'Invalid Google Drive link', 400)
      }
      updatePayload.drive_link = driveCheck.normalizedUrl
    }

    if (Object.keys(updatePayload).length === 0) {
      return jsonError('No fields provided to update', 400)
    }

    const { data: updated, error } = await adminSupabase
      .from('tutes')
      .update(updatePayload)
      .eq('id', id)
      .select('*, grades(id, name)')
      .maybeSingle()

    if (error) {
      console.error('Error updating tute:', error)
      return jsonError(error.message || 'Failed to update tute', 500)
    }

    if (!updated) {
      return jsonError('Tute not found', 404)
    }

    const gradeObj = (updated as Record<string, unknown>).grades as { name?: string } | null | undefined
    return NextResponse.json({
      tute: {
        ...updated,
        grade_name: gradeObj?.name,
      },
    })
  } catch (err) {
    console.error('Unexpected error in PUT /api/admin/tutes/[id]:', err)
    return jsonError('Invalid request body or server error', 400)
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(request)
  if ('errorResponse' in auth) {
    return auth.errorResponse
  }

  try {
    const { id } = await context.params
    if (!id) {
      return jsonError('Tute ID is required', 400)
    }

    const { error } = await adminSupabase
      .from('tutes')
      .delete()
      .eq('id', id)

    if (error) {
      console.error('Error deleting tute:', error)
      return jsonError(error.message || 'Failed to delete tute', 500)
    }

    return NextResponse.json({ deleted: true, id })
  } catch (err) {
    console.error('Unexpected error in DELETE /api/admin/tutes/[id]:', err)
    return jsonError('Internal server error', 500)
  }
}
