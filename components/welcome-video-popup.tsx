'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { PopupKind, PopupItem } from '@/lib/popup-config';
type Entry = PopupItem & {kind: PopupKind};
const seenKey = (p: Entry) => `gl-entry-popup-${p.kind}-${p.revision}`;

export default function WelcomeVideoPopup() {
  const pathname = usePathname();
  const [queue, setQueue] = useState<Entry[]>([]);
  const seen = useRef(new Set<string>());
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const current = queue[0];
  useEffect(() => {
    if (pathname !== '/') {setQueue([]); return;}
    const controller = new AbortController();
    fetch('/api/popups', {cache:'no-store', signal:controller.signal}).then(r=>r.ok?r.json():{popups:[]}).then(data=>{
      if (controller.signal.aborted) return;
      const entries: Entry[] = Array.isArray(data.popups) ? data.popups : [];
      setQueue(entries.filter(p=>{ const key=seenKey(p); if(seen.current.has(key)) return false; try {return sessionStorage.getItem(key)!=='yes';} catch {return true;} }));
    }).catch(()=>{});
    return ()=>controller.abort();
  }, [pathname]);
  function dismiss() {
    if (!current) return;
    video.current?.pause();
    const key = seenKey(current); seen.current.add(key);
    try {sessionStorage.setItem(key,'yes');} catch {}
    setQueue(q=>q[0] && seenKey(q[0])===key ? q.slice(1) : q);
  }
  useEffect(()=>{
    if (!current || pathname !== '/') return;
    const modal = dialog.current; const player = video.current;
    if (!modal) return;
    if (!modal.open) modal.showModal();
    closeButton.current?.focus();
    const overflow = document.body.style.overflow; document.body.style.overflow='hidden';
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) player?.play().catch(()=>{});
    return ()=>{player?.pause(); if(modal.open) modal.close(); document.body.style.overflow=overflow;};
  },[current,pathname]);
  if (!current || pathname !== '/') return null;
  return <dialog key={seenKey(current)} className="gl-entry-video" ref={dialog} aria-labelledby="gl-entry-video-title" onCancel={e=>{e.preventDefault();dismiss();}} onClick={e=>{if(e.target===e.currentTarget)dismiss();}}>
    <div className="gl-entry-video-card"><header className="gl-entry-video-header"><h2 id="gl-entry-video-title">{current.title || 'Golden Leaf update'}</h2><button type="button" ref={closeButton} aria-label="Close popup" className="gl-entry-video-close" onClick={dismiss}><X size={22}/></button></header>
      {current.caption && <p className="gl-entry-video-notice">{current.caption}</p>}
      {current.kind==='video' ? <video ref={video} className="gl-entry-video-player" src={current.url} muted playsInline controls preload="metadata" onEnded={()=>{if(current.autoClose)dismiss();}} onError={dismiss} aria-label={current.title || 'Golden Leaf video'}/> : <img className="gl-entry-popup-image" src={current.url} alt={current.title || 'Golden Leaf update'} onError={dismiss}/>}
      <footer className="gl-entry-video-footer"><button type="button" onClick={dismiss}>{queue.length>1?'Continue':'Continue to website'}</button></footer>
    </div></dialog>;
}
