'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties, type TouchEvent } from 'react';
import Image from 'next/image';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';

const shots = [
  { src: '/images/store/optimized/drive-02-store-exterior.webp', width: 1200, height: 900, alt: 'Aerial view of the Golden Leaf storefront and parking lot, 2020 W Mountain St, Kernersville', caption: 'Our Storefront' },
  { src: '/images/store/optimized/drive-06-store-interior.webp', width: 1200, height: 900, alt: 'Wide view of the Golden Leaf interior with the hex-light ceiling and full shopping floor', caption: 'Store Interior' },
  { src: '/images/store/optimized/drive-05-store-aisle.webp', width: 1200, height: 900, alt: 'Tobacco aisle with cigarette, rolling paper and pouch shelves', caption: 'Tobacco Aisle' },
  { src: '/images/store/optimized/store-04-tobacco-wall.webp', width: 1080, height: 1440, alt: 'Full tobacco display wall inside Golden Leaf', caption: 'Tobacco Display Wall' },
  { src: '/images/store/optimized/store-01-shelves.webp', width: 1080, height: 1440, alt: 'Shelves of packaged products inside Golden Leaf', caption: 'Product Shelves' },
  { src: '/images/store/optimized/store-05-vape-display.webp', width: 1080, height: 1440, alt: 'Vape product display shelves inside Golden Leaf', caption: 'Vape Display' },
  { src: '/images/store/optimized/store-02-glass-display.webp', width: 1080, height: 1440, alt: 'Illuminated glass display cabinet with glass pieces', caption: 'Glass Display Cabinet' },
  { src: '/images/store/optimized/store-03-glass-display-angle.webp', width: 1080, height: 1440, alt: 'Angled view of the glass display showcases at Golden Leaf', caption: 'Display Showcases' },
  { src: '/images/store/optimized/store-06-accessories-display.webp', width: 1080, height: 1440, alt: 'Accessories and grinder display case at Golden Leaf', caption: 'Accessories Case' },
  { src: '/images/store/optimized/drive-08-foger-disposable-display.webp', width: 1200, height: 900, alt: 'Foger disposable vape boxes on display at Golden Leaf', caption: 'Disposable Vapes' },
  { src: '/images/store/optimized/drive-07-perfume-cologne-display.webp', width: 1200, height: 900, alt: 'Perfume and cologne display shelves at Golden Leaf', caption: 'Perfume & Cologne' },
  { src: '/images/store/optimized/drive-03-candle-display.webp', width: 1200, height: 900, alt: 'Candle jar display wall inside Golden Leaf', caption: 'Candle Wall' },
  { src: '/images/store/optimized/drive-01-novelty-ashtray-display.webp', width: 1152, height: 1536, alt: 'Novelty ashtray display shelf inside Golden Leaf', caption: 'Novelty Ashtrays' },
  { src: '/images/store/optimized/drive-09-accessories-display.webp', width: 1200, height: 900, alt: 'Accessories and novelty merchandise endcap inside Golden Leaf', caption: 'Merchandise Endcap' },
  { src: '/images/store/optimized/drive-10-souvenirs-display.webp', width: 1200, height: 900, alt: 'Souvenirs, mugs and gift merchandise display wall', caption: 'Souvenirs & Gifts' },
  { src: '/images/store/optimized/drive-04-checkout-counter.webp', width: 1200, height: 900, alt: 'Golden Leaf checkout counter bearing the sign THANKS FOR SHOPPING WITH US', caption: 'Thanks for Shopping With Us' },
];

export default function InsideStore() {
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [direction, setDirection] = useState<'next' | 'prev'>('next');
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const isOpen = lightbox !== null;

  const close = useCallback(() => setLightbox(null), []);
  const showPrev = useCallback(() => {
    setDirection('prev');
    setLightbox((i) => (i === null ? i : (i - 1 + shots.length) % shots.length));
  }, []);
  const showNext = useCallback(() => {
    setDirection('next');
    setLightbox((i) => (i === null ? i : (i + 1) % shots.length));
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); showPrev(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); showNext(); }
    };
    document.addEventListener('keydown', onKey);
    closeButtonRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
      previouslyFocused?.focus?.();
    };
  }, [isOpen, close, showPrev, showNext]);

  const onTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start || e.changedTouches.length !== 1) return;
    const deltaX = e.changedTouches[0].clientX - start.x;
    const deltaY = e.changedTouches[0].clientY - start.y;
    if (Math.abs(deltaX) < 45 || Math.abs(deltaX) <= Math.abs(deltaY)) return;
    if (deltaX < 0) showNext();
    else showPrev();
  };

  const active = lightbox !== null ? shots[lightbox] : null;

  return (
    <section className="inside-section" id="inside" aria-labelledby="inside-heading">
      <div className="inside-inner">
        <div className="inside-heading" data-reveal>
          <div>
            <div className="eyebrow">INSIDE GOLDEN LEAF</div>
            <h2 id="inside-heading">Explore <em>Golden Leaf</em></h2>
            <p>A closer look at our store and experience.</p>
          </div>
          <span className="inside-note">16 REAL IN-STORE PHOTOGRAPHS</span>
        </div>
        <div className="inside-grid">
          {shots.map((shot, i) => {
            const isFinale = i === shots.length - 1;
            return (
              <figure
                className={`inside-card${isFinale ? ' inside-card-finale' : ''}`}
                data-reveal
                key={shot.src}
                style={{ animationDelay: `${(i % 4) * 55}ms` } as CSSProperties}
              >
                <button className="inside-zoom" onClick={() => setLightbox(i)} aria-label={`View photo ${i + 1} of ${shots.length}: ${shot.caption}`}>
                  <div className="inside-media photo-watermark">
                    <Image
                      src={shot.src}
                      alt={shot.alt}
                      fill
                      quality={90}
                      sizes="(max-width: 560px) 50vw, (max-width: 850px) 50vw, (max-width: 1150px) 34vw, 25vw"
                      className="inside-photo"
                    />
                  </div>
                </button>
                <figcaption className="inside-caption">
                  <span className="inside-index" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                  <span className="inside-caption-text">{shot.caption}</span>
                </figcaption>
              </figure>
            );
          })}
        </div>
      </div>

      {active && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`Photo viewer: ${active.caption}`}
          onClick={close}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <button ref={closeButtonRef} className="lightbox-close" onClick={close} aria-label="Close image viewer"><X size={22}/></button>
          <button className="lightbox-nav lightbox-prev" onClick={(e) => { e.stopPropagation(); showPrev(); }} aria-label="Previous photo"><ChevronLeft size={30}/></button>
          <figure className="lightbox-figure" onClick={(e) => e.stopPropagation()}>
            <header className="lightbox-intro">
              <span className="lightbox-kicker">GOLDEN LEAF · PHOTO TOUR</span>
              <h2 className="lightbox-title">The Golden Leaf Experience</h2>
              <p className="lightbox-subtitle">A closer look at our world of craftsmanship and detail.</p>
              <span className="lightbox-divider" aria-hidden="true" />
            </header>
            <div key={lightbox} className={`lightbox-stage lightbox-stage-${direction}`}>
              <div
                className="wm-canvas photo-watermark"
                style={{ '--wm-ratio': active.width / active.height } as CSSProperties}
              >
                <Image
                  src={active.src}
                  alt={active.alt}
                  fill
                  sizes="100vw"
                  className="lightbox-photo"
                  priority
                />
              </div>
            </div>
            <figcaption className="lightbox-caption">
              <span>{active.caption}</span>
              <span className="lightbox-counter" aria-live="polite">{String((lightbox ?? 0) + 1).padStart(2, '0')} / {String(shots.length).padStart(2, '0')}</span>
            </figcaption>
          </figure>
          <button className="lightbox-nav lightbox-next" onClick={(e) => { e.stopPropagation(); showNext(); }} aria-label="Next photo"><ChevronRight size={30}/></button>
        </div>
      )}
    </section>
  );
}
