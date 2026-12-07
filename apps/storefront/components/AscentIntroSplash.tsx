'use client';

import { useEffect, useRef, useState } from 'react';

const INTRO_SESSION_KEY = 'ascent_intro_seen';

export function AscentIntroSplash() {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);
  const [progress, setProgress] = useState(18);
  const startedRef = useRef(false);

  useEffect(() => {
    const startIntro = () => {
      startedRef.current = true;
      setProgress(18);
      setFading(false);
      setVisible(true);

      const p1 = window.setTimeout(() => setProgress(58), 450);
      const p2 = window.setTimeout(() => setProgress(92), 1150);
      const p3 = window.setTimeout(() => setProgress(100), 1750);
      const fadeTimer = window.setTimeout(() => {
        try {
          window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
        } catch {
          // Ignore storage errors
        }
        setFading(true);
      }, 2400);
      const hideTimer = window.setTimeout(() => setVisible(false), 2950);
      return [p1, p2, p3, fadeTimer, hideTimer];
    };

    let timers: number[] = [];
    const onReplay = () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers = startIntro();
    };
    window.addEventListener('ascent:replay-intro', onReplay);

    try {
      if (window.sessionStorage.getItem(INTRO_SESSION_KEY) === '1' && !startedRef.current) {
        return () => window.removeEventListener('ascent:replay-intro', onReplay);
      }
    } catch {
      // Proceed even if sessionStorage is restricted
    }

    timers = startIntro();

    return () => {
      window.removeEventListener('ascent:replay-intro', onReplay);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    try {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    setFading(true);
    window.setTimeout(() => setVisible(false), 350);
  };

  return (
    <div
      role="dialog"
      aria-label="Ascent Shop Intro"
      onClick={dismiss}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-end overflow-hidden bg-[#05060E] transition-opacity duration-500 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <img
        src="/images/intro-ascent.webp"
        alt="Ascent Shop Neon Intro"
        className="ascent-white-neon-logo absolute inset-0 h-full w-full object-cover object-center"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#05060E]/90 via-transparent to-[#05060E]/45" />

      <div className="relative z-10 mb-12 flex w-full max-w-md flex-col items-center px-6 text-center">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.32em] text-white/90 drop-shadow-[0_0_10px_rgba(255,255,255,0.75)]">
          INITIALIZING ASCENT STUDIO… {progress}%
        </p>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full border border-white/25 bg-black/60 backdrop-blur">
          <div
            className="h-full rounded-full bg-gradient-to-r from-violet-500 via-white to-sky-400 shadow-[0_0_14px_rgba(255,255,255,0.85)] transition-all duration-500"
            style={{ width: `${progress}%` }}
          />
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            dismiss();
          }}
          className="mt-5 rounded-full border border-white/40 bg-black/50 px-5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-white backdrop-blur transition hover:border-white hover:bg-white/15 cursor-pointer"
        >
          Skip
        </button>
      </div>
    </div>
  );
}
