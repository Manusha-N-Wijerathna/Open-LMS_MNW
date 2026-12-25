'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  ShieldAlert,
  EyeOff,
  AlertCircle,
  Captions,
  CaptionsOff,
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { useFullscreen } from '@/hooks/useFullscreen'
import { useDevToolsDetect } from '@/hooks/useDevToolsDetect'

interface YTPlayerStateEvent {
  data: number
}

interface YTPlayerOptions {
  host?: string
  width?: string | number
  height?: string | number
  videoId: string
  playerVars?: {
    controls?: 0 | 1
    disablekb?: 0 | 1
    rel?: 0 | 1
    modestbranding?: 0 | 1
    playsinline?: 0 | 1
    iv_load_policy?: 1 | 3
    cc_load_policy?: 0 | 1
    fs?: 0 | 1
    origin?: string
  }
  events?: {
    onReady?: () => void
    onStateChange?: (event: YTPlayerStateEvent) => void
    onPlaybackQualityChange?: (event: { data: string }) => void
    onError?: (event: YTPlayerStateEvent) => void
  }
}

interface YTPlayer {
  playVideo: () => void
  pauseVideo: () => void
  seekTo: (seconds: number, allowSeekAhead: boolean) => void
  getCurrentTime: () => number
  getDuration: () => number
  getVideoLoadedFraction?: () => number
  mute: () => void
  unMute: () => void
  isMuted: () => boolean
  setVolume: (volume: number) => void
  getVolume: () => number
  setPlaybackRate: (rate: number) => void
  getAvailablePlaybackRates: () => number[]
  getPlaybackQuality?: () => string
  setPlaybackQuality?: (suggestedQuality: string) => void
  getAvailableQualityLevels?: () => string[]
  loadModule?: (moduleName: string) => void
  unloadModule?: (moduleName: string) => void
  getOption?: (moduleName: string, option: string) => unknown
  setOption?: (moduleName: string, option: string, value: unknown) => void
  destroy: () => void
}

interface YTNamespace {
  Player: new (element: HTMLElement | string, options: YTPlayerOptions) => YTPlayer
  PlayerState?: {
    ENDED: number
    PLAYING: number
    PAUSED: number
    BUFFERING: number
  }
}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

const WATERMARK_POSITIONS = [
  'top-4 left-4',
  'top-4 right-4',
  'bottom-20 left-4',
  'bottom-20 right-4',
  'top-1/3 left-1/4',
  'top-1/2 right-1/4',
]

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2]

const QUALITY_LABELS: Record<string, string> = {
  auto: 'Auto',
  highres: '4K+',
  hd2160: '2160p',
  hd1440: '1440p',
  hd1080: '1080p',
  hd720: '720p',
  large: '480p',
  medium: '360p',
  small: '240p',
  tiny: '144p',
}

const DEFAULT_QUALITIES = ['auto', 'hd1080', 'hd720', 'large', 'medium', 'small']

function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return '0:00'
  const secs = Math.floor(totalSeconds)
  const hrs = Math.floor(secs / 3600)
  const mins = Math.floor((secs % 3600) / 60)
  const rem = secs % 60
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`
  }
  return `${mins}:${String(rem).padStart(2, '0')}`
}

let ytApiLoadPromise: Promise<void> | null = null

function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (window.YT?.Player) return Promise.resolve()
  if (ytApiLoadPromise) return ytApiLoadPromise

  ytApiLoadPromise = new Promise<void>((resolve) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      resolve()
    }

    const existingCallback = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      if (existingCallback) existingCallback()
      finish()
    }

    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const script = document.createElement('script')
      script.src = 'https://www.youtube.com/iframe_api'
      script.async = true
      document.head.appendChild(script)
    }

    const pollId = window.setInterval(() => {
      if (window.YT?.Player) {
        window.clearInterval(pollId)
        finish()
      }
    }, 100)

    window.setTimeout(() => {
      window.clearInterval(pollId)
      finish()
    }, 10000)
  })

  return ytApiLoadPromise
}

interface SecureVideoPlayerProps {
  videoId: string
  title: string
}

export function SecureVideoPlayer({ videoId, title }: SecureVideoPlayerProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const playerHostRef = useRef<HTMLDivElement | null>(null)
  const playerRef = useRef<YTPlayer | null>(null)
  const hideControlsTimerRef = useRef<number | null>(null)
  const lastTapRef = useRef<number>(0)

  const { user, profile } = useAuthStore()
  const { isFullscreen, isPseudoFullscreen, toggleFullscreen } = useFullscreen(wrapperRef)
  const devToolsOpen = useDevToolsDetect(true)

  const [playerReady, setPlayerReady] = useState(false)
  const [playerError, setPlayerError] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isBuffering, setIsBuffering] = useState(false)
  const [isPrebuffering, setIsPrebuffering] = useState(false)
  const prebufferingRef = useRef(false)
  const prebufferTimeoutRef = useRef<number | null>(null)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [isMuted, setIsMuted] = useState(false)
  const [volume, setVolume] = useState(100)
  const [playbackRate, setPlaybackRate] = useState(1)
  const [quality, setQuality] = useState<string>('auto')
  const [availableQualities, setAvailableQualities] = useState<string[]>(DEFAULT_QUALITIES)
  const [captionsEnabled, setCaptionsEnabled] = useState(false)
  const [controlsVisible, setControlsVisible] = useState(true)
  const [tabHidden, setTabHidden] = useState(false)
  const [watermarkIdx, setWatermarkIdx] = useState(0)

  const studentName = profile?.full_name || user?.email?.split('@')[0] || 'Student'
  const studentEmail = profile?.email || user?.email || ''

  const scheduleHideControls = useCallback(
    (playing: boolean) => {
      if (hideControlsTimerRef.current !== null) {
        window.clearTimeout(hideControlsTimerRef.current)
        hideControlsTimerRef.current = null
      }
      if (!playing) {
        setControlsVisible(true)
        return
      }
      hideControlsTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false)
      }, 3000)
    },
    []
  )

  const revealControls = useCallback(() => {
    setControlsVisible(true)
    scheduleHideControls(isPlaying)
  }, [isPlaying, scheduleHideControls])

  // Initialize YouTube IFrame Player API
  useEffect(() => {
    let active = true
    let readyTimeoutId: number | null = null

    const initPlayer = async () => {
      await loadYouTubeIframeApi()
      if (!active || !playerHostRef.current) return
      if (!window.YT?.Player) {
        setPlayerError('Unable to load the video player. Please check your connection and refresh.')
        return
      }

      // Clear any previous mount node
      playerHostRef.current.innerHTML = ''
      const targetDiv = document.createElement('div')
      targetDiv.className = 'w-full h-full'
      playerHostRef.current.appendChild(targetDiv)

      readyTimeoutId = window.setTimeout(() => {
        if (active) {
          setPlayerReady(true)
        }
      }, 6000)

      playerRef.current = new window.YT.Player(targetDiv, {
        host: 'https://www.youtube-nocookie.com',
        width: '100%',
        height: '100%',
        videoId,
        playerVars: {
          controls: 0,
          disablekb: 1,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          iv_load_policy: 3,
          cc_load_policy: 0,
          fs: 0,
          origin: typeof window !== 'undefined' ? window.location.origin : undefined,
        },
        events: {
          onReady: () => {
            if (!active || !playerRef.current) return
            if (readyTimeoutId !== null) {
              window.clearTimeout(readyTimeoutId)
              readyTimeoutId = null
            }
            setPlayerReady(true)
            setPlayerError(null)
            const total = playerRef.current.getDuration()
            if (Number.isFinite(total) && total > 0) {
              setDuration(total)
            }
            const levels = playerRef.current.getAvailableQualityLevels?.()
            if (Array.isArray(levels) && levels.length > 0) {
              const filtered = levels.filter((q) => q in QUALITY_LABELS)
              if (filtered.length > 0) {
                setAvailableQualities(filtered.includes('auto') ? filtered : ['auto', ...filtered])
              }
            }

            // Pre-fetch initial video segment silently (muted) so playback starts smoothly on mobile
            prebufferingRef.current = true
            setIsPrebuffering(true)
            try {
              playerRef.current.mute()
              playerRef.current.playVideo()
            } catch {
              prebufferingRef.current = false
              setIsPrebuffering(false)
            }

            prebufferTimeoutRef.current = window.setTimeout(() => {
              if (!active || !prebufferingRef.current) return
              prebufferingRef.current = false
              setIsPrebuffering(false)
              try {
                playerRef.current?.pauseVideo()
                playerRef.current?.seekTo(0, true)
                playerRef.current?.unMute()
              } catch {
                // Ignore cleanup errors
              }
            }, 2500)
          },
          onStateChange: (event) => {
            if (!active || !playerRef.current) return
            const state = event.data

            // Finish silent pre-buffer as soon as the first frames are ready
            if (prebufferingRef.current) {
              const loaded = playerRef.current.getVideoLoadedFraction?.() ?? 0
              if (state === 1 || loaded > 0.02) {
                prebufferingRef.current = false
                setIsPrebuffering(false)
                setIsBuffering(false)
                if (prebufferTimeoutRef.current !== null) {
                  window.clearTimeout(prebufferTimeoutRef.current)
                  prebufferTimeoutRef.current = null
                }
                try {
                  playerRef.current.pauseVideo()
                  playerRef.current.seekTo(0, true)
                  playerRef.current.unMute()
                } catch {
                  // Ignore
                }
                setIsPlaying(false)
                setControlsVisible(true)
              }
              return
            }

            // 1 = PLAYING, 2 = PAUSED, 0 = ENDED, 3 = BUFFERING
            if (state === 3) {
              setIsBuffering(true)
              return
            }
            setIsBuffering(false)
            const playing = state === 1
            setIsPlaying(playing)
            scheduleHideControls(playing)
            const total = playerRef.current.getDuration()
            if (Number.isFinite(total) && total > 0) {
              setDuration(total)
            }
            if (playing) {
              const levels = playerRef.current.getAvailableQualityLevels?.()
              if (Array.isArray(levels) && levels.length > 0) {
                const filtered = levels.filter((q) => q in QUALITY_LABELS)
                if (filtered.length > 0) {
                  setAvailableQualities(filtered.includes('auto') ? filtered : ['auto', ...filtered])
                }
              }
            }
          },
          onPlaybackQualityChange: (event) => {
            if (!active) return
            if (event?.data && event.data in QUALITY_LABELS) {
              setQuality(event.data)
            }
          },
          onError: () => {
            if (!active) return
            setPlayerError('This video is unavailable or has been removed.')
            setIsPlaying(false)
          },
        },
      })
    }

    void initPlayer()

    return () => {
      active = false
      if (readyTimeoutId !== null) {
        window.clearTimeout(readyTimeoutId)
      }
      if (prebufferTimeoutRef.current !== null) {
        window.clearTimeout(prebufferTimeoutRef.current)
      }
      if (hideControlsTimerRef.current !== null) {
        window.clearTimeout(hideControlsTimerRef.current)
      }
      if (playerRef.current) {
        try {
          playerRef.current.destroy()
        } catch {
          // Ignore destroy errors
        }
        playerRef.current = null
      }
    }
  }, [scheduleHideControls, videoId])

  // Poll current playback time while playing
  useEffect(() => {
    if (!playerReady || !isPlaying) return
    const intervalId = window.setInterval(() => {
      if (!playerRef.current) return
      try {
        setCurrentTime(playerRef.current.getCurrentTime())
        const total = playerRef.current.getDuration()
        if (Number.isFinite(total) && total > 0) {
          setDuration(total)
        }
      } catch {
        // Ignore polling error if player destroyed
      }
    }, 500)

    return () => window.clearInterval(intervalId)
  }, [isPlaying, playerReady])

  // Pause & blur when DevTools heuristic triggers
  useEffect(() => {
    if (devToolsOpen && playerRef.current) {
      try {
        playerRef.current.pauseVideo()
      } catch {
        // Ignore
      }
    }
  }, [devToolsOpen])

  // Pause & blur when browser tab is hidden
  useEffect(() => {
    const handleVisibilityChange = () => {
      const hidden = document.hidden
      setTabHidden(hidden)
      if (hidden && playerRef.current) {
        try {
          playerRef.current.pauseVideo()
        } catch {
          // Ignore
        }
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  // Rotate watermark position every 12 seconds
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      setWatermarkIdx((prev) => (prev + 1) % WATERMARK_POSITIONS.length)
    }, 12000)
    return () => window.clearInterval(intervalId)
  }, [])

  const togglePlay = useCallback(() => {
    if (!playerRef.current || !playerReady || devToolsOpen || tabHidden) return
    if (isPlaying) {
      playerRef.current.pauseVideo()
    } else {
      playerRef.current.playVideo()
    }
    revealControls()
  }, [devToolsOpen, isPlaying, playerReady, revealControls, tabHidden])

  const handleOverlayTap = () => {
    const now = Date.now()
    if (now - lastTapRef.current < 280) {
      lastTapRef.current = 0
      void toggleFullscreen()
      revealControls()
      return
    }
    lastTapRef.current = now
    togglePlay()
  }

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = parseFloat(e.target.value)
    setCurrentTime(nextTime)
    if (playerRef.current) {
      playerRef.current.seekTo(nextTime, true)
    }
    revealControls()
  }

  const handleToggleMute = () => {
    if (!playerRef.current) return
    if (isMuted) {
      playerRef.current.unMute()
      setIsMuted(false)
      if (volume === 0) {
        playerRef.current.setVolume(80)
        setVolume(80)
      }
    } else {
      playerRef.current.mute()
      setIsMuted(true)
    }
    revealControls()
  }

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVol = parseInt(e.target.value, 10)
    setVolume(nextVol)
    if (playerRef.current) {
      playerRef.current.setVolume(nextVol)
      if (nextVol === 0) {
        playerRef.current.mute()
        setIsMuted(true)
      } else if (isMuted) {
        playerRef.current.unMute()
        setIsMuted(false)
      }
    }
    revealControls()
  }

  const handleSpeedChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextRate = parseFloat(e.target.value)
    setPlaybackRate(nextRate)
    if (playerRef.current) {
      playerRef.current.setPlaybackRate(nextRate)
    }
    revealControls()
  }

  const handleQualityChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const nextQuality = e.target.value
    setQuality(nextQuality)
    if (playerRef.current) {
      const target = nextQuality === 'auto' ? 'default' : nextQuality
      playerRef.current.setPlaybackQuality?.(target)
      if (isPlaying) {
        const current = playerRef.current.getCurrentTime()
        if (Number.isFinite(current) && current > 0) {
          playerRef.current.seekTo(current, true)
        }
      }
    }
    revealControls()
  }

  const handleToggleCaptions = () => {
    const next = !captionsEnabled
    setCaptionsEnabled(next)
    if (playerRef.current) {
      try {
        if (next) {
          playerRef.current.loadModule?.('captions')
          const tracks = playerRef.current.getOption?.('captions', 'tracklist')
          if (Array.isArray(tracks) && tracks.length > 0) {
            playerRef.current.setOption?.('captions', 'track', tracks[0])
          } else {
            playerRef.current.setOption?.('captions', 'track', { languageCode: 'en' })
          }
        } else {
          playerRef.current.setOption?.('captions', 'track', {})
          playerRef.current.unloadModule?.('captions')
        }
      } catch {
        // Ignore if video has no caption tracks
      }
    }
    revealControls()
  }

  const isBlurred = devToolsOpen || tabHidden

  return (
    <div
      ref={wrapperRef}
      data-no-reveal="true"
      draggable={false}
      onMouseMove={revealControls}
      onTouchStart={revealControls}
      style={{
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
      }}
      className={`relative w-full bg-black overflow-hidden select-none ${
        isPseudoFullscreen
          ? 'fixed inset-0 z-50 w-screen h-dvh rounded-none'
          : isFullscreen
            ? 'w-screen h-dvh rounded-none'
            : 'aspect-video rounded-none sm:rounded-3xl sm:border border-[#E3E8ED] dark:border-slate-800 shadow-2xl shadow-[#112A45]/15'
      }`}
    >
      {/* YouTube IFrame Mount Target */}
      <div
        ref={playerHostRef}
        aria-label={title}
        className={`w-full h-full pointer-events-none [&_iframe]:w-full [&_iframe]:h-full [&_iframe]:block ${
          isBlurred ? 'blur-2xl scale-105 opacity-20' : ''
        }`}
      />

      {/* Transparent Click-Capture Overlay (blocks clicks from reaching YouTube branding/links) */}
      <div
        role="button"
        tabIndex={0}
        aria-label={isPlaying ? 'Pause video' : 'Play video'}
        onClick={handleOverlayTap}
        onKeyDown={(e) => {
          if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault()
            togglePlay()
          }
        }}
        className="absolute inset-0 z-10 cursor-pointer"
      />

      {/* Moving Student Trace Watermark (no backdrop-blur to avoid mobile video frame readbacks) */}
      {studentEmail && !playerError && (
        <div
          aria-hidden="true"
          className={`absolute z-20 pointer-events-none select-none transition-all duration-700 ${WATERMARK_POSITIONS[watermarkIdx]}`}
        >
          <div className="px-2.5 py-1 rounded-lg bg-black/35 text-white/50 text-[10px] sm:text-xs font-mono tracking-wide leading-tight">
            <p className="font-semibold">{studentName}</p>
            <p>{studentEmail}</p>
          </div>
        </div>
      )}

      {/* Loading / Pre-buffering / Buffering Indicator */}
      {(!playerReady || isPrebuffering || isBuffering) && !playerError && (
        <div className="absolute inset-0 z-20 bg-[#112A45]/70 flex flex-col items-center justify-center gap-3 pointer-events-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/graduation.svg"
            alt="Loading player"
            className="w-12 h-12 sm:w-14 sm:h-14 object-contain animate-pulse"
          />
          <p className="text-xs font-bold text-white/90 animate-pulse">
            {!playerReady
              ? 'Preparing secure player...'
              : isPrebuffering
                ? 'Pre-loading video for smooth playback...'
                : 'Buffering video...'}
          </p>
        </div>
      )}

      {/* Center Play Button Overlay When Ready & Paused */}
      {playerReady && !isPrebuffering && !isBuffering && !isPlaying && !isBlurred && !playerError && (
        <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#112A45]/90 border-2 border-[#25B8D9] text-[#25B8D9] flex items-center justify-center shadow-2xl">
            <Play className="w-7 h-7 sm:w-9 sm:h-9 ml-1" />
          </div>
        </div>
      )}

      {/* Video Removed / Error Overlay */}
      {playerError && (
        <div className="absolute inset-0 z-30 bg-[#112A45] text-white flex flex-col items-center justify-center p-6 text-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-300 flex items-center justify-center border border-rose-400/30">
            <AlertCircle className="w-6 h-6" />
          </div>
          <p className="text-sm sm:text-base font-bold">{playerError}</p>
          <p className="text-xs text-white/70 max-w-sm">
            Please refresh the page or contact your instructor if this issue continues.
          </p>
        </div>
      )}

      {/* DevTools Detected Blur Overlay */}
      {devToolsOpen && (
        <div className="absolute inset-0 z-30 bg-[#112A45]/90 backdrop-blur-xl text-white flex flex-col items-center justify-center p-6 text-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-300 flex items-center justify-center border border-amber-400/30">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h3 className="text-base sm:text-lg font-extrabold">
            Close developer tools to continue watching.
          </h3>
          <p className="text-xs text-white/75 max-w-sm">
            Playback is paused while browser developer tools are open.
          </p>
        </div>
      )}

      {/* Tab Hidden Blur Overlay */}
      {!devToolsOpen && tabHidden && (
        <div className="absolute inset-0 z-30 bg-[#112A45]/90 backdrop-blur-xl text-white flex flex-col items-center justify-center p-6 text-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-[#25B8D9]/20 text-[#25B8D9] flex items-center justify-center border border-[#25B8D9]/30">
            <EyeOff className="w-6 h-6" />
          </div>
          <h3 className="text-base sm:text-lg font-extrabold">Playback Paused</h3>
          <p className="text-xs text-white/75">Return to this tab to resume watching.</p>
        </div>
      )}

      {/* Custom Controls Bar */}
      {!playerError && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/65 to-transparent px-1.5 sm:px-5 pt-7 pb-2 sm:pb-3 transition-opacity duration-300 ${
            controlsVisible || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          {/* Seek Bar */}
          <div className="flex items-center gap-2 mb-1 px-1 sm:px-0">
            <input
              type="range"
              aria-label="Seek video"
              min={0}
              max={duration > 0 ? duration : 100}
              step={0.5}
              value={Math.min(currentTime, duration > 0 ? duration : 100)}
              onChange={handleSeek}
              className="w-full h-2 accent-[#25B8D9] cursor-pointer rounded-lg"
            />
          </div>

          {/* Control Buttons Row */}
          <div className="flex items-center justify-between gap-1 sm:gap-2 text-white">
            <div className="flex items-center gap-0.5 sm:gap-2 min-w-0">
              {/* Play / Pause */}
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-white/15 transition cursor-pointer shrink-0"
              >
                {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
              </button>

              {/* Time Display */}
              <span className="text-[10px] sm:text-xs font-mono tabular-nums text-white/90 whitespace-nowrap px-0.5 sm:px-1">
                {formatTime(currentTime)}/{formatTime(duration)}
              </span>

              {/* Mute & Volume */}
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={isMuted ? 'Unmute' : 'Mute'}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-white/15 transition cursor-pointer shrink-0"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-4 h-4 sm:w-5 sm:h-5 text-rose-300" />
                ) : (
                  <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />
                )}
              </button>

              <input
                type="range"
                aria-label="Volume"
                min={0}
                max={100}
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="hidden md:block w-20 h-1.5 accent-[#25B8D9] cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              {/* Captions Toggle */}
              <button
                type="button"
                onClick={handleToggleCaptions}
                aria-label={captionsEnabled ? 'Turn captions off' : 'Turn captions on'}
                aria-pressed={captionsEnabled}
                title={captionsEnabled ? 'Captions On' : 'Captions Off'}
                className={`min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl border transition cursor-pointer ${
                  captionsEnabled
                    ? 'bg-[#25B8D9]/25 text-[#25B8D9] border-[#25B8D9]/50'
                    : 'bg-white/10 hover:bg-white/20 text-white border-white/15'
                }`}
              >
                {captionsEnabled ? (
                  <Captions className="w-4 h-4 sm:w-5 sm:h-5" />
                ) : (
                  <CaptionsOff className="w-4 h-4 sm:w-5 sm:h-5" />
                )}
              </button>

              {/* Video Quality */}
              <select
                aria-label="Video quality"
                value={quality}
                onChange={handleQualityChange}
                className="min-h-[44px] px-1.5 sm:px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] sm:text-xs font-bold border border-white/15 focus:outline-none cursor-pointer"
              >
                {availableQualities.map((q) => (
                  <option key={q} value={q} className="bg-[#112A45] text-white">
                    {QUALITY_LABELS[q] || q}
                  </option>
                ))}
              </select>

              {/* Playback Speed */}
              <select
                aria-label="Playback speed"
                value={playbackRate}
                onChange={handleSpeedChange}
                className="min-h-[44px] px-1.5 sm:px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] sm:text-xs font-bold border border-white/15 focus:outline-none cursor-pointer"
              >
                {PLAYBACK_RATES.map((rate) => (
                  <option key={rate} value={rate} className="bg-[#112A45] text-white">
                    {rate}x
                  </option>
                ))}
              </select>

              {/* Fullscreen Toggle */}
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-white/15 transition cursor-pointer"
              >
                {isFullscreen ? (
                  <Minimize className="w-5 h-5" />
                ) : (
                  <Maximize className="w-5 h-5" />
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
