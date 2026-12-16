'use client';

import Image from 'next/image';
import { useEffect, useRef, type PointerEvent } from 'react';

const photos = [
  { src: '/images/store/optimized/drive-02-store-exterior.webp', title: 'The storefront', alt: 'Exterior of the Golden Leaf store' },
  { src: '/images/store/optimized/drive-06-store-interior.webp', title: 'Inside the store', alt: 'Interior of the Golden Leaf store' },
  { src: '/images/store/optimized/drive-04-checkout-counter.webp', title: 'The counter', alt: 'Checkout counter at Golden Leaf' },
  { src: '/images/store/optimized/drive-05-store-aisle.webp', title: 'The aisles', alt: 'Aisle inside Golden Leaf' },
];
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export function KineticWord({ word, delay = 100 }: { word: string; delay?: number }) {
  return <span className="gl-kinetic-word" aria-hidden="true">{Array.from(word).map((letter, i) => <i key={i} style={{ animationDelay: `${delay + i * 65}ms` }}>{letter}</i>)}</span>;
}

export function HeroMotion() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    const hero = el?.closest<HTMLElement>('.gl-cinema');
    if (!el || !hero) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const fine = window.matchMedia('(pointer: fine)');
    let width = 1, height = 1, frame = 0, scrollFrame = 0, last = 0, visible = true;
    let pointer = { x: -1000, y: -1000 };
    let points: { x: number; y: number; vx: number; vy: number; r: number; a: number }[] = [];
    const resize = () => {
      const rect = hero.getBoundingClientRect(); width = Math.max(1, rect.width); height = Math.max(1, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      el.width = Math.round(width * dpr); el.height = Math.round(height * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      points = Array.from({ length: fine.matches ? 46 : 20 }, () => ({ x: Math.random() * width, y: Math.random() * height, vx: (Math.random() - .5) * 17, vy: -8 - Math.random() * 13, r: .8 + Math.random() * 1.6, a: .2 + Math.random() * .45 }));
    };
    const parallax = () => {
      scrollFrame = 0;
      const r = hero.getBoundingClientRect();
      const y = reduced.matches ? 0 : clamp(-r.top * .23, 0, 95);
      hero.style.setProperty('--gl-parallax', `${y}px`);
    };
    const onScroll = () => { if (!scrollFrame) scrollFrame = requestAnimationFrame(parallax); };
    const move = (event: globalThis.PointerEvent) => {
      if (!fine.matches || reduced.matches || event.pointerType === 'touch') return;
      const rect = hero.getBoundingClientRect(); pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };
    const leave = () => { pointer = { x: -1000, y: -1000 }; };
    const stop = () => { if (frame) cancelAnimationFrame(frame); frame = 0; last = 0; };
    const draw = (now: number) => {
      frame = 0;
      if (reduced.matches || !visible || document.hidden) return;
      const dt = last ? Math.min((now - last) / 1000, .04) : .016; last = now;
      ctx.clearRect(0, 0, width, height);
      for (const p of points) {
        const dx = p.x - pointer.x, dy = p.y - pointer.y, distance = Math.hypot(dx, dy);
        const force = distance > 0 && distance < 150 ? (1 - distance / 150) * 60 : 0;
        p.x += (p.vx + (force ? dx / distance * force : 0)) * dt;
        p.y += (p.vy + (force ? dy / distance * force : 0)) * dt;
        if (p.y < -8) p.y = height + 8; if (p.y > height + 8) p.y = -8;
        if (p.x < -8) p.x = width + 8; if (p.x > width + 8) p.x = -8;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fillStyle = `rgba(212,167,44,${p.a})`; ctx.fill();
      }
      frame = requestAnimationFrame(draw);
    };
    const sync = () => { stop(); ctx.clearRect(0, 0, width, height); parallax(); if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(draw); };
    const onResize = () => { resize(); onScroll(); };
    const intersection = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }) : null;
    resize(); sync(); intersection?.observe(hero);
    window.addEventListener('resize', onResize); window.addEventListener('scroll', onScroll, { passive: true });
    hero.addEventListener('pointermove', move, { passive: true }); hero.addEventListener('pointerleave', leave);
    reduced.addEventListener('change', sync); fine.addEventListener('change', onResize); document.addEventListener('visibilitychange', sync);
    return () => { stop(); if (scrollFrame) cancelAnimationFrame(scrollFrame); intersection?.disconnect(); window.removeEventListener('resize', onResize); window.removeEventListener('scroll', onScroll); hero.removeEventListener('pointermove', move); hero.removeEventListener('pointerleave', leave); reduced.removeEventListener('change', sync); fine.removeEventListener('change', onResize); document.removeEventListener('visibilitychange', sync); hero.style.removeProperty('--gl-parallax'); };
  }, []);
  return <canvas className="gl-motion-particles" ref={canvas} aria-hidden="true"/>;
}

function tilt(e: PointerEvent<HTMLElement>) {
  if (e.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const el = e.currentTarget, r = el.getBoundingClientRect();
  el.style.setProperty('--tilt-x', `${clamp((.5 - (e.clientY - r.top) / r.height) * 12, -6, 6)}deg`);
  el.style.setProperty('--tilt-y', `${clamp(((e.clientX - r.left) / r.width - .5) * 12, -6, 6)}deg`);
}
function resetTilt(e: PointerEvent<HTMLElement>) { e.currentTarget.style.removeProperty('--tilt-x'); e.currentTarget.style.removeProperty('--tilt-y'); }

export function HorizontalTour() {
  const section = useRef<HTMLElement>(null), viewport = useRef<HTMLDivElement>(null), track = useRef<HTMLDivElement>(null), progress = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const outer = section.current, view = viewport.current, rail = track.current, bar = progress.current;
    if (!outer || !view || !rail || !bar) return;
    const desktop = window.matchMedia('(min-width: 901px) and (min-height: 620px) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    let distance = 0, raf = 0;
    const update = () => {
      raf = 0;
      if (!desktop.matches || distance <= 0) return;
      const offset = clamp(-outer.getBoundingClientRect().top, 0, distance);
      rail.style.transform = `translate3d(${-offset}px,0,0)`;
      bar.style.transform = `scaleX(${offset / distance})`;
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(update); };
    const measure = () => {
      outer.classList.toggle('gl-tour-pinned', desktop.matches);
      if (!desktop.matches) { outer.style.removeProperty('--tour-distance'); rail.style.removeProperty('transform'); bar.style.removeProperty('transform'); distance = 0; return; }
      distance = Math.max(0, rail.scrollWidth - view.clientWidth);
      outer.style.setProperty('--tour-distance', `${distance}px`); queue();
    };
    const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    resize?.observe(view); resize?.observe(rail); desktop.addEventListener('change', measure); window.addEventListener('resize', measure); window.addEventListener('scroll', queue, { passive: true }); measure();
    return () => { if (raf) cancelAnimationFrame(raf); resize?.disconnect(); desktop.removeEventListener('change', measure); window.removeEventListener('resize', measure); window.removeEventListener('scroll', queue); outer.classList.remove('gl-tour-pinned'); outer.style.removeProperty('--tour-distance'); rail.style.removeProperty('transform'); bar.style.removeProperty('transform'); };
  }, []);
  return <section ref={section} className="gl-motion-tour" aria-labelledby="motion-tour-title">
    <div className="gl-motion-tour-sticky">
      <div className="gl-motion-tour-head"><div><div className="gl-index">STORE PHOTO TOUR</div><h2 id="motion-tour-title">A different <em>perspective.</em></h2></div><p>Four views of the Kernersville location.</p></div>
      <div ref={viewport} className="gl-motion-tour-view" tabIndex={0} aria-label="Store photo tour; scroll horizontally on mobile"><div ref={track} className="gl-motion-tour-track">{photos.map((photo, i) => <figure key={photo.src} className="gl-motion-tour-card" onPointerMove={tilt} onPointerLeave={resetTilt} onPointerCancel={resetTilt}><div className="gl-motion-tilt"><div className="gl-motion-tour-image"><Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 900px) 82vw, 55vw"/></div><figcaption><span>0{i + 1} / 04</span>{photo.title}</figcaption></div></figure>)}</div></div>
      <div className="gl-motion-tour-meter" aria-hidden="true"><div ref={progress}/></div><p className="gl-motion-tour-hint">Scroll to continue the photo tour</p>
    </div>
  </section>;
}
