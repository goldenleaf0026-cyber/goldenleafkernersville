'use client';
import { useEffect, useRef } from 'react';

type Scene = 'header' | 'city' | 'clock' | 'balloons' | 'party' | 'dust';

function render(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  mode: Scene,
  time: number,
  animated: boolean,
  celebrating: boolean,
) {
  const m = w < 800;
  // A fixed seed prevents stars and windows jumping between frames.
  let seed = 120;
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.clearRect(0, 0, w, h);
  if (mode === 'dust') {
    for (let i = 0; i < (m ? 34 : 90) * (celebrating ? 3 : 1); i++) {
      const drift = r(),
        x = r() * w + Math.sin(time + drift * 11) * 15;
      const y = (r() * h + time * (13 + 24 * drift)) % h;
      g.save();
      g.translate(x, y);
      g.rotate(r() * 5 + time * drift);
      g.fillStyle = ['#ffda8a', '#ce9942', '#efb655', '#f4cb77'][i % 4];
      g.globalAlpha = 0.35 + 0.55 * r();
      if (i % 4) g.fillRect(0, 0, 1.6, r() * 6 + 1);
      else {
        g.font = '12px serif';
        g.fillText('✧', 0, 0);
      }
      g.restore();
    }
    return;
  }
  function dot(
    x: number,
    y: number,
    s: number,
    color: string | CanvasGradient,
  ) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, s, 0, 7);
    g.fill();
  }
  function glow(x: number, y: number, s: number, col: string) {
    let a = g.createRadialGradient(x, y, 0, x, y, s);
    a.addColorStop(0, col);
    a.addColorStop(1, 'transparent');
    dot(x, y, s, a);
  }

  let burstIndex = 0;
  function burst(x: number, y: number, size: number, color: string) {
    const cycle = time / 3.8 + burstIndex++ * 0.39 + 0.31;
    const phase = animated ? cycle % 1 : 0.62;
    const span = animated ? 1 - Math.pow(1 - phase, 3) : 1;
    const fade = animated ? Math.min(1, phase * 9, (1 - phase) * 2.4) : 1;
    const radius = size * span;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = fade;
    glow(x, y, radius * 0.72, color + '23');
    for (let j = 0; j < 76; j++) {
      const angle = r() * Math.PI * 2,
        length = radius * (0.25 + r() * 0.78);
      const dx = Math.cos(angle) * length,
        dy = Math.sin(angle) * length;
      const fall = r() * size * 0.6 * phase * phase;
      g.lineWidth = 0.45 + r() * 0.6;
      g.strokeStyle = color;
      g.globalAlpha = fade * (0.23 + 0.48 * r());
      g.beginPath();
      g.moveTo(x + dx * 0.2, y + dy * 0.2);
      g.quadraticCurveTo(x + dx * 0.63, y + dy * 0.63, x + dx, y + dy + fall);
      g.stroke();
      for (let k = 0; k < 5; k++) {
        const t = 0.35 + 0.65 * r();
        g.globalAlpha = fade * (0.55 + 0.4 * Math.sin(time * 6 + j + k));
        dot(x + t * dx, y + t * dy + fall * t * t, r() * 1.14, '#fff3ca');
      }
    }
    g.globalAlpha = fade;
    glow(x, y, 10, '#fff6af');
    g.restore();
  }
  for (let i = 0; i < w * 0.48; i++) {
    g.globalAlpha = r() * 0.9;
    dot(r() * w, r() * h, r() * 1.1, '#ffdf90');
  }
  g.globalAlpha = 1;
  if (mode === 'header' && m) {
    burst(w * 0.435, 22, 35, '#f8c36a');
    return;
  }
  if (mode === 'header') {
    burst(w * 0.32, 15, 55, '#ffc558');
    burst(w * 0.74, 5, 69, '#eab062');
    burst(w * 0.95, 6, 43, '#f6cb73');
    return;
  }
  if (mode !== 'balloons') {
    burst(w * 0.1, h * 0.36, m ? 53 : 105, '#ffb353');
    burst(w * 0.88, h * 0.31, m ? 62 : 115, '#ffcf75');
    burst(w * (m ? 0.86 : 0.78), h * 0.65, m ? 24 : 73, '#ffe1a0');
  }
  if (mode === 'city') {
    burst(w * 0.27, m ? 16 : 44, m ? 15 : 86, '#f3c167');
    burst(w * 0.72, m ? 12 : 36, m ? 15 : 94, '#ffcd66');
    for (let i = 0; i < 2; i++)
      for (let x = 0; x < w;) {
        let z = (m ? 5 : 10) + r() * (m ? 11 : 25),
          b = (m ? 8 : 13) + r() * (m ? 25 : 50) * (1 - i * 0.45),
          y = h - b;
        g.fillStyle = i ? '#171613' : '#2e271b';
        g.fillRect(x, y, z, b);
        if (r() < 0.25) g.fillRect(x + z / 2, y - 13, 1, 15);
        for (let a = x + 2; a < x + z - 2; a += 4)
          for (let j = y + 3; j < h - 3; j += 5)
            if (r() < 0.36) {
              g.fillStyle = r() < 0.45 ? '#ffde8c' : '#987538';
              g.fillRect(a, j, 1.6, 2);
            }
        x += z + 1;
      }
  } else {
    function balloon(x: number, y: number, s: number, black: boolean) {
      g.save();
      g.translate(x, y + 4 * Math.sin(time * 1.7 + x));
      g.scale(s, s);
      g.rotate((r() - 0.5) * 0.5);
      g.lineWidth = 0.7;
      g.strokeStyle = '#caa462';
      g.beginPath();
      g.moveTo(0, 47);
      g.bezierCurveTo(-32, 92, 32, 118, -6, 228);
      g.stroke();
      let a = g.createRadialGradient(-14, -25, 2, 1, -2, 51);
      (black
        ? ['#b8a887', '#494338', '#1d1a15', '#090806', '#746044']
        : ['#fffbd6', '#ffe397', '#c38728', '#78430b', '#ffdb84']
      ).forEach((v, i) => a.addColorStop(i * 0.25, v));
      g.fillStyle = a;
      g.beginPath();
      g.ellipse(0, 0, 38, 47, 0, 0, 7);
      g.fill();
      g.fillRect(-3, 46, 6, 4);
      g.fillStyle = '#ffffff7d';
      g.beginPath();
      g.ellipse(-17, -26, 4, 11, 0.65, 0, 7);
      g.fill();
      g.restore();
    }
    if (mode !== 'clock')
      for (let i of [1, -1]) {
        let x = i === 1 ? 0 : w,
          j = m ? 0.5 : 1;
        balloon(x + i * 59 * j, h * 0.52, j * 1.1, true);
        balloon(x + i * 8 * j, h * 0.29, j * 1.16, false);
        balloon(x + i * 11 * j, h * 0.76, j * 0.91, false);
      }
  }
  for (let i = 0; i < w * 0.09; i++) {
    let x = r() * w;
    if (x > w * 0.31 && x < w * 0.69) continue;
    g.save();
    g.translate(x, (h * r() + time * 14) % h);
    g.rotate(r() * 6);
    g.fillStyle = ['#ffefba', '#e5a839', '#a48662'][i % 3];
    g.fillRect(0, 0, 1.8, 2 + r() * 5);
    g.restore();
  }
}
export function Sky({
  mode,
  paused,
  celebrating = false,
}: {
  mode: Scene;
  paused: boolean;
  celebrating?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const elapsed = useRef(0);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    let width = 0,
      height = 0,
      frame = 0,
      last = 0,
      visible = false;
    const paint = () =>
      render(ctx, width, height, mode, elapsed.current, !paused, celebrating);
    function tick(now: number) {
      if (!last || now - last >= 40) {
        if (last) elapsed.current += Math.min(now - last, 120) / 1000;
        last = now;
        paint();
      }
      frame = requestAnimationFrame(tick);
    }
    const sync = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (!visible || document.hidden || !width || !height) return;
      if (paused) paint();
      else frame = requestAnimationFrame(tick);
    };
    const resize = new ResizeObserver(() => {
      width = c.clientWidth;
      height = c.clientHeight;
      const scale = Math.min(devicePixelRatio || 1, 1.75);
      c.width = Math.round(width * scale);
      c.height = Math.round(height * scale);
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      sync();
    });
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    resize.observe(c);
    observer.observe(c);
    document.addEventListener('visibilitychange', sync);
    return () => {
      resize.disconnect();
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [mode, paused, celebrating]);
  return (
    <canvas
      ref={ref}
      className={mode === 'dust' ? 'pageDust' : 'ny-sky'}
      aria-hidden="true"
    />
  );
}
