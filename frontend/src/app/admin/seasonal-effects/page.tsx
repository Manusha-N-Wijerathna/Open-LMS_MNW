'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  SunSnow,
  Snowflake,
  Flower2,
  Leaf,
  Ban,
  CheckCircle2,
  AlertCircle,
  Menu,
  Eye,
  Save,
  PartyPopper,
  Heart,
} from 'lucide-react'
import { supabase } from '@/lib/supabase'
import api from '@/lib/api'
import { AdminSidebar } from '@/components/admin/AdminSidebar'
import {
  SEASONAL_PRESETS,
  SeasonalEffectConfig,
  SeasonalEffectKey,
  SeasonalIntensity,
  VALID_SEASONAL_INTENSITIES,
} from '@/lib/types/seasonal-effect'

interface AdminProfile {
  id: string
  full_name: string | null
  role: string
}

const PRESET_ICONS: Record<SeasonalEffectKey, React.ReactNode> = {
  none: <Ban className="w-5 h-5" />,
  snow: <Snowflake className="w-5 h-5" />,
  cherry_blossom: <Flower2 className="w-5 h-5" />,
  autumn_leaves: <Leaf className="w-5 h-5" />,
  sparkles: <SunSnow className="w-5 h-5" />,
  fireworks: <PartyPopper className="w-5 h-5" />,
  hearts: <Heart className="w-5 h-5" />,
}

function dispatchSeasonalUpdate(config: SeasonalEffectConfig) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<SeasonalEffectConfig>('seasonal-effect-updated', { detail: config }))
  }
}

export default function AdminSeasonalEffectsPage() {
  const router = useRouter()
  const [verifying, setVerifying] = useState(true)
  const [adminUser, setAdminUser] = useState<AdminProfile | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(true)

  const [selectedEffect, setSelectedEffect] = useState<SeasonalEffectKey>('none')
  const [selectedIntensity, setSelectedIntensity] = useState<SeasonalIntensity>('medium')
  const [savedConfig, setSavedConfig] = useState<SeasonalEffectConfig>({
    active_effect: 'none',
    intensity: 'medium',
  })
  const [loadingConfig, setLoadingConfig] = useState(true)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type })
    window.setTimeout(() => setToast(null), 4000)
  }, [])

  const fetchConfig = useCallback(async () => {
    setLoadingConfig(true)
    try {
      const res = await api.get('/content/seasonal-effect')
      const cfg: SeasonalEffectConfig = {
        active_effect: res.data?.active_effect || 'none',
        intensity: res.data?.intensity || 'medium',
        updated_at: res.data?.updated_at,
      }
      setSelectedEffect(cfg.active_effect)
      setSelectedIntensity(cfg.intensity)
      setSavedConfig(cfg)
    } catch {
      showToast('Failed to load current seasonal effect settings.', 'error')
    } finally {
      setLoadingConfig(false)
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
          void fetchConfig()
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
  }, [fetchConfig, router])

  const handlePreview = () => {
    dispatchSeasonalUpdate({
      active_effect: selectedEffect,
      intensity: selectedIntensity,
    })
    showToast('Previewing seasonal animation locally. Click "Apply to All Users" to publish.', 'success')
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const res = await api.put('/admin/seasonal-effect', {
        active_effect: selectedEffect,
        intensity: selectedIntensity,
      })
      const nextCfg: SeasonalEffectConfig = {
        active_effect: res.data?.active_effect || selectedEffect,
        intensity: res.data?.intensity || selectedIntensity,
        updated_at: res.data?.updated_at,
      }
      setSavedConfig(nextCfg)
      dispatchSeasonalUpdate(nextCfg)
      showToast('Seasonal animation updated for all users!', 'success')
    } catch (err: unknown) {
      const apiErr = err as { response?: { data?: { detail?: string; error?: string } } }
      showToast(
        apiErr?.response?.data?.detail || apiErr?.response?.data?.error || 'Failed to save seasonal animation.',
        'error'
      )
    } finally {
      setSaving(false)
    }
  }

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

  const activePreset = SEASONAL_PRESETS.find((p) => p.key === savedConfig.active_effect)

  return (
    <div className="h-dvh bg-[#F4F7FA] text-[#112A45] flex relative overflow-hidden">
      <AdminSidebar
        activeTab="seasonal-effects"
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
                <SunSnow className="w-5 h-5 text-[#25B8D9]" />
                <span>Seasonal Animations</span>
              </h1>
              <p className="text-xs text-[#656D75] hidden sm:block">
                Enable a predefined seasonal animation across all pages for every student and visitor
              </p>
            </div>
          </div>

          <div className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#25B8D9]/15 text-[#112A45] border border-[#25B8D9]/30">
            Active: {activePreset?.name || 'None'}
          </div>
        </header>

        <main className="p-4 sm:p-8 max-w-6xl w-full mx-auto space-y-8">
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

          {/* Presets Grid */}
          <section className="bg-white border border-[#E3E8ED] rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#112A45]">
                1. Choose Seasonal Animation
              </h2>
              <p className="text-xs text-[#656D75] mt-0.5">
                Select one of the predefined animations below. Selecting &ldquo;No Seasonal Effect&rdquo; turns it off globally.
              </p>
            </div>

            {loadingConfig ? (
              <div className="py-12 flex flex-col items-center justify-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/graduation.svg" alt="Loading" className="w-16 h-16 object-contain animate-pulse" />
                <p className="text-xs font-bold text-[#112A45] animate-pulse">Loading seasonal settings...</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {SEASONAL_PRESETS.map((preset) => {
                  const isSelected = selectedEffect === preset.key
                  return (
                    <button
                      key={preset.key}
                      type="button"
                      onClick={() => setSelectedEffect(preset.key)}
                      className={`text-left p-5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                        isSelected
                          ? 'border-[#25B8D9] bg-[#25B8D9]/5 shadow-md shadow-[#25B8D9]/10'
                          : 'border-[#E3E8ED] bg-white hover:border-[#25B8D9]/40 hover:bg-[#F4F7FA]/60'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${preset.accentBg} ${preset.accentText}`}>
                          {PRESET_ICONS[preset.key]}
                        </div>
                        <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full ${preset.accentBg} ${preset.accentText}`}>
                          {preset.badge}
                        </span>
                      </div>

                      <div>
                        <h3 className="font-extrabold text-[#112A45] text-sm sm:text-base">
                          {preset.name}
                        </h3>
                        <p className="text-xs text-[#656D75] mt-1 leading-relaxed">
                          {preset.description}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </section>

          {/* Intensity & Publish Controls */}
          <section className="bg-white border border-[#E3E8ED] rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#112A45]">
                2. Particle Density &amp; Publish
              </h2>
              <p className="text-xs text-[#656D75] mt-0.5">
                Adjust how dense the animation looks, preview it right now, or apply it for all LMS users.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              {VALID_SEASONAL_INTENSITIES.map((level) => {
                const active = selectedIntensity === level
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setSelectedIntensity(level)}
                    disabled={selectedEffect === 'none'}
                    className={`px-4 py-2.5 rounded-xl text-xs font-extrabold capitalize border transition cursor-pointer disabled:opacity-40 ${
                      active
                        ? 'bg-[#112A45] text-white border-[#112A45] shadow-sm'
                        : 'bg-[#F4F7FA] text-[#112A45] border-[#E3E8ED] hover:bg-[#E3E8ED]'
                    }`}
                  >
                    {level}
                  </button>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#E3E8ED]">
              <button
                type="button"
                onClick={handlePreview}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#E3E8ED] bg-[#F4F7FA] hover:bg-[#E3E8ED] text-[#112A45] text-xs sm:text-sm font-bold transition cursor-pointer"
              >
                <Eye className="w-4 h-4 text-[#25B8D9]" />
                <span>Preview Locally</span>
              </button>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#112A45] hover:bg-[#1a3c61] disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-md shadow-[#112A45]/20 transition cursor-pointer active:scale-95"
              >
                <Save className="w-4 h-4 text-[#25B8D9]" />
                <span>{saving ? 'Applying...' : 'Apply to All Users'}</span>
              </button>
            </div>
          </section>
        </main>
      </div>
    </div>
  )
}
