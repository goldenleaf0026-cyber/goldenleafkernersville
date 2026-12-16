'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, MapPin, ShieldCheck, Image as ImageIcon, Maximize2, X } from 'lucide-react';

type Asset = { file: string; label: string; ratio: string; category?: string; query?: string; static?: boolean };
type Mode = 'gif' | 'video';
const slides: Asset[] = [
  { file: 'my-father', label: 'My Father Cigars', ratio: '1224 / 738', category: 'Cigars', query: 'My Father' },
  { file: 'perdomo', label: 'Perdomo Cigars', ratio: '1224 / 738', category: 'Cigars', query: 'Perdomo' },
];
const tiles: Asset[] = [
  { file: 'tobacco', label: 'Tobacco', ratio: '4 / 5', category: 'Tobacco' },
  { file: 'rolling', label: 'Roll your own', ratio: '4 / 5', category: 'Accessories', query: 'rolling' },
  { file: 'hookah', label: 'Hookah products', ratio: '4 / 5', category: 'Hookah', query: 'hookah' },
  { file: 'accessories', label: 'Smoke accessories', ratio: '4 / 5', category: 'Accessories' },
];
const wide: Asset = { file: 'wide-strip', label: 'Brand banner', ratio: '1874 / 180' };
const poster: Asset = { file: 'original-tobacco-poster', label: 'Eagle Wholesale artwork', ratio: '1014 / 2048', static: true };
const still = (asset: Asset) => `/images/eagle/${asset.file}.webp`;
const gif = (asset: Asset) => `/animations/eagle/${asset.file}.gif`;
const mp4 = (asset: Asset) => `/videos/eagle/${asset.file}.mp4`;

// Native GIF rendering avoids image optimizers returning a static first frame.
// Pause and offscreen handling swap in the matching still, rather than hiding the media.
function MotionMedia({asset,enabled,mode,immediate=false}:{asset:Asset;enabled:boolean;mode:Mode;immediate?:boolean}) {
  const root=useRef<HTMLDivElement>(null);
  const video=useRef<HTMLVideoElement>(null);
  const [visible,setVisible]=useState(immediate);
  const [pageVisible,setPageVisible]=useState(true);
  const [failed,setFailed]=useState<Mode[]>([]);
  const markFailed=(value:Mode)=>setFailed(previous=>previous.includes(value)?previous:[...previous,value]);
  const [stillFailed,setStillFailed]=useState(false);
  useEffect(()=>{
    const node=root.current;
    if(immediate || !node || !('IntersectionObserver' in window)){setVisible(true);return;}
    const observer=new IntersectionObserver(([entry])=>setVisible(entry.isIntersecting),{rootMargin:'80px',threshold:0});
    observer.observe(node);
    return()=>observer.disconnect();
  },[immediate]);
  useEffect(()=>{
    const sync=()=>setPageVisible(!document.hidden);
    sync();document.addEventListener('visibilitychange',sync);
    return()=>document.removeEventListener('visibilitychange',sync);
  },[]);
  const active=enabled&&visible&&pageVisible&&!asset.static&&failed.length<2;
  const actualMode=failed.includes(mode)?(mode==='gif'?'video':'gif'):mode;
  const renderVideo=active&&actualMode==='video';
  useEffect(()=>{
    const el=video.current;
    if(renderVideo&&el) void el.play().catch(()=>{markFailed('video');});
  },[renderVideo]);
  return <div ref={root} className="market-video" style={{aspectRatio:asset.ratio}}>
    {renderVideo?<video ref={video} src={mp4(asset)} poster={still(asset)} autoPlay muted loop playsInline preload="metadata" aria-label={asset.label} onError={()=>markFailed('video')}/>:
      <img key={active&&actualMode==='gif'?'gif':'still'} src={active&&actualMode==='gif'?gif(asset):still(asset)} alt={asset.label} loading={immediate?'eager':'lazy'} decoding="async" draggable={false} style={{visibility:stillFailed&&!active?'hidden':'visible'}} onError={()=>{
        if(active&&actualMode==='gif'){markFailed('gif');}
        else if(!stillFailed){setStillFailed(true);}
      }}/>}
    {stillFailed&&!active&&<span className="market-missing-media">{asset.label}</span>}
  </div>;
}

function PreviewButton({children,onClick,label,className=''}:{children:ReactNode;onClick:()=>void;label:string;className?:string}) {
  return <button type="button" className={`market-media-hit ${className}`} onClick={onClick} aria-label={label}>{children}</button>;
}

export default function MarketplaceMedia({categories,onBrowse}:{categories:string[];onBrowse:(category:string,query?:string)=>void}) {
  const [motion,setMotion]=useState(false);
  const mode: Mode = 'gif';
  const [slide,setSlide]=useState(0);
  const [preview,setPreview]=useState<Asset|null>(null);
  const [hover,setHover]=useState(false);
  const [focus,setFocus]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const q=window.matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>setMotion(!q.matches);
    update();q.addEventListener('change',update);return()=>q.removeEventListener('change',update);
  },[]);
  useEffect(()=>{
    if(!motion||hover||focus||preview)return;
    const id=window.setInterval(()=>{if(!document.hidden)setSlide(s=>(s+1)%slides.length);},9000);
    return()=>window.clearInterval(id);
  },[motion,hover,focus,preview,slide]);
  useEffect(()=>{
    const el=dialog.current;
    if(preview&&el&&!el.open)el.showModal();
    if(!preview&&el?.open)el.close();
  },[preview]);
  const browse=(asset:Asset)=>{
    const category=categories.find(c=>c.toLowerCase()===asset.category?.toLowerCase());
    onBrowse(category||'All products',asset.query||(category?undefined:asset.category));
  };
  const current=slides[slide];
  return <section className="market-home" aria-label="Store and catalogue media">
    <div className="market-intro"><div><span className="market-eyebrow">GOLDEN LEAF / KERNERSVILLE, NC</span><h1>Golden Leaf <span>Tobacco &amp; Vape</span></h1></div>
    </div>
    <div className="market-hero-grid">
      <div className="market-hero" aria-roledescription="carousel" aria-label="Cigar brand banners" onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocus={()=>setFocus(true)} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocus(false);}}>
        <PreviewButton label={`Browse matching ${current.label} catalogue records`} onClick={()=>browse(current)}><MotionMedia key={current.file} asset={current} enabled={motion&&!preview} mode={mode} immediate/></PreviewButton>
        <div className="market-slide-controls"><button type="button" aria-label="Previous banner" onClick={()=>setSlide(s=>(s+slides.length-1)%slides.length)}><ChevronLeft size={22}/></button><div className="market-slide-dots">{slides.map((s,i)=><button type="button" aria-label={`Show ${s.label}`} aria-pressed={slide===i} className={slide===i?'active':''} key={s.file} onClick={()=>setSlide(i)}/>)}</div><button type="button" aria-label="Next banner" onClick={()=>setSlide(s=>(s+1)%slides.length)}><ChevronRight size={22}/></button></div>
        <div className="market-media-caption"><span>{current.label}</span><button className="market-inline-action" type="button" onClick={()=>setPreview(current)} aria-label="Expand current banner"><Maximize2 size={16}/></button></div>
      </div>
      <aside className="market-store-panel"><a className="market-store-photo" href="#inside" aria-label="View Golden Leaf store gallery"><img src="/images/store/optimized/drive-02-store-exterior.webp" alt="Golden Leaf store exterior" loading="eager"/></a><div className="market-store-copy"><span className="market-eyebrow">STORE INFORMATION</span><h2>Our Kernersville location</h2><p><MapPin size={16}/> 2020 W Mountain St, Kernersville, NC 27284</p><p><ShieldCheck size={16}/> 21+ · Valid ID required</p><a href="#inside"><ImageIcon size={16}/> Store gallery <ChevronRight size={16}/></a></div></aside>
    </div>
    <div className="market-section-head"><h2>Catalogue categories</h2></div>
    <div className="market-categories">{tiles.map(tile=><article className="market-category" key={tile.file}>
      <PreviewButton className="market-tile-hit" label={`View ${tile.label} catalogue`} onClick={()=>browse(tile)}><MotionMedia asset={tile} enabled={motion&&!preview} mode={mode}/></PreviewButton>
      <div className="market-category-label"><button type="button" className="market-label-link" onClick={()=>browse(tile)}>{tile.label}<ChevronRight size={17}/></button><button type="button" onClick={()=>setPreview(tile)} aria-label={`Expand ${tile.label} media`}><Maximize2 size={15}/></button></div>
    </article>)}</div>
    <div className="market-wide"><PreviewButton label="Expand banner" onClick={()=>setPreview(wide)}><MotionMedia asset={wide} enabled={motion&&!preview} mode={mode}/></PreviewButton></div>
    <details className="market-reference"><summary>Supplier artwork</summary><div className="market-reference-body"><PreviewButton label="View original supplier poster" onClick={()=>setPreview(poster)}><img src={still(poster)} alt="Original supplier tobacco poster" loading="lazy"/></PreviewButton><div><h3>Eagle Wholesale artwork</h3><p>Original supplier artwork; offers shown are not Golden Leaf offers.</p><button type="button" className="market-motion-toggle" onClick={()=>setPreview(poster)}><Maximize2 size={15}/> View full image</button></div></div></details>
    <dialog ref={dialog} className="market-preview-dialog" onClose={()=>setPreview(null)} onCancel={()=>setPreview(null)} onClick={e=>{if(e.target===e.currentTarget)setPreview(null);}} aria-label={preview?.label||'Media preview'}>
      {preview&&<div className="market-preview-inner"><div className="market-preview-head"><b>{preview.label}</b>{!preview.static&&<button type="button" className="market-motion-toggle" onClick={()=>setMotion(v=>!v)} aria-label={motion?'Pause media':'Play media'}>{motion?<Pause size={16}/>:<Play size={16}/>}</button>}<button type="button" className="market-motion-toggle" onClick={()=>setPreview(null)} aria-label="Close media preview"><X size={19}/></button></div><MotionMedia key={preview.file} asset={preview} enabled={motion} mode={mode} immediate/><small className="market-art-credit">Artwork: Eagle Wholesale</small></div>}
    </dialog>
  </section>;
}
