import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Logo from './Logo.jsx';
import { useData } from '../DataContext.jsx';

const SOUND_PREF_KEY = 'mm_intro_sound';
const AUDIO_SRC = '/audio/cinematic-intro.mp3';
const TARGET_VOLUME = 0.82;
const EASE_CINEMATIC = [0.22, 1, 0.36, 1];

// Reset automatically on every real browser page load / refresh; persists across internal SPA navigation only.
let completedThisPageLoad = false;

// Scene 2: Deep ambient stage dust motes
const AMBIENT_MOTES = [
  { top: '20%', left: '18%', size: 'h-1 w-1', tone: 'bg-cyan/65', dx: 12, dy: -20, delay: 0.25 },
  { top: '26%', left: '80%', size: 'h-1.5 w-1.5', tone: 'bg-[#D6B36A]/65', dx: -14, dy: -24, delay: 0.4 },
  { top: '72%', left: '22%', size: 'h-1.5 w-1.5', tone: 'bg-electric/60', dx: 16, dy: -18, delay: 0.3 },
  { top: '75%', left: '78%', size: 'h-1 w-1', tone: 'bg-white/55', dx: -12, dy: -16, delay: 0.55 },
  { top: '46%', left: '13%', size: 'h-1 w-1', tone: 'bg-neon/65', dx: 10, dy: -14, delay: 0.45 },
  { top: '44%', left: '87%', size: 'h-1 w-1', tone: 'bg-cyan/55', dx: -12, dy: -18, delay: 0.35 },
  { top: '14%', left: '52%', size: 'h-1 w-1', tone: 'bg-[#F2DCA8]/60', dx: 6, dy: -14, delay: 0.2 },
  { top: '84%', left: '49%', size: 'h-1 w-1', tone: 'bg-softwhite/45', dx: -8, dy: -16, delay: 0.65 },
];

// Scene 4 & 6: Luxurious golden glitter & shimmer sparkles radiating symmetrically around center logo
const LOGO_GLITTER = [
  { x: -112, y: -64, dx: -18, dy: -16, size: 11, delay: 1.15, dur: 2.0, mobile: true },
  { x: 118, y: -58, dx: 20, dy: -14, size: 12, delay: 1.22, dur: 2.1, mobile: true },
  { x: -128, y: 12, dx: -22, dy: -6, size: 9, delay: 1.32, dur: 1.9, mobile: true },
  { x: 130, y: 18, dx: 20, dy: -8, size: 10, delay: 1.38, dur: 2.0, mobile: true },
  { x: -96, y: 74, dx: -16, dy: 12, size: 11, delay: 1.28, dur: 2.1, mobile: true },
  { x: 104, y: 72, dx: 16, dy: 14, size: 10, delay: 1.44, dur: 1.95, mobile: true },
  { x: -48, y: -86, dx: -8, dy: -18, size: 9, delay: 1.5, dur: 1.85, mobile: true },
  { x: 52, y: -84, dx: 10, dy: -18, size: 10, delay: 1.2, dur: 2.15, mobile: true },
  { x: 0, y: -92, dx: 0, dy: -20, size: 12, delay: 1.56, dur: 1.9, mobile: false },
  { x: -146, y: -30, dx: -22, dy: -10, size: 8, delay: 1.4, dur: 2.05, mobile: false },
  { x: 148, y: -24, dx: 24, dy: -12, size: 8, delay: 1.48, dur: 2.0, mobile: false },
  { x: -142, y: 48, dx: -20, dy: 10, size: 9, delay: 1.62, dur: 1.85, mobile: false },
  { x: 144, y: 50, dx: 20, dy: 12, size: 9, delay: 1.35, dur: 2.1, mobile: false },
  { x: -58, y: 88, dx: -10, dy: 16, size: 8, delay: 1.58, dur: 1.9, mobile: false },
  { x: 64, y: 86, dx: 12, dy: 16, size: 9, delay: 1.66, dur: 1.85, mobile: false },
  { x: -82, y: -78, dx: -14, dy: -14, size: 7, delay: 1.72, dur: 1.8, mobile: false },
  { x: 84, y: -76, dx: 14, dy: -14, size: 7, delay: 1.76, dur: 1.8, mobile: false },
];

// Fine golden dust particles hovering delicately near logo edges
const GOLDEN_DUST = [
  { x: -72, y: -44, dx: -10, dy: -14, delay: 1.18, mobile: true },
  { x: 76, y: -42, dx: 12, dy: -12, delay: 1.26, mobile: true },
  { x: -88, y: 34, dx: -12, dy: 8, delay: 1.42, mobile: true },
  { x: 90, y: 38, dx: 12, dy: 8, delay: 1.52, mobile: true },
  { x: 0, y: 78, dx: 4, dy: 14, delay: 1.6, mobile: false },
  { x: -34, y: -74, dx: -6, dy: -12, delay: 1.36, mobile: false },
  { x: 38, y: -72, dx: 6, dy: -12, delay: 1.68, mobile: false },
  { x: -116, y: -4, dx: -16, dy: -6, delay: 1.5, mobile: false },
];

function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function readSoundEnabled() {
  if (typeof window === 'undefined') return true;
  try {
    return localStorage.getItem(SOUND_PREF_KEY) !== 'off';
  } catch {
    return true;
  }
}

function writeSoundEnabled(enabled) {
  try {
    localStorage.setItem(SOUND_PREF_KEY, enabled ? 'on' : 'off');
  } catch {
    /* localStorage unavailable */
  }
}

function SoundIcon({ enabled }) {
  if (!enabled) {
    return (
      <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M2.5 6.2H5l3.5-3v9.6L5 9.8H2.5V6.2Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M11 6l3 4M14 6l-3 4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2.5 6.2H5l3.5-3v9.6L5 9.8H2.5V6.2Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M11 5.6a3.4 3.4 0 0 1 0 4.8M12.9 3.8a6 6 0 0 1 0 8.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/** 4-point luxury gold sparkle SVG glyph referencing shared gradient #mm-gold-sparkle */
function SparkleStar({ size }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 0L14.4 9.6L24 12L14.4 14.4L12 24L9.6 14.4L0 12L9.6 9.6L12 0Z"
        fill="url(#mm-gold-sparkle)"
      />
    </svg>
  );
}

export default function CinematicIntro({ active = true }) {
  const { config } = useData();
  const [reducedMotion] = useState(() => prefersReducedMotion());
  const [visible, setVisible] = useState(() => (active && !completedThisPageLoad));
  const [soundEnabled, setSoundEnabled] = useState(() => readSoundEnabled());
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [isMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 768 : false));

  const audioRef = useRef(null);
  const fadeRafRef = useRef(0);
  const startTimeRef = useRef(0);
  const closingRef = useRef(false);

  const glitterList = useMemo(
    () => (isMobile ? LOGO_GLITTER.filter((g) => g.mobile) : LOGO_GLITTER),
    [isMobile]
  );
  const dustList = useMemo(
    () => (isMobile ? GOLDEN_DUST.filter((d) => d.mobile) : GOLDEN_DUST),
    [isMobile]
  );
  const ambientMotes = useMemo(
    () => (isMobile ? AMBIENT_MOTES.slice(0, 5) : AMBIENT_MOTES),
    [isMobile]
  );

  const releaseAudio = useCallback(() => {
    if (fadeRafRef.current) {
      cancelAnimationFrame(fadeRafRef.current);
      fadeRafRef.current = 0;
    }
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    audioRef.current = null;
  }, []);

  const fadeOutAndRelease = useCallback(
    (durationMs) => {
      const audio = audioRef.current;
      if (!audio || audio.paused) {
        releaseAudio();
        return;
      }
      if (fadeRafRef.current) cancelAnimationFrame(fadeRafRef.current);
      const startVol = audio.volume;
      const startAt = performance.now();

      const step = (now) => {
        const progress = Math.min(1, Math.max(0, (now - startAt) / Math.max(60, durationMs)));
        if (!audioRef.current) return;
        audioRef.current.volume = Math.min(1, Math.max(0, startVol * (1 - progress)));
        if (progress < 1) {
          fadeRafRef.current = requestAnimationFrame(step);
        } else {
          releaseAudio();
        }
      };
      fadeRafRef.current = requestAnimationFrame(step);
    },
    [releaseAudio]
  );

  const ensureAudio = useCallback(() => {
    if (audioRef.current) return audioRef.current;
    const audio = new Audio(AUDIO_SRC);
    audio.preload = 'auto';
    audio.loop = false;
    audio.volume = TARGET_VOLUME;
    audioRef.current = audio;
    return audio;
  }, []);

  const playSynced = useCallback(() => {
    if (closingRef.current || reducedMotion) return Promise.resolve(false);
    const audio = ensureAudio();
    const rawElapsed = Math.max(0, (performance.now() - startTimeRef.current) / 1000);
    if (rawElapsed >= 4.75) return Promise.resolve(false);
    const targetSec = rawElapsed < 0.15 ? 0 : rawElapsed;

    const seek = () => {
      try {
        if (Number.isFinite(audio.duration) && targetSec < audio.duration) {
          audio.currentTime = targetSec;
        } else if (!Number.isFinite(audio.duration)) {
          audio.currentTime = targetSec;
        }
      } catch {
        /* ignore seek failure prior to metadata */
      }
    };

    if (audio.readyState >= 1) {
      seek();
    } else {
      audio.addEventListener('loadedmetadata', seek, { once: true });
    }

    audio.volume = TARGET_VOLUME;
    return audio
      .play()
      .then(() => {
        if (audioRef.current !== audio || closingRef.current) return false;
        setAutoplayBlocked(false);
        return true;
      })
      .catch(() => {
        if (audioRef.current !== audio || closingRef.current) return false;
        setAutoplayBlocked(true);
        return false;
      });
  }, [ensureAudio, reducedMotion]);

  const dismiss = useCallback(() => {
    completedThisPageLoad = true;
    closingRef.current = true;
    fadeOutAndRelease(220);
    setVisible(false);
  }, [fadeOutAndRelease]);

  const toggleSound = useCallback(
    (e) => {
      e.stopPropagation();
      const next = !soundEnabled;
      writeSoundEnabled(next);
      setSoundEnabled(next);
      if (!next) {
        setAutoplayBlocked(false);
        if (audioRef.current) {
          audioRef.current.pause();
        }
      } else if (visible && !closingRef.current) {
        playSynced();
      }
    },
    [soundEnabled, visible, playSynced]
  );

  const enableSoundFromPrompt = useCallback(
    (e) => {
      e.stopPropagation();
      setAutoplayBlocked(false);
      writeSoundEnabled(true);
      setSoundEnabled(true);
      playSynced();
    },
    [playSynced]
  );

  // Stop audio immediately if route leaves '/' and mark SPA navigation so internal back-nav does not replay
  useEffect(() => {
    if (!active) {
      completedThisPageLoad = true;
      if (visible) {
        closingRef.current = true;
        fadeOutAndRelease(150);
        setVisible(false);
      }
    }
  }, [active, visible, fadeOutAndRelease]);

  useEffect(() => {
    if (!visible) return undefined;
    startTimeRef.current = performance.now();
    closingRef.current = false;

    const holdDurationMs = reducedMotion ? 1500 : 4050;
    const timer = setTimeout(() => {
      completedThisPageLoad = true;
      closingRef.current = true;
      fadeOutAndRelease(reducedMotion ? 200 : 780);
      setVisible(false);
    }, holdDurationMs);

    const onKeyDown = (e) => {
      if (e.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [visible, reducedMotion, dismiss, fadeOutAndRelease]);

  // Synchronized audio attempt + one-shot unlock when autoplay is blocked
  useEffect(() => {
    if (!visible || !soundEnabled || reducedMotion) return undefined;

    let unlocked = false;
    let detachUnlock = () => {};

    const onFirstInteraction = (e) => {
      if (unlocked || closingRef.current) return;
      if (e.target instanceof Element && e.target.closest('[data-intro-control="true"]')) return;
      unlocked = true;
      detachUnlock();
      playSynced();
    };

    playSynced().then((started) => {
      if (started || unlocked || closingRef.current) return;
      window.addEventListener('pointerdown', onFirstInteraction, { once: true, passive: true });
      window.addEventListener('keydown', onFirstInteraction, { once: true });
      detachUnlock = () => {
        window.removeEventListener('pointerdown', onFirstInteraction);
        window.removeEventListener('keydown', onFirstInteraction);
      };
    });

    return () => {
      unlocked = true;
      detachUnlock();
    };
  }, [visible, soundEnabled, reducedMotion, playSynced]);

  useEffect(() => releaseAudio, [releaseAudio]);

  const tagline = config?.tagline || 'Think Together, Lead Tomorrow – 2027';

  // Simplified, zero-motion view for visitors preferring reduced motion
  if (reducedMotion) {
    if (!visible) return null;
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mind Merge 2K27 Cinematic Introduction"
        className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#040611] px-6 text-center select-none"
      >
        <div className="absolute right-5 top-5 z-20 sm:right-8 sm:top-7">
          <button
            type="button"
            data-intro-control="true"
            onClick={dismiss}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 text-xs font-medium tracking-wider text-softwhite/80 backdrop-blur-md transition hover:border-cyan/50 hover:bg-white/10 hover:text-white"
          >
            Skip Intro
          </button>
        </div>
        <div className="relative z-10 flex max-w-xl flex-col items-center">
          <div className="mb-5 font-mono text-[10px] font-semibold uppercase tracking-[0.34em] text-cyan/85 sm:text-xs">
            Nandha Business School Presents
          </div>
          <div className="rounded-3xl border border-[#D6B36A]/35 bg-midnight/78 px-7 py-5 sm:px-9 sm:py-6">
            <Logo height={104} className="[&>img]:!h-20 sm:[&>img]:!h-28 [&>img]:!w-auto" />
          </div>
          <div className="mt-7 font-display text-3xl font-bold uppercase text-white sm:text-5xl">
            MIND MERGE{' '}
            <span className="bg-gradient-to-r from-[#FF8A00] via-[#F2DCA8] to-[#FF8A00] bg-clip-text text-transparent">
              2K27
            </span>
          </div>
          <p className="mt-3.5 font-display text-sm font-medium tracking-wide text-softwhite/90 sm:text-base">
            {tagline}
          </p>
        </div>
      </div>
    );
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Mind Merge 2K27 Cinematic Introduction"
          initial={{ opacity: reducedMotion ? 0 : 1 }}
          animate={{ opacity: 1 }}
          exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 1.05 }}
          transition={{ duration: reducedMotion ? 0.35 : 0.85, ease: EASE_CINEMATIC }}
          className="fixed inset-0 z-[120] flex flex-col items-center justify-center overflow-hidden bg-[#040611] px-6 text-center select-none"
        >
          {!reducedMotion && (
            <>
              {/* Scene 1: Dark Screen & Soft Ambient Lighting */}
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0, scale: 0.78 }}
                animate={{ opacity: [0, 0.85, 1], scale: [0.78, 1, 1.03] }}
                transition={{ duration: 3.6, times: [0, 0.35, 1], ease: EASE_CINEMATIC }}
                className="pointer-events-none absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle 480px at 50% 48%, rgba(57,123,255,0.22), rgba(139,92,246,0.14) 42%, rgba(8,11,28,0.88) 72%, #040611 100%)',
                }}
              />

              {/* Volumetric Warm-Gold + Cyan Core Halo Behind Logo (peaks during Scene 5 & 6) */}
              <motion.div
                aria-hidden="true"
                initial={{ opacity: 0, scale: 0.65 }}
                animate={{ opacity: [0, 0.82, 0.96, 0.7], scale: [0.65, 1.02, 1.12, 1] }}
                transition={{ duration: 3.3, delay: 0.25, times: [0, 0.4, 0.76, 1], ease: EASE_CINEMATIC }}
                className="pointer-events-none absolute h-72 w-72 rounded-full blur-3xl sm:h-[26rem] sm:w-[26rem]"
                style={{
                  background:
                    'radial-gradient(circle, rgba(242,220,168,0.22) 0%, rgba(32,217,255,0.20) 36%, rgba(255,138,0,0.12) 60%, transparent 74%)',
                }}
              />

              {/* Scene 2: Subtle Ambient Dust Motes */}
              {ambientMotes.map((m, idx) => (
                <motion.span
                  key={idx}
                  aria-hidden="true"
                  initial={{ opacity: 0, x: 0, y: 0 }}
                  animate={{ opacity: [0, 0.75, 0], x: m.dx, y: m.dy }}
                  transition={{ duration: 3.7, delay: m.delay, ease: 'easeOut' }}
                  style={{ top: m.top, left: m.left }}
                  className={`pointer-events-none absolute rounded-full ${m.size} ${m.tone}`}
                />
              ))}
            </>
          )}

          {/* Top Controls: Subtle Sound Toggle + Skip Intro */}
          <motion.div
            initial={{ opacity: reducedMotion ? 1 : 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: reducedMotion ? 0 : 0.35, duration: 0.4 }}
            className="absolute right-5 top-5 z-20 flex items-center gap-2 sm:right-8 sm:top-7"
          >
            {!reducedMotion && (
              <button
                type="button"
                data-intro-control="true"
                onClick={toggleSound}
                aria-pressed={soundEnabled}
                aria-label={soundEnabled ? 'Mute intro audio' : 'Unmute intro audio'}
                title={soundEnabled ? 'Sound On' : 'Sound Off'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-softwhite/85 backdrop-blur-md transition hover:border-cyan/50 hover:bg-white/10 hover:text-white"
              >
                <SoundIcon enabled={soundEnabled} />
              </button>
            )}

            <button
              type="button"
              data-intro-control="true"
              onClick={dismiss}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 text-xs font-medium tracking-wider text-softwhite/80 backdrop-blur-md transition hover:border-cyan/50 hover:bg-white/10 hover:text-white"
            >
              Skip Intro
              <svg className="h-3.5 w-3.5" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M4 3l5 5-5 5M10.5 3v10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </motion.div>

          {/* Subtle Autoplay-Blocked Fallback Option */}
          <AnimatePresence>
            {!reducedMotion && autoplayBlocked && soundEnabled && (
              <motion.button
                type="button"
                data-intro-control="true"
                onClick={enableSoundFromPrompt}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                transition={{ duration: 0.3 }}
                className="absolute bottom-7 z-20 inline-flex items-center gap-2 rounded-full border border-[#D6B36A]/45 bg-midnight/85 px-4 py-2 text-xs font-medium uppercase tracking-wider text-[#F2DCA8] shadow-[0_0_24px_rgba(214,179,106,0.24)] backdrop-blur-md transition hover:border-[#F2DCA8]/80 hover:bg-[#D6B36A]/15 hover:text-white"
              >
                <SoundIcon enabled />
                <span>Enable Sound</span>
              </motion.button>
            )}
          </AnimatePresence>

          {/* Center Stage Lockup */}
          <div className="relative z-10 flex max-w-xl flex-col items-center">
            <motion.div
              initial={{ opacity: reducedMotion ? 1 : 0, y: reducedMotion ? 0 : 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reducedMotion ? 0 : 0.8, duration: 0.65, ease: EASE_CINEMATIC }}
              className="mb-5 font-mono text-[10px] font-semibold uppercase tracking-[0.34em] text-cyan/85 sm:text-xs"
            >
              Nandha Business School Presents
            </motion.div>

            {/* Scene 3–6: Logo Stage + Glitter Burst + Golden Metallic Shine + Light Sweep */}
            <div className="relative flex items-center justify-center">
              {!reducedMotion && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <svg className="absolute h-0 w-0" aria-hidden="true">
                    <defs>
                      <radialGradient id="mm-gold-sparkle" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#FFFDF5" />
                        <stop offset="48%" stopColor="#FFE194" />
                        <stop offset="100%" stopColor="#D6B36A" stopOpacity="0" />
                      </radialGradient>
                    </defs>
                  </svg>
                  {/* Scene 4 & 6: Golden Starlight Glitter Constellation */}
                  {glitterList.map((g, i) => (
                    <motion.span
                      key={`glitter-${i}`}
                      initial={{ opacity: 0, x: g.x * 0.55, y: g.y * 0.55, scale: 0.2, rotate: 0 }}
                      animate={{
                        opacity: [0, 0.95, 0.45, 0.9, 0],
                        x: [g.x * 0.55, g.x + g.dx * 0.45, g.x + g.dx],
                        y: [g.y * 0.55, g.y + g.dy * 0.45, g.y + g.dy],
                        scale: [0.2, 1.15, 0.7, 1.05, 0.25],
                        rotate: [0, 45, 90],
                      }}
                      transition={{
                        delay: g.delay,
                        duration: g.dur,
                        times: [0, 0.22, 0.5, 0.78, 1],
                        ease: 'easeOut',
                      }}
                      className="absolute drop-shadow-[0_0_6px_rgba(255,225,148,0.85)]"
                    >
                      <SparkleStar size={isMobile ? Math.max(6, g.size - 2) : g.size} />
                    </motion.span>
                  ))}

                  {/* Fine Golden Dust Motes */}
                  {dustList.map((d, i) => (
                    <motion.span
                      key={`dust-${i}`}
                      initial={{ opacity: 0, x: d.x * 0.6, y: d.y * 0.6, scale: 0.4 }}
                      animate={{
                        opacity: [0, 0.85, 0.4, 0],
                        x: d.x + d.dx,
                        y: d.y + d.dy,
                        scale: [0.4, 1.1, 0.5],
                      }}
                      transition={{ delay: d.delay, duration: 2.1, ease: 'easeOut' }}
                      className="absolute h-[3px] w-[3px] rounded-full bg-[#F2DCA8] shadow-[0_0_8px_rgba(242,220,168,0.9)]"
                    />
                  ))}
                </div>
              )}

              {/* Scene 3 Logo Entrance Card */}
              <motion.div
                initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.88 }}
                animate={
                  reducedMotion
                    ? { opacity: 1 }
                    : {
                        opacity: 1,
                        scale: 1,
                        boxShadow: [
                          '0 0 40px rgba(57,123,255,0.22)',
                          '0 0 72px rgba(214,179,106,0.42), 0 0 48px rgba(57,123,255,0.32)',
                          '0 0 56px rgba(57,123,255,0.26)',
                        ],
                      }
                }
                transition={
                  reducedMotion
                    ? { duration: 0.3 }
                    : {
                        opacity: { delay: 0.95, duration: 0.95, ease: EASE_CINEMATIC },
                        scale: { delay: 0.95, duration: 0.95, ease: EASE_CINEMATIC },
                        boxShadow: { delay: 1.9, duration: 1.85, times: [0, 0.5, 1], ease: 'easeInOut' },
                      }
                }
                className="relative overflow-hidden rounded-3xl border border-[#D6B36A]/35 bg-midnight/78 px-7 py-5 backdrop-blur-xl sm:px-9 sm:py-6"
              >
                {/* Logo Wrapper with Direct Masked Golden Metallic Shine */}
                <div className="relative inline-flex items-center justify-center">
                  <Logo height={104} className="relative z-10 [&>img]:!h-20 sm:[&>img]:!h-28 [&>img]:!w-auto" />

                  {!reducedMotion && (
                    <motion.div
                      aria-hidden="true"
                      initial={{ backgroundPosition: '150% 0%', opacity: 0 }}
                      animate={{ backgroundPosition: '-60% 0%', opacity: [0, 0.92, 0.92, 0] }}
                      transition={{ delay: 1.95, duration: 1.05, times: [0, 0.15, 0.82, 1], ease: [0.4, 0, 0.2, 1] }}
                      className="pointer-events-none absolute inset-0 z-20"
                      style={{
                        maskImage: 'url(/logo.png)',
                        WebkitMaskImage: 'url(/logo.png)',
                        maskSize: 'contain',
                        WebkitMaskSize: 'contain',
                        maskRepeat: 'no-repeat',
                        WebkitMaskRepeat: 'no-repeat',
                        maskPosition: 'center',
                        WebkitMaskPosition: 'center',
                        backgroundImage:
                          'linear-gradient(110deg, transparent 32%, rgba(214,179,106,0.58) 44%, rgba(255,250,224,0.95) 50%, rgba(255,196,88,0.62) 56%, transparent 68%)',
                        backgroundSize: '260% 100%',
                        mixBlendMode: 'screen',
                      }}
                    />
                  )}
                </div>

                {/* Scene 5: Golden-White Horizontal Cinematic Light Beam Across Card */}
                {!reducedMotion && (
                  <>
                    <motion.div
                      aria-hidden="true"
                      initial={{ x: '-145%', opacity: 0 }}
                      animate={{ x: '170%', opacity: [0, 0.95, 0] }}
                      transition={{ delay: 1.92, duration: 1.12, ease: 'easeInOut' }}
                      className="pointer-events-none absolute inset-y-0 left-0 z-20 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-[#FFE7A3]/40 to-transparent blur-[1px]"
                    />
                    {/* Scene 6: Soft Golden Edge Highlight Bloom Synced With Musical Climax */}
                    <motion.div
                      aria-hidden="true"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: [0, 0.75, 0] }}
                      transition={{ delay: 2.55, duration: 1.25, times: [0, 0.45, 1], ease: 'easeInOut' }}
                      className="pointer-events-none absolute inset-0 z-10 rounded-3xl ring-1 ring-inset ring-[#F2DCA8]/60"
                    />
                  </>
                )}
              </motion.div>
            </div>

            {/* Brand Title & Tagline */}
            <motion.div
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 12, letterSpacing: '0.18em' }}
              animate={{ opacity: 1, y: 0, letterSpacing: '0.1em' }}
              transition={{ delay: reducedMotion ? 0 : 1.75, duration: 0.85, ease: EASE_CINEMATIC }}
              className="mt-7 font-display text-3xl font-bold uppercase text-white sm:text-5xl"
            >
              MIND MERGE{' '}
              <span className="bg-gradient-to-r from-[#FF8A00] via-[#F2DCA8] to-[#FF8A00] bg-clip-text text-transparent">
                2K27
              </span>
            </motion.div>

            <motion.div
              aria-hidden="true"
              initial={reducedMotion ? { scaleX: 1, opacity: 1 } : { scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ delay: reducedMotion ? 0 : 2.1, duration: 0.7, ease: EASE_CINEMATIC }}
              className="mt-3.5 h-px w-48 origin-center bg-gradient-to-r from-transparent via-[#D6B36A]/75 to-transparent sm:w-64"
            />

            <motion.p
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: reducedMotion ? 0 : 2.25, duration: 0.7, ease: EASE_CINEMATIC }}
              className="mt-3.5 font-display text-sm font-medium tracking-wide text-softwhite/90 sm:text-base"
            >
              {tagline}
            </motion.p>

            <motion.span
              initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: reducedMotion ? 0 : 2.5, duration: 0.6 }}
              className="mt-2 font-mono text-[10px] uppercase tracking-[0.26em] text-mutedgrey"
            >
              National Level Talent Fest
            </motion.span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
