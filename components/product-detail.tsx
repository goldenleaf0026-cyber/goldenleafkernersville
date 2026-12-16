'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, ArrowRight, Check, Heart, LockKeyhole, Minus, Plus, ShieldCheck, ShoppingBag, Truck, AlertTriangle } from 'lucide-react';
import type { Product } from '@/lib/products';
import { ProductArt } from './product-art';

const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

export default function ProductDetail({ product, related }: { product: Product; related: Product[] }) {
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const [saved, setSaved] = useState(false);
  const [sharedArrival, setSharedArrival] = useState(false);
  const isOutOfStock = product.stock <= 0;
  const isLowStock = product.stock > 0 && product.stock <= 5;

  useEffect(() => {
    try {
      setSaved(JSON.parse(localStorage.getItem('gl-favorites-v1') || '[]').includes(product.id));
    } catch {}
  }, [product.id]);

  useEffect(() => {
    if (!new RegExp('[?&]share=1').test(window.location.search)) return;
    setSharedArrival(true);
    let fromOutside = true;
    try {
      fromOutside = !document.referrer || new URL(document.referrer).origin !== window.location.origin;
    } catch {
      fromOutside = true;
    }
    if (!fromOutside) return;
    const state = window.history.state;
    const current = `${window.location.pathname}${window.location.search}`;
    window.history.replaceState(state, '', '/#shop');
    window.history.pushState(state, '', current);
  }, [product.id]);

  const add = () => {
    if (isOutOfStock) return;
    try {
      const cart = JSON.parse(localStorage.getItem('gl-cart-v1') || '{}') as Record<string, number>;
      const current = cart[product.id] || 0;
      const nextTotal = Math.min(product.stock, current + quantity);
      cart[product.id] = nextTotal;
      localStorage.setItem('gl-cart-v1', JSON.stringify(cart));
      setAdded(true);
    } catch {
      setAdded(false);
    }
  };

  const toggleSaved = () => {
    try {
      const fav = JSON.parse(localStorage.getItem('gl-favorites-v1') || '[]') as string[];
      const next = fav.includes(product.id) ? fav.filter((id) => id !== product.id) : [...fav, product.id];
      localStorage.setItem('gl-favorites-v1', JSON.stringify(next));
      setSaved(next.includes(product.id));
    } catch {}
  };

  return (
    <>
      <section className="product-detail-layout">
        <div className="detail-gallery">
          <div className="detail-main-art">
            <ProductArt product={product} large />
          </div>
          <div className="detail-thumb-row">
            <div className="detail-thumb">
              <ProductArt product={product} />
            </div>
            <div className="detail-thumb muted-thumb">
              <ShieldCheck size={22} />
              <span>Product information</span>
            </div>
          </div>
        </div>

        <div className="detail-info">
          <div className="eyebrow">{product.category.toUpperCase()} · GOLDEN LEAF CATALOGUE</div>
          <h1>{product.name}</h1>
          <p className="detail-brand">{product.brand}</p>
          <div className="detail-price">{money(product.price)}</div>

          <p className="detail-description">{product.description}</p>

          <div className="detail-stock">
            <span style={{ color: isOutOfStock ? '#FFFFFF' : isLowStock ? '#D4A72C' : '#FFFFFF' }}>
              <i style={{ background: isOutOfStock ? '#b73228' : isLowStock ? '#bd7314' : '#78804A' }} />{' '}
              {isOutOfStock
                ? 'Out of Stock'
                : isLowStock
                ? `Low Stock (${product.stock} available)`
                : `In Stock (${product.stock} available)`}
            </span>
            <span>SKU: {product.id.toUpperCase()}</span>
          </div>

          {!isOutOfStock && (
            <div className="detail-qty-row">
              <span>Quantity</span>
              <div className="qty-control">
                <button
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                >
                  <Minus size={14} />
                </button>
                <span>{quantity}</span>
                <button
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  disabled={quantity >= product.stock}
                >
                  <Plus size={14} />
                </button>
              </div>
            </div>
          )}

          <button
            className="button button-dark full detail-add"
            onClick={add}
            disabled={isOutOfStock}
          >
            <ShoppingBag size={17} />
            {isOutOfStock ? (
              'Currently Out of Stock'
            ) : added ? (
              'Added to list'
            ) : (
              'Add to list'
            )}
            {!isOutOfStock && <span>{money(product.price * quantity)}</span>}
          </button>

          {added && (
            <div className="detail-added">
              <Check size={15} /> Added to your list on this device.
            </div>
          )}

          <button className="detail-save" onClick={toggleSaved}>
            <Heart size={16} fill={saved ? 'currentColor' : 'none'} />
            {saved ? 'Saved to your list' : 'Save for later'}
          </button>

          {sharedArrival && (
            <Link className="back-to-shop shared-back" href="/#shop">
              <ArrowLeft size={15} /> Back to Store
            </Link>
          )}
          <Link className="back-to-shop" href="/#shop">
            <ArrowLeft size={15} /> Continue browsing
          </Link>
        </div>
      </section>

      {related.length > 0 && (
        <section className="related-products">
          <div className="related-head">
            <div>
              <div className="eyebrow">KEEP EXPLORING</div>
              <h2>More in <em>{product.category}</em></h2>
            </div>
            <Link href="/#shop">View catalogue <ArrowRight size={15} /></Link>
          </div>
          <div className="related-grid">
            {related.map((p) => (
              <Link href={`/products/${p.id}`} key={p.id} className="related-card">
                <div className="related-art">
                  <ProductArt product={p} />
                </div>
                <span>{p.category}</span>
                <b>{p.name}</b>
                <strong>{money(p.price)}</strong>
              </Link>
            ))}
          </div>
        </section>
      )}

      <footer className="detail-footer">
        <Link href="/">
          <Image src="/golden-leaf-logo.png" width={110} height={53} alt="Golden Leaf logo" />
          <span>Golden Leaf Tobacco & Vape</span>
        </Link>
        <span>Confirm prices and availability in store.</span>
      </footer>
    </>
  );
}
