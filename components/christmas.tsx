'use client';

import { useEffect, useRef, useState } from 'react';
import { Bell, ChevronUp } from 'lucide-react';

// Set to false to restore the regular storefront, including its original header.
export const CHRISTMAS_ENABLED = true;

export function ChristmasEffects({ paused }: { paused: boolean }) {
  const layer = useRef<HTMLDivElement>(null);
  const [showBell, setShowBell] = useState(false);
  useEffect(() => {
    const node = layer.current;
    let timer: number;
    function update() {
      setShowBell(window.scrollY > 320);
      if (!paused && node) {
        node.classList.add('winter-scrolling');
        window.clearTimeout(timer);
        timer = window.setTimeout(() => node.classList.remove('winter-scrolling'), 450);
      }
    }
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => {
      window.removeEventListener('scroll', update);
      window.clearTimeout(timer);
      node?.classList.remove('winter-scrolling');
    };
  }, [paused]);

  return <>
    <div className="winter-air" ref={layer} aria-hidden="true">
      {Array.from({ length: 56 }, (_, i) => {
        const size = 2 + (i * 7 % 5);
        return <i key={i} style={{ left: (i * 37.71 % 100) + '%', width: size, height: size,
          opacity: .32 + (i % 5) * .12, animationDuration: (9 + i * 7 % 11) + 's',
          animationDelay: -(i * 4.13 % 20) + 's' }} />;
      })}
      {Array.from({ length: 15 }, (_, i) => <span key={i} style={{
        left: (i * 27.3 % 100) + '%', top: (i * 43.7 % 100) + '%',
        animationDelay: -(i * .17) + 's' }}>✦</span>)}
    </div>
    {showBell && <button className="winter-bell" type="button" title="Back to top" aria-label="Back to top"
      onClick={() => {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollTo({ top: 0, behavior: paused || reduced ? 'instant' : 'smooth' });
        document.querySelector<HTMLElement>('.market-brand')?.focus({ preventScroll: true });
      }}>
      <ChevronUp size={14}/><Bell size={20} fill="currentColor"/>
    </button>}
  </>;
}
