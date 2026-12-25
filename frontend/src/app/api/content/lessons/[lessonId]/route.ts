import { NextRequest, NextResponse } from 'next/server'
import { adminSupabase } from '@/lib/supabase/admin'
import { requireUser, getAssignedGradeIds, jsonError } from '@/lib/auth/authorization'
import { extractYouTubeId, isYouTubeUrl } from '@/lib/youtube'

interface LessonRow {
  id: number
  title: string
  description: string | null
  thumbnail_url: string | null
  drive_url: string
  unit_id: number
  display_order: number
}

interface UnitRow {
  id: number
  name: string
  grade_id: number
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  const auth = await requireUser(request)
  if ('errorResponse' in auth) {
    return auth.errorResponse
  }

  try {
    const resolvedParams = await params
    const parsedLessonId = parseInt(resolvedParams?.lessonId, 10)

    if (isNaN(parsedLessonId)) {
      return jsonError('Invalid lesson ID', 400)
    }

    const { profile } = auth
    const isAdmin = profile.role === 'admin'

    // Server-side verification check: only verified users (or admins) can retrieve lesson video IDs
    if (!isAdmin && !profile.is_verified) {
      return NextResponse.json(
        {
          detail: 'Your account is pending verification.',
          error: 'Account pending verification',
          code: 'PENDING_VERIFICATION',
        },
        { status: 403 }
      )
    }

    const { data: lesson, error: lessonError } = await adminSupabase
      .from('lessons')
      .select('id, title, description, thumbnail_url, drive_url, unit_id, display_order')
      .eq('id', parsedLessonId)
      .maybeSingle()

    if (lessonError || !lesson) {
      return jsonError('Lesson not found', 404)
    }

    const typedLesson = lesson as LessonRow

    const { data: unit } = await adminSupabase
      .from('units')
      .select('id, name, grade_id')
      .eq('id', typedLesson.unit_id)
      .maybeSingle()

    const typedUnit = unit as UnitRow | null

    if (!isAdmin && typedUnit) {
      const assignedGradeIds = getAssignedGradeIds(profile)
      if (!assignedGradeIds.includes(typedUnit.grade_id)) {
        return jsonError('You do not have access to lessons in this grade', 403)
      }
    }

    const videoId = isYouTubeUrl(typedLesson.drive_url)
      ? extractYouTubeId(typedLesson.drive_url)
      : null

    // Fetch sibling lessons in the same unit for Previous / Next navigation
    const { data: siblingRows } = await adminSupabase
      .from('lessons')
      .select('id, title, drive_url, display_order')
      .eq('unit_id', typedLesson.unit_id)
      .order('display_order', { ascending: true })
      .order('id', { ascending: true })

    const siblings = (siblingRows || []) as Array<{
      id: number
      title: string
      drive_url: string
      display_order: number
    }>
    const currentIndex = siblings.findIndex((item) => item.id === typedLesson.id)
    const prevItem = currentIndex > 0 ? siblings[currentIndex - 1] : null
    const nextItem =
      currentIndex >= 0 && currentIndex < siblings.length - 1 ? siblings[currentIndex + 1] : null

    return NextResponse.json({
      id: typedLesson.id,
      title: typedLesson.title,
      description: typedLesson.description,
      thumbnail_url: typedLesson.thumbnail_url,
      unit_id: typedLesson.unit_id,
      videoId,
      unit: typedUnit
        ? {
            id: typedUnit.id,
            name: typedUnit.name,
            grade_id: typedUnit.grade_id,
          }
        : null,
      prevLesson: prevItem
        ? {
            id: prevItem.id,
            title: prevItem.title,
            isYouTube: isYouTubeUrl(prevItem.drive_url),
          }
        : null,
      nextLesson: nextItem
        ? {
            id: nextItem.id,
            title: nextItem.title,
            isYouTube: isYouTubeUrl(nextItem.drive_url),
          }
        : null,
    })
  } catch (err) {
    console.error('Unexpected error fetching lesson:', err)
    return jsonError('Internal server error', 500)
  }
}
