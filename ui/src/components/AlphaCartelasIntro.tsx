import React, { useEffect, useRef, useState } from 'react';
import { startIntroSequence } from '../utils/introSequence';

// Same symbol, reveals and timing as ALPHAFLUX's IntroCinematic.
export function AlphaCartelasIntro({ onComplete }: { onComplete: () => void }) {
  const [fading, setFading] = useState(false);
  const sequence = useRef<ReturnType<typeof startIntroSequence> | null>(null);
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const current = startIntroSequence(() => setFading(true), onComplete, reduced);
    sequence.current = current;
    const skipKey = (event: KeyboardEvent) => {
      if (!event.altKey && !event.ctrlKey && !event.metaKey && ['Escape', 'Enter', ' '].includes(event.key)) {
        event.preventDefault(); current.skip();
      }
    };
    window.addEventListener('keydown', skipKey);
    return () => { current.dispose(); sequence.current = null; window.removeEventListener('keydown', skipKey); };
  }, [onComplete]);

  return <div className={`alpha-cartelas-intro ${fading ? 'is-fading' : ''}`} role="status" aria-label="Abertura ALPHA CARTELAS">
    <div className="alpha-cartelas-intro-content">
      <div className="alpha-cartelas-intro-symbol-wrap">
        <div className="alpha-cartelas-intro-symbol">
          <svg viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Logo Alphabeto">
            <circle cx="500" cy="500" r="490" fill="#E87716" />
            <path d="M 471 190
              C 645 190 793 330 793 500
              L 793 730
              C 793 782 762 818 720 818
              C 678 818 647 782 647 738
              C 647 718 620 740 580 770
              C 545 795 510 810 471 810
              C 300 810 160 670 160 500
              C 160 330 300 190 471 190 Z
              M 471 332
              C 378 332 303 407 303 500
              C 303 593 378 668 471 668
              C 564 668 639 593 639 500
              C 639 407 564 332 471 332 Z" fill="#FFFFFF" fillRule="evenodd" />
          </svg>
          <div className="alpha-cartelas-intro-sheen-mask" aria-hidden="true"><div className="alpha-cartelas-intro-sheen" /></div>
        </div>
      </div>
      <div className="alpha-cartelas-intro-title"><h1><span>ALPHA</span><span>CARTELAS</span></h1></div>
      <div className="alpha-cartelas-intro-subtitle"><p>Cartelas de Cores Alphabeto</p></div>
    </div>
    <button type="button" className="alpha-cartelas-intro-skip" aria-label="Pular abertura" onClick={() => sequence.current?.skip()} />
  </div>;
}
