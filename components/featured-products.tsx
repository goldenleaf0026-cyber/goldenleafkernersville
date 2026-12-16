import type { CSSProperties } from 'react';
import Image from 'next/image';
import { MapPin, BadgePercent, Camera } from 'lucide-react';

export const featured = [
  {
    id: 'featured-1',
    src: '/images/featured/featured-1.jpg',
    width: 1536,
    height: 2048,
    alt: 'Golden Leaf store counter display photograph, featured selection one',
    label: 'FEATURED · 01',
    title: 'Featured Product',
    price: 19.99,
  },
  {
    id: 'featured-2',
    src: '/images/featured/featured-2.jpg',
    width: 1536,
    height: 2048,
    alt: 'Golden Leaf store counter display photograph, featured selection two',
    label: 'FEATURED · 02',
    title: 'Featured Product',
    price: 24.99,
  },
];

export default function FeaturedProducts() {
  return (
    <section className="featured-section" id="featured" aria-labelledby="featured-heading">
      <div className="featured-inner">
        <div className="featured-heading" data-reveal>
          <div>
            <div className="eyebrow">STRAIGHT FROM OUR COUNTER</div>
            <h2 id="featured-heading">Featured <em>Products.</em></h2>
            <p>Actual photographs from Golden Leaf — what you see is what is waiting in store.</p>
          </div>
          <span className="featured-note"><Camera size={14}/> Real in-store photos</span>
        </div>
        <div className="featured-grid">
          {featured.map((item) => (
            <article className="featured-card" data-reveal key={item.id}>
              <div className="featured-media">
                <div
                  className="wm-canvas photo-watermark"
                  style={{ '--wm-ratio': item.width / item.height } as CSSProperties}
                >
                  <Image
                    src={item.src}
                    alt={item.alt}
                    fill
                    sizes="(max-width: 560px) 100vw, (max-width: 1150px) 50vw, 560px"
                    className="featured-photo"
                  />
                </div>
                <span className="featured-badge"><BadgePercent size={13}/> {item.label}</span>
              </div>
              <div className="featured-body">
                <span className="featured-caption">Actual store photograph</span>
                <h3>{item.title}</h3>
                <div className="featured-bottom">
                  <strong className="featured-price">${item.price.toFixed(2)}</strong>
                  <a className="button button-dark featured-cta" href="#location"><MapPin size={15}/> Find us in store</a>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
