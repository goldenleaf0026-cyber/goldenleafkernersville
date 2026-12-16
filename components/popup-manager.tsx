'use client';
import { useEffect, useState, type ChangeEvent } from 'react';
import Link from 'next/link';
import { upload } from '@vercel/blob/client';
import { ArrowLeft, Image as ImageIcon, Video, Save, Upload, X } from 'lucide-react';
import { mediaLimits, mediaTypes, popupKinds, originalVideo, defaultPopups, type PopupConfig, type PopupKind, type PopupItem } from '@/lib/popup-config';

export default function PopupManager() {
  const [config, setConfig] = useState<PopupConfig | null>(null);
  const [published, setPublished] = useState<PopupConfig | null>(null);
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState<PopupKind | 'save' | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [preview, setPreview] = useState<PopupKind | null>(null);
  useEffect(() => {
    let alive = true;
    fetch('/api/admin/popups', {cache: 'no-store'}).then(async r => {
      const data = await r.json(); if (!r.ok) throw new Error(data.error || 'Could not load settings');
      if (alive) { setConfig(data.config); setPublished(data.config); setAvailable(data.uploadsAvailable); }
    }).catch(e => {if (alive) setError(e.message);});
    return () => {alive = false;};
  }, []);
  const update = (kind: PopupKind, patch: Partial<PopupItem>) => {
    setConfig(c => c && ({...c, [kind]: {...c[kind], ...patch}})); setMessage(''); setError('');
  };
  async function choose(kind: PopupKind, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    setError(''); setMessage('');
    if (!mediaTypes[kind].includes(file.type) || !file.size || file.size > mediaLimits[kind]) {setError(`Choose a supported ${kind} under ${kind === 'video' ? 100 : 10} MB.`); return;}
    const ext = ({'video/mp4':'mp4','video/webm':'webm','image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'} as Record<string,string>)[file.type];
    setBusy(kind);
    try {
      const blob = await upload(`popups/${kind}/${crypto.randomUUID()}.${ext}`, file, {access:'public', handleUploadUrl:'/api/admin/popups/upload', contentType:file.type, multipart:file.size > 5*1024*1024});
      update(kind, {url: blob.url, ...(kind === 'video' && config?.video.url === originalVideo ? {title:'Golden Leaf update', caption:''} : {})});
      setMessage('Upload complete. Save changes to publish it.');
    } catch (e) {setError(e instanceof Error ? e.message : 'Upload failed');} finally {setBusy(null);}
  }
  async function save() {
    if (!config) return;
    setBusy('save'); setError(''); setMessage('');
    try {
      const r = await fetch('/api/admin/popups', {method:'PUT', headers:{'Content-Type':'application/json'}, body:JSON.stringify(config)});
      const data = await r.json(); if (!r.ok) throw new Error(data.error || 'Save failed');
      setConfig(data.config); setPublished(data.config); setMessage('Popup settings published. New visitors will see the update after age verification.');
    } catch(e) {setError(e instanceof Error ? e.message : 'Save failed');} finally {setBusy(null);}
  }
  const dirty = JSON.stringify(config) !== JSON.stringify(published);
  return <div className="admin-shell"><header className="admin-topbar"><Link href="/admin" className="admin-btn-outline"><ArrowLeft size={16}/> Product catalogue</Link><b>GOLDEN LEAF ADMIN</b></header>
    <main className="admin-main gl-popup-admin">
      <div className="admin-header-row"><div><div className="eyebrow">WEBSITE MANAGEMENT</div><h1>Website popups</h1><p>Manage the media displayed after age verification. Video appears first, followed by the image.</p></div><button className="button button-dark" disabled={!config || !!busy || !dirty} onClick={save}><Save size={16}/>{busy === 'save' ? 'Saving…' : 'Save changes'}</button></div>
      {error && <p role="alert" className="gl-popup-admin-error">{error}</p>}{message && <p role="status" className="gl-popup-admin-message">{message}</p>}
      {!config ? (!error && <p>Loading settings…</p>) : <>
        {!available && <p className="gl-popup-admin-error">Uploads require Vercel Blob storage and BLOB_READ_WRITE_TOKEN. Existing popup settings can still be changed.</p>}
        <div className="gl-popup-admin-grid">{popupKinds.map(kind => { const p = config[kind]; return <section className="admin-table-panel gl-popup-admin-card" key={kind}>
          <header><h2>{kind === 'video' ? <Video size={20}/> : <ImageIcon size={20}/>} {kind === 'video' ? 'Video popup' : 'Image popup'}</h2><label className="gl-popup-toggle"><input type="checkbox" checked={p.enabled} disabled={!!busy || !p.url} onChange={e=>update(kind,{enabled:e.target.checked})}/><span>{p.enabled ? 'Enabled' : 'Disabled'}</span></label></header>
          <div className="gl-popup-admin-preview">{p.url ? kind === 'video' ? <video src={p.url} controls muted playsInline preload="metadata"/> : <img src={p.url} alt={p.title || 'Popup preview'}/> : <span>No media uploaded</span>}</div>
          <label>Title<input maxLength={100} value={p.title} disabled={!!busy} onChange={e=>update(kind,{title:e.target.value})}/></label>
          <label>Message (optional)<textarea rows={3} maxLength={400} value={p.caption} disabled={!!busy} onChange={e=>update(kind,{caption:e.target.value})}/></label>
          {kind === 'video' && <label className="gl-popup-toggle"><input type="checkbox" checked={p.autoClose} disabled={!!busy} onChange={e=>update(kind,{autoClose:e.target.checked})}/> Close automatically when video ends</label>}
          <label className="gl-popup-upload"><Upload size={15}/>{busy===kind?'Uploading…':p.url?'Replace media':'Upload media'}<input type="file" disabled={!available || !!busy} accept={mediaTypes[kind].join(',')} onChange={e=>choose(kind,e)}/></label>
          <small>{kind==='video'?'MP4 / WebM · up to 100 MB':'JPG / PNG / WebP / GIF · up to 10 MB'}</small>
          <div className="gl-popup-admin-actions"><button className="button button-outline" disabled={!p.url || !!busy} onClick={()=>setPreview(kind)}>Preview</button><button className="button button-outline" disabled={!p.url || !!busy} onClick={()=>update(kind,{url:'',enabled:false})}>Remove media</button>{kind==='video' && <button className="button button-outline" disabled={!!busy} onClick={()=>update(kind,{...defaultPopups.video,enabled:p.enabled})}>Restore original</button>}</div>
        </section>;})}</div>
        <p className="gl-popup-admin-help">Changes take effect only when you select Save changes. Removing a file here unpublishes it; it does not delete the stored file. Upload only media you have permission to display.</p>
        {preview && config[preview].url && <div className="gl-popup-preview-overlay" onClick={()=>setPreview(null)}><div role="dialog" aria-modal="true" aria-label="Popup preview" onClick={e=>e.stopPropagation()}><header><h2>{config[preview].title || 'Preview'}</h2><button className="admin-btn-outline" onClick={()=>setPreview(null)} aria-label="Close preview"><X size={20}/></button></header>{config[preview].caption && <p>{config[preview].caption}</p>}{preview === 'video' ? <video src={config[preview].url} controls muted autoPlay playsInline/> : <img src={config[preview].url} alt={config[preview].title || 'Popup image'}/>}<button className="button button-dark" onClick={()=>setPreview(null)}>Close preview</button></div></div>}
      </>}
    </main></div>;
}
