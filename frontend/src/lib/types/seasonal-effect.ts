export type SeasonalEffectKey =
  | 'none'
  | 'snow'
  | 'cherry_blossom'
  | 'autumn_leaves'
  | 'sparkles'
  | 'fireworks'
  | 'hearts'

export type SeasonalIntensity = 'subtle' | 'medium' | 'heavy'

export interface SeasonalEffectConfig {
  active_effect: SeasonalEffectKey
  intensity: SeasonalIntensity
  updated_at?: string
}

export interface SeasonalPresetInfo {
  key: SeasonalEffectKey
  name: string
  description: string
  badge: string
  accentBg: string
  accentText: string
}

export const VALID_SEASONAL_EFFECTS: SeasonalEffectKey[] = [
  'none',
  'snow',
  'cherry_blossom',
  'autumn_leaves',
  'sparkles',
  'fireworks',
  'hearts',
]

export const VALID_SEASONAL_INTENSITIES: SeasonalIntensity[] = [
  'subtle',
  'medium',
  'heavy',
]

export const SEASONAL_PRESETS: SeasonalPresetInfo[] = [
  {
    key: 'none',
    name: 'No Seasonal Effect',
    description: 'Standard clean Arctic background with no seasonal particles.',
    badge: 'Default',
    accentBg: 'bg-slate-100',
    accentText: 'text-slate-700',
  },
  {
    key: 'snow',
    name: 'Winter Snowfall',
    description: 'Soft drifting snowflakes across every page for winter & holiday seasons.',
    badge: 'Winter',
    accentBg: 'bg-sky-100',
    accentText: 'text-sky-700',
  },
  {
    key: 'cherry_blossom',
    name: 'Cherry Blossoms',
    description: 'Gentle pink sakura petals floating across the screen for spring.',
    badge: 'Spring',
    accentBg: 'bg-pink-100',
    accentText: 'text-pink-700',
  },
  {
    key: 'autumn_leaves',
    name: 'Autumn Leaves',
    description: 'Warm golden and amber leaves swaying softly downward.',
    badge: 'Autumn',
    accentBg: 'bg-amber-100',
    accentText: 'text-amber-800',
  },
  {
    key: 'sparkles',
    name: 'Festive Sparkles',
    description: 'Celebratory golden & cyan twinkling particles for New Year and events.',
    badge: 'Celebration',
    accentBg: 'bg-cyan-100',
    accentText: 'text-cyan-800',
  },
  {
    key: 'fireworks',
    name: 'Fireworks',
    description: 'Colorful launching rockets and bursting fireworks with fading trails.',
    badge: 'Celebration',
    accentBg: 'bg-violet-100',
    accentText: 'text-violet-700',
  },
  {
    key: 'hearts',
    name: 'Valentine Hearts',
    description: 'Soft rose and crimson hearts drifting smoothly downward for Valentine’s Day.',
    badge: 'Valentine',
    accentBg: 'bg-rose-100',
    accentText: 'text-rose-600',
  },
]
