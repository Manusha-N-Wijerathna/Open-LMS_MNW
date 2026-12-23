import { NextResponse } from 'next/server'
import { adminSupabase } from '@/lib/supabase/admin'
import {
  SeasonalEffectConfig,
  SeasonalEffectKey,
  SeasonalIntensity,
  VALID_SEASONAL_EFFECTS,
  VALID_SEASONAL_INTENSITIES,
} from '@/lib/types/seasonal-effect'

const DEFAULT_CONFIG: SeasonalEffectConfig = {
  active_effect: 'none',
  intensity: 'medium',
}

export async function GET() {
  try {
    const { data, error } = await adminSupabase
      .from('seasonal_settings')
      .select('active_effect, intensity, updated_at')
      .eq('id', 1)
      .maybeSingle()

    if (error || !data) {
      return NextResponse.json(DEFAULT_CONFIG, {
        headers: { 'Cache-Control': 'no-store' },
      })
    }

    const effect = VALID_SEASONAL_EFFECTS.includes(data.active_effect as SeasonalEffectKey)
      ? (data.active_effect as SeasonalEffectKey)
      : 'none'
    const intensity = VALID_SEASONAL_INTENSITIES.includes(data.intensity as SeasonalIntensity)
      ? (data.intensity as SeasonalIntensity)
      : 'medium'

    return NextResponse.json(
      {
        active_effect: effect,
        intensity,
        updated_at: data.updated_at,
      },
      {
        headers: { 'Cache-Control': 'no-store' },
      }
    )
  } catch {
    return NextResponse.json(DEFAULT_CONFIG, {
      headers: { 'Cache-Control': 'no-store' },
    })
  }
}
