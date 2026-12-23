import { NextRequest, NextResponse } from 'next/server'
import { adminSupabase } from '@/lib/supabase/admin'
import { requireAdmin, jsonError } from '@/lib/auth/authorization'
import {
  SeasonalEffectKey,
  SeasonalIntensity,
  VALID_SEASONAL_EFFECTS,
  VALID_SEASONAL_INTENSITIES,
} from '@/lib/types/seasonal-effect'

export async function PUT(request: NextRequest) {
  const auth = await requireAdmin(request)
  if ('errorResponse' in auth) {
    return auth.errorResponse
  }

  try {
    const body = (await request.json()) as {
      active_effect?: string
      intensity?: string
    }

    const effect = body.active_effect as SeasonalEffectKey
    const intensity = (body.intensity || 'medium') as SeasonalIntensity

    if (!VALID_SEASONAL_EFFECTS.includes(effect)) {
      return jsonError('Invalid seasonal effect preset', 400)
    }

    if (!VALID_SEASONAL_INTENSITIES.includes(intensity)) {
      return jsonError('Invalid intensity level', 400)
    }

    const { data, error } = await adminSupabase
      .from('seasonal_settings')
      .upsert(
        {
          id: 1,
          active_effect: effect,
          intensity,
          updated_by: auth.user.id,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      )
      .select('active_effect, intensity, updated_at')
      .single()

    if (error) {
      console.error('Error updating seasonal_settings:', error)
      return jsonError(error.message || 'Failed to update seasonal effect', 500)
    }

    return NextResponse.json(data)
  } catch (err) {
    console.error('Unexpected error in PUT /api/admin/seasonal-effect:', err)
    return jsonError('Invalid request body or server error', 400)
  }
}
