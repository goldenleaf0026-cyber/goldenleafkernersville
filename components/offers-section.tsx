'use client';

import Image from 'next/image';
import { ArrowRight, BadgePercent, MapPin } from 'lucide-react';
import { featured } from './featured-products';

export default function OffersSection() {
  return (
    <section className="offers-section" id="offers" aria-labelledby="offers-heading">
      <div className="offers-inner">
        <div className="offers-heading">
          <div>
            <div className="eyebrow">GOLDEN LEAF · PREVIEW DEALS</div>
            <h2 id="offers-heading">Special Offers</h2>
            <p>Explore our latest offers and featured deals.</p>
          </div>
          <a className="offers-explore" href="#shop">Explore Offers <ArrowRight size={14}/></a>
        </div>
        <div className="offers-grid">
          {featured.map((item) => (
            <article className="offers-card" key={item.id}>
              <div className="offers-media">
                <Image
                  src={item.src}
                  alt={item.alt}
                  width={item.width}
                  height={item.height}
                  sizes="(max-width: 700px) 100vw, (max-width: 1024px) 50vw, 33vw"
                />
                <span className="offers-badge"><BadgePercent size={13}/> {item.label}</span>
              </div>
              <div className="offers-body">
                <span className="offers-kicker">Actual store photograph</span>
                <h3>{item.title}</h3>
                <p className="offers-copy">Preview pricing · sales disabled until compliance approval.</p>
                <div className="offers-meta">
                  <strong className="offers-price">${item.price.toFixed(2)}</strong>
                  <a className="offers-link" href="#location"><MapPin size={13}/> Find us in store</a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
