import { Component, Suspense, lazy, useCallback, useEffect, useState } from 'react';

// Lazy-load the Three.js WebGL scene so initial paint & CinematicIntro stay lightweight.
const BackgroundScene3D = lazy(() => import('./BackgroundScene3D'));

const FALLBACK_PARTICLES = [
  { top: '14%', left: '12%', size: 'h-1.5 w-1.5', color: 'bg-cyan/60', delay: '0s', duration: '9s' },
  { top: '28%', left: '84%', size: 'h-2 w-2', color: 'bg-electric/50', delay: '1.5s', duration: '11s' },
  { top: '46%', left: '18%', size: 'h-1 w-1', color: 'bg-vibrant/70', delay: '0.8s', duration: '8s' },
  { top: '62%', left: '76%', size: 'h-1.5 w-1.5', color: 'bg-neon/60', delay: '2.2s', duration: '12s' },
  { top: '78%', left: '30%', size: 'h-2 w-2', color: 'bg-cyan/45', delay: '3s', duration: '10s' },
  { top: '22%', left: '54%', size: 'h-1 w-1', color: 'bg-softwhite/50', delay: '0.4s', duration: '7s' },
  { top: '86%', left: '88%', size: 'h-1.5 w-1.5', color: 'bg-vibrant/55', delay: '1.8s', duration: '9.5s' },
];

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    if (this.props.onErrorFallback) this.props.onErrorFallback();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

export default function Background() {
  const [mount3D, setMount3D] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const handleFallback = useCallback(() => {
    setWebglFailed(true);
  }, []);

  useEffect(() => {
    // Defer heavy 3D initialization slightly so critical hero/intro frames never stall.
    let idleId;
    let timeoutId;
    if ('requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(() => setMount3D(true), { timeout: 250 });
    } else {
      timeoutId = window.setTimeout(() => setMount3D(true), 120);
    }
    return () => {
      if (idleId && 'cancelIdleCallback' in window) window.cancelIdleCallback(idleId);
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-midnight">
      {/* Base multi-stop radial gradient */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 55% at 50% -10%, rgba(57, 123, 255, 0.24), transparent 70%), radial-gradient(ellipse 70% 50% at 85% 25%, rgba(139, 92, 246, 0.20), transparent 65%), radial-gradient(ellipse 65% 50% at 15% 75%, rgba(33, 16, 68, 0.72), transparent 70%), linear-gradient(180deg, #080B1C 0%, #10152D 52%, #080B1C 100%)',
        }}
      />

      {/* Ambient animated glow orbs */}
      <div
        className="orb-a absolute -left-32 -top-28 h-[520px] w-[520px] rounded-full opacity-35 blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(57,123,255,0.55) 0%, rgba(32,217,255,0.18) 45%, transparent 72%)',
        }}
      />
      <div
        className="orb-b absolute -right-32 top-[18%] h-[540px] w-[540px] rounded-full opacity-30 blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(139,92,246,0.55) 0%, rgba(33,16,68,0.3) 50%, transparent 74%)',
        }}
      />
      <div
        className="orb-a absolute -bottom-36 left-[28%] h-[420px] w-[420px] rounded-full opacity-20 blur-3xl"
        style={{
          background: 'radial-gradient(circle, rgba(255,138,0,0.45) 0%, rgba(139,92,246,0.18) 45%, transparent 72%)',
        }}
      />

      {/* Precision cyber grid */}
      <div
        className="absolute inset-0 opacity-[0.055]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(220,227,245,0.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(220,227,245,0.5) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(ellipse 85% 75% at 50% 35%, black 20%, transparent 85%)',
          WebkitMaskImage: 'radial-gradient(ellipse 85% 75% at 50% 35%, black 20%, transparent 85%)',
        }}
      />

      {/* Lazy-loaded Three.js 3D Business & Management Environment */}
      {mount3D && !webglFailed && (
        <div className="absolute inset-0 opacity-90 transition-opacity duration-1000">
          <WebGLErrorBoundary onErrorFallback={handleFallback}>
            <Suspense fallback={null}>
              <BackgroundScene3D onFallback={handleFallback} />
            </Suspense>
          </WebGLErrorBoundary>
        </div>
      )}

      {/* Lightweight CSS particle fallback when WebGL is disabled or still mounting */}
      {(!mount3D || webglFailed) &&
        FALLBACK_PARTICLES.map((p, idx) => (
          <span
            key={idx}
            className={`particle-float absolute rounded-full ${p.size} ${p.color}`}
            style={{
              top: p.top,
              left: p.left,
              animationDelay: p.delay,
              animationDuration: p.duration,
            }}
          />
        ))}

      {/* Subtle central contrast veil to guarantee crisp foreground readability */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 60% at 50% 42%, rgba(8,11,28,0.38), rgba(8,11,28,0.12) 70%, transparent 100%)',
        }}
      />

      {/* Subtle scan-vignette at bottom edge */}
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-midnight to-transparent" />
    </div>
  );
}
