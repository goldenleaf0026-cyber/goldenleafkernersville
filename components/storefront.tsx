'use client';

import { GiftScene, ChristmasDivider } from './holiday-art';
import { CHRISTMAS_ENABLED, ChristmasEffects } from './christmas';
import Image from 'next/image';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Pause, Play, Search, ShoppingBag, UserRound, Menu, X, ChevronDown, ChevronRight,
  SlidersHorizontal, Plus, Minus, Trash2, ShieldCheck, Truck, RotateCcw,
  Heart, ArrowRight, Eye, Check, Upload, FileSpreadsheet,
  LockKeyhole, PackageSearch, CircleHelp, Mail, MapPin, Star, ArrowUpDown,
  Navigation, ExternalLink, Clock, Phone, Share2, MessageCircle
} from 'lucide-react';
import { products, type Product } from '@/lib/products';
import { ProductArt } from './product-art';
import InsideStore from './inside-store';
import { HorizontalTour } from './advanced-motion';
import MarketplaceMedia from './marketplace-media';

type Cart = Record<string, number>;
type CookieChoice = 'accepted' | 'rejected' | 'custom' | null;
const money = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
const baseCategories = ['All products', 'New arrivals', 'Vape kits', 'Disposables', 'E-liquids', 'Vaporizers', 'Nicotine pouches', 'Glass', 'Cigars', 'Accessories', 'Storage', 'Tobacco'];
const categoryMap: Record<string, string[]> = {
  'All products': [], 'New arrivals': ['New arrival'], 'Vape kits': ['Vape kits'], 'Disposables': ['Disposables'],
  'E-liquids': ['E-liquids'], 'Vaporizers': ['Vaporizers'], 'Nicotine pouches': ['Nicotine pouches'],
  Glass: ['Glass'], Cigars: ['Cigars'], Accessories: ['Accessories'], Storage: ['Storage'], Tobacco: ['Tobacco']
};

function readCSV(text: string) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(line => line.trim());
  if (!lines.length) return { headers: [] as string[], rows: [] as string[][] };
  const parse = (line: string) => {
    const result: string[] = []; let cell = ''; let quoted = false;
    for (let i = 0; i < line.length; i++) { const ch = line[i]; if (ch === '"' && line[i + 1] === '"' && quoted) { cell += '"'; i++; } else if (ch === '"') quoted = !quoted; else if (ch === ',' && !quoted) { result.push(cell.trim()); cell = ''; } else cell += ch; }
    result.push(cell.trim()); return result;
  };
  return { headers: parse(lines[0]).map(h => h.toLowerCase().replace(/\s+/g, '_')), rows: lines.slice(1).map(parse) };
}

export default function Storefront({ initialProducts }: { initialProducts?: Product[] } = {}) {
  const [holidayPaused, setHolidayPaused] = useState(false);
  const [productList, setProductList] = useState<Product[]>(initialProducts || products);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All products');
  const [sort, setSort] = useState('featured');
  const [cart, setCart] = useState<Cart>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [accountOpen, setAccountOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [quickView, setQuickView] = useState<Product | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [brandFilter, setBrandFilter] = useState('All brands');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [pageSize, setPageSize] = useState(24);
  const [visibleCount, setVisibleCount] = useState(24);
  const [showFilters, setShowFilters] = useState(false);
  const [moreCategoriesOpen, setMoreCategoriesOpen] = useState(false);
  const [cookieChoice, setCookieChoice] = useState<CookieChoice>(null);
  const [cookieSettingsOpen, setCookieSettingsOpen] = useState(false);
  const [analyticsCookies, setAnalyticsCookies] = useState(false);
  const [marketingCookies, setMarketingCookies] = useState(false);
  const [csvName, setCsvName] = useState('');
  const [importRows, setImportRows] = useState<{ headers: string[]; rows: string[][]; errors: string[] } | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [shareProduct, setShareProduct] = useState<Product | null>(null);

  useEffect(() => {
    try {
      const savedCart = localStorage.getItem('gl-cart-v1'); if (savedCart) setCart(JSON.parse(savedCart));
      const savedFavorites = localStorage.getItem('gl-favorites-v1'); if (savedFavorites) setFavorites(JSON.parse(savedFavorites));
      const savedCookies = localStorage.getItem('gl-cookie-choice'); if (savedCookies) setCookieChoice(savedCookies as CookieChoice);
    } catch { /* Ignore malformed browser storage and continue with an empty local demo. */ }
  }, []);
  useEffect(() => { try { localStorage.setItem('gl-cart-v1', JSON.stringify(cart)); } catch {} }, [cart]);
  useEffect(() => { try { localStorage.setItem('gl-favorites-v1', JSON.stringify(favorites)); } catch {} }, [favorites]);
  useEffect(() => {
    const root = document.querySelector('.store-shell');
    if (!root || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    root.classList.add('motion-ready');
    const obs = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-visible'); obs.unobserve(e.target); }
    }), { threshold: .05, rootMargin: '0px 0px 45px 0px' });
    const observe = () => root.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-visible)').forEach(el => obs.observe(el));
    observe();
    const mutations = new MutationObserver(observe);
    mutations.observe(root, { childList: true, subtree: true });
    return () => { mutations.disconnect(); obs.disconnect(); root.classList.remove('motion-ready'); };
  }, []);
  useEffect(() => { const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); document.getElementById('site-search')?.focus(); } if (e.key === 'Escape') { setCartOpen(false); setAccountOpen(false); setAdminOpen(false); setQuickView(null); setCookieSettingsOpen(false); setHelpOpen(false); setShareProduct(null); } }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, []);
  useEffect(() => {
    fetch('/api/products')
      .then((r) => r.json())
      .then((data) => {
        if (data?.products && Array.isArray(data.products)) {
          setProductList(data.products);
        }
      })
      .catch(() => {});
  }, []);
  useEffect(() => { if (!notice) return; const t = window.setTimeout(() => setNotice(''), 2600); return () => window.clearTimeout(t); }, [notice]);

  const brands = useMemo(() => ['All brands', ...Array.from(new Set(productList.map(p => p.brand))).sort((a,b) => a.localeCompare(b))], [productList]);
  const categories = useMemo(() => [...baseCategories, ...Array.from(new Set(productList.map(p => p.category))).filter(c => c && !baseCategories.some(b => b.toLowerCase() === c.toLowerCase())).sort()], [productList]);
  const priceCeiling = useMemo(() => Math.max(100, Math.ceil(productList.reduce((max,p) => Math.max(max,p.price),0) / 5) * 5), [productList]);
  useEffect(() => { setVisibleCount(pageSize); }, [category, query, sort, brandFilter, inStockOnly, maxPrice, pageSize]);
  const shown = useMemo(() => {
    let list = productList.filter(p => {
      const term = `${p.name} ${p.brand} ${p.category} ${p.description}`.toLowerCase();
      const catMatch = category === 'All products' || (category === 'New arrivals' ? Boolean(p.tag?.toLowerCase().includes('new')) : (categoryMap[category] || [category]).some(c => c.toLowerCase() === p.category.toLowerCase()));
      return catMatch && term.includes(query.toLowerCase().trim()) && (brandFilter === 'All brands' || p.brand === brandFilter) && (!inStockOnly || p.stock > 0) && (maxPrice === null || p.price <= maxPrice);
    });
    if (sort === 'price-low') list.sort((a, b) => a.price - b.price);
    if (sort === 'price-high') list.sort((a, b) => b.price - a.price);
    if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name));
    return list;
  }, [productList, category, query, sort, brandFilter, inStockOnly, maxPrice]);
  const count = Object.values(cart).reduce((a, b) => a + b, 0);
  const total = productList.reduce((sum, p) => sum + p.price * (cart[p.id] || 0), 0);
  const add = useCallback((p: Product) => {
    if (p.stock <= 0) {
      setNotice(`${p.name} is currently out of stock.`);
      return;
    }
    setCart(c => {
      const current = c[p.id] || 0;
      if (current >= p.stock) {
        setNotice(`Maximum stock (${p.stock} units) already in your list.`);
        return c;
      }
      setNotice(`${p.name} added to your list`);
      return { ...c, [p.id]: current + 1 };
    });
  }, []);
  const jump = (id: string) => { document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); setMobileOpen(false); };
  const chooseCategory = (c: string) => { setCategory(c); jump('shop'); setMoreCategoriesOpen(false); };
  const toggleFavorite = (id: string) => setFavorites(f => f.includes(id) ? f.filter(x => x !== id) : [...f, id]);
  const shareUrlFor = (p: Product) => `${window.location.origin}/products/${encodeURIComponent(p.id)}?share=1`;
  const copyProductLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setNotice('Product link copied to clipboard');
    } catch {
      setNotice('Copy failed. Select the link and copy it manually.');
    }
  };
  const shareProductNative = async (p: Product, url: string) => {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: `${p.name} · Golden Leaf`, text: `View ${p.name} from Golden Leaf Tobacco & Vape`, url });
        return;
      } catch {
        await copyProductLink(url);
        return;
      }
    }
    await copyProductLink(url);
  };
  const importFile = async (file?: File) => {
    if (!file) return;
    setCsvName(file.name); setImportRows(null);
    if (!file.name.toLowerCase().endsWith('.csv')) { setImportRows({ headers: [], rows: [], errors: ['This preview currently parses CSV files only. Export your Excel sheet as CSV and try again.'] }); return; }
    const parsed = readCSV(await file.text());
    const required = ['sku', 'name', 'category', 'price', 'stock'];
    const missing = required.filter(h => !parsed.headers.includes(h));
    const errors = missing.length ? [`Missing required columns: ${missing.join(', ')}`] : [];
    if (!parsed.rows.length) errors.push('No product rows were found.');
    parsed.rows.forEach((r, i) => { const row: Record<string, string> = {}; parsed.headers.forEach((h, j) => row[h] = r[j] || ''); if (required.every(h => parsed.headers.includes(h))) { if (!row.sku || !row.name) errors.push(`Row ${i + 2}: SKU and name are required.`); if (!Number.isFinite(Number(row.price)) || Number(row.price) < 0) errors.push(`Row ${i + 2}: price must be a valid non-negative number.`); if (!Number.isInteger(Number(row.stock)) || Number(row.stock) < 0) errors.push(`Row ${i + 2}: stock must be a non-negative whole number.`); } });
    setImportRows({ headers: parsed.headers, rows: parsed.rows.slice(0, 8), errors });
  };
  const acceptCookies = (choice: Exclude<CookieChoice, null>) => { setCookieChoice(choice); setCookieSettingsOpen(false); try { localStorage.setItem('gl-cookie-choice', choice); localStorage.setItem('gl-cookie-preferences', JSON.stringify({ essential: true, analytics: choice === 'accepted' ? true : choice === 'custom' ? analyticsCookies : false, marketing: choice === 'accepted' ? true : choice === 'custom' ? marketingCookies : false, savedAt: new Date().toISOString() })); } catch {} };

  return <main className="store-shell gl-refined gl-architecture gl-marketplace" id="top" data-christmas={CHRISTMAS_ENABLED ? 'on' : undefined} data-paused={holidayPaused}>
    {CHRISTMAS_ENABLED && <ChristmasEffects paused={holidayPaused} />}
    <div className="compliance-bar"><ShieldCheck size={14}/><span>21+ ONLY · VALID ID REQUIRED</span>
      {CHRISTMAS_ENABLED && <button type="button" className="holiday-toggle"
          aria-label={holidayPaused ? 'Play Christmas animations' : 'Pause Christmas animations'}
          onClick={() => setHolidayPaused(paused => !paused)}>
          {holidayPaused ? <Play size={14} /> : <Pause size={14} />}
      </button>}
    </div>
    <header className="market-header" data-paused={holidayPaused}>
      {CHRISTMAS_ENABLED && <div className="holiday-flight" aria-hidden="true" />}
      <a className="market-brand" href="#top" aria-label="Golden Leaf home"><Image src="/golden-leaf-logo.png" width={270} height={130} alt="Golden Leaf Tobacco and Vape" priority/></a>
      <form className="market-search" onSubmit={e=>{e.preventDefault();jump('shop');}}><Search size={21}/><input id="site-search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search by name, brand or category" aria-label="Search catalogue"/>{query&&<button type="button" aria-label="Clear search" onClick={()=>setQuery('')}><X size={16}/></button>}<button type="submit" className="market-search-submit">Search</button></form>
      <div className="market-header-actions"><a href="#location" aria-label="Store location"><MapPin size={21}/><span>Location</span></a><button type="button" onClick={()=>setNotice(`${favorites.length} saved listings`)} aria-label="Saved listings"><Heart size={21}/><span>Saved</span></button><button type="button" onClick={()=>setCartOpen(true)} aria-label={`Saved selection, ${count} items`}><ShoppingBag size={21}/><span>My list</span><b>{count}</b></button><button type="button" className="market-mobile-toggle" onClick={()=>setMobileOpen(v=>!v)} aria-expanded={mobileOpen} aria-label="Toggle navigation">{mobileOpen?<X/>:<Menu/>}</button></div>
    </header>
    <nav className={`market-nav ${mobileOpen?'market-nav-open':''}`} aria-label="Catalogue and store navigation"><div className="market-nav-inner"><button type="button" className="market-all" onClick={()=>setMoreCategoriesOpen(v=>!v)} aria-expanded={moreCategoriesOpen}><Menu size={18}/> Categories <ChevronDown size={15}/></button>{categories.filter(c=>c!=='All products').slice(0,8).map(c=><button type="button" key={c} className={category===c?'active':''} onClick={()=>chooseCategory(c)}>{c}</button>)}<a href="#inside" onClick={()=>setMobileOpen(false)}>Gallery</a><a href="#about" onClick={()=>setMobileOpen(false)}>About</a></div>{moreCategoriesOpen&&<div className="market-dropdown">{categories.map(c=><button key={c} type="button" onClick={()=>chooseCategory(c)}>{c}<ChevronRight size={14}/></button>)}</div>}</nav>
    {CHRISTMAS_ENABLED && <div aria-hidden="true" className="winter-trim"><i /></div>}
    <MarketplaceMedia categories={categories} onBrowse={(c,term)=>{setQuery(term||'');setBrandFilter('All brands');setInStockOnly(false);setMaxPrice(null);chooseCategory(c);}}/>
    {CHRISTMAS_ENABLED && <GiftScene />}
    <section className="shop-section" id="shop"><div className="shop-heading" data-reveal><div><div className="eyebrow">PRODUCT DIRECTORY</div><h2>Product <em>catalogue.</em></h2><p>Browse products by category or brand.</p></div><span className="result-count">{shown.length} {shown.length === 1 ? 'PRODUCT' : 'PRODUCTS'}</span></div>
      <div className="gl-catalog-search"><label className="header-search"><Search size={22}/><input id="catalog-search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search the catalogue by name, brand or category" aria-label="Search products"/><kbd>Ctrl K</kbd>{query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')}><X size={16}/></button>}</label><span>{productList.length} total records</span></div>
      <div className="shop-layout"><aside className="filter-sidebar"><div className="filter-title"><b>Filter products</b><button onClick={() => { setCategory('All products'); setBrandFilter('All brands'); setInStockOnly(false); setMaxPrice(null); setQuery(''); }}>Clear all</button></div><div className="filter-group"><h3>Categories</h3>{categories.filter(c => c !== 'New arrivals').map(c => <button key={c} className={`filter-category ${category === c ? 'active' : ''}`} onClick={() => setCategory(c)}>{c}<ChevronRight size={14}/></button>)}</div><div className="filter-group"><h3>Brand</h3><select className="filter-select" value={brandFilter} onChange={e => setBrandFilter(e.target.value)} aria-label="Filter by brand">{brands.map(b => <option key={b}>{b}</option>)}</select></div><div className="filter-group"><div className="filter-heading-line"><h3>Price range</h3><b>{maxPrice === null ? 'Any price' : `Up to ${money(maxPrice)}`}</b></div><input className="price-range" type="range" min="0" max={priceCeiling} step="5" value={maxPrice ?? priceCeiling} onChange={e => setMaxPrice(Number(e.target.value) === priceCeiling ? null : Number(e.target.value))} aria-label="Maximum price"/><div className="price-range-labels"><span>$0</span><span>{money(priceCeiling)}</span></div></div><div className="filter-group"><label className="check-row"><input type="checkbox" checked={inStockOnly} onChange={e => setInStockOnly(e.target.checked)}/><span>Show in-stock listings only</span></label></div></aside>
        <div className="catalog-main"><div className="catalog-toolbar"><div className="active-filters"><button className={category === 'All products' ? 'active' : ''} onClick={() => setCategory('All products')}>All products</button>{category !== 'All products' && <button className="filter-chip" onClick={() => setCategory('All products')}>{category} <X size={12}/></button>}{query && <button className="filter-chip" onClick={() => setQuery('')}>“{query}” <X size={12}/></button>}</div><label className="sort-control"><ArrowUpDown size={15}/><span>Sort:</span><select value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort products"><option value="featured">Featured</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option><option value="name">Name A–Z</option></select></label><button className="mobile-filter-button" onClick={() => setShowFilters(v => !v)}><SlidersHorizontal size={15}/> Filters</button></div>
          {showFilters && <div className="mobile-filter-panel"><select value={category} onChange={e => setCategory(e.target.value)}>{categories.map(c => <option key={c}>{c}</option>)}</select><select value={brandFilter} onChange={e => setBrandFilter(e.target.value)}>{brands.map(b => <option key={b}>{b}</option>)}</select><label><input type="checkbox" checked={inStockOnly} onChange={e => setInStockOnly(e.target.checked)}/> In-stock only</label></div>}
          <div className="catalog-page-controls"><label>Entries per page <select aria-label="Entries per page" value={pageSize} onChange={e => setPageSize(Number(e.target.value))}><option value={12}>12</option><option value={24}>24</option><option value={48}>48</option></select></label><span role="status" aria-live="polite">{shown.length} matching entries</span></div>
          <div className="product-grid">{shown.slice(0, visibleCount).map((p, i) => {
            const isOutOfStock = p.stock <= 0;
            const isLowStock = p.stock > 0 && p.stock <= 5;
            return (
              <article className="product-card" data-reveal key={p.id} style={{ transitionDelay: `${(i % 4) * 45}ms` }}>
                <div className="product-image-wrap">
                  <Link className="product-image-button" href={`/products/${p.id}`} aria-label={`View details for ${p.name}`}>
                    <ProductArt product={p}/>
                  </Link>
                  {p.tag && <span className="product-tag">{p.tag}</span>}
                  <button className="share-button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setShareProduct(p); }} aria-label={`Share ${p.name}`} title={`Share ${p.name}`}>
                    <Share2 size={17}/>
                  </button>
                  <button className={`favorite-button ${favorites.includes(p.id) ? 'saved' : ''}`} onClick={() => toggleFavorite(p.id)} aria-label={favorites.includes(p.id) ? 'Remove from saved products' : 'Save product'}>
                    <Heart size={17} fill={favorites.includes(p.id) ? 'currentColor' : 'none'}/>
                  </button>
                  <button
                    className="quick-add"
                    onClick={() => add(p)}
                    disabled={isOutOfStock}
                    aria-label={isOutOfStock ? `${p.name} is out of stock` : `Add ${p.name} to your list`}
                    style={isOutOfStock ? { opacity: 0.65, cursor: 'not-allowed', background: '#555' } : {}}
                  >
                    <Plus size={17}/>
                    <span>{isOutOfStock ? 'Out of Stock' : 'Add to list'}</span>
                  </button>
                </div>
                <div className="product-meta">
                  <span>{p.category}</span>
                  <span className="stock-dot">
                    <i style={{ background: isOutOfStock ? '#b73228' : isLowStock ? '#D4A72C' : '#78804A' }}/>{' '}
                    {isOutOfStock ? (
                      <span style={{ color: '#FFFFFF', fontWeight: 600 }}>Out of Stock</span>
                    ) : isLowStock ? (
                      <span style={{ color: '#D4A72C', fontWeight: 600 }}>Low Stock ({p.stock})</span>
                    ) : (
                      'In Stock'
                    )}
                  </span>
                </div>
                <Link className="product-name-button" href={`/products/${p.id}`}><h3>{p.name}</h3></Link>
                <p className="product-brand">{p.brand}</p>
                <div className="product-bottom">
                  <strong>{money(p.price)}</strong>
                  <button onClick={() => setQuickView(p)} className="details-button"><Eye size={15}/> Details</button>
                </div>
                
              </article>
            );
          })}</div>
          {!shown.length && <div className="empty-state"><Search size={28}/><h3>No products match those filters</h3><p>Try another search or clear a filter to see more catalogue entries.</p><button className="button button-dark" onClick={() => { setQuery(''); setCategory('All products'); setBrandFilter('All brands'); setInStockOnly(false); setMaxPrice(null); }}>Clear filters</button></div>}
          {shown.length > 0 && <div className="pagination-row"><span role="status">Showing {Math.min(visibleCount, shown.length)} of {shown.length} listings</span>{visibleCount < shown.length && <button className="button button-outline" onClick={() => setVisibleCount(n => n + pageSize)}>Load more <ArrowRight size={15}/></button>}</div>}
        </div>
      </div>
    </section>
    {CHRISTMAS_ENABLED && <ChristmasDivider kind="bells" />}
    <HorizontalTour />
    <InsideStore />
    {CHRISTMAS_ENABLED && <ChristmasDivider kind="stockings" />}
    <section className="editorial" id="about" data-reveal><div className="editorial-art photo-watermark"><Image src="/images/store/optimized/store-01-shelves.webp" alt="Fully stocked shelves inside the Golden Leaf store" fill sizes="(max-width: 560px) 100vw, 50vw" className="editorial-photo"/><span className="editorial-art-caption">GOLDEN LEAF · KERNERSVILLE SHELVES</span></div><div className="editorial-copy"><div className="eyebrow">ABOUT GOLDEN LEAF</div><h2>The Golden Leaf<br/><em>location.</em></h2><p>Golden Leaf is a physical retail store at 2020 W Mountain St in Kernersville, NC. Inside, you will find a full tobacco display wall, tall shelves of packaged goods, lit glass display cabinets and a vape and accessories counter — photographed here exactly as they look in store.</p><button className="button button-outline" onClick={() => jump('location')}>Visit us in store <ArrowRight size={16}/></button></div></section>

    <section className="store-location-section" id="location" data-reveal>
      <div className="store-location-inner">
        <div className="store-location-info">
          <div className="eyebrow">VISIT US IN STORE</div>
          <h2>Find us in <em>Kernersville.</em></h2>
          <address className="store-address-block">
            <div className="store-address-pin"><MapPin size={18}/></div>
            <div className="store-address-text">
              <strong>Golden Leaf Tobacco &amp; Vape</strong>
              <span>2020 W Mountain St</span>
              <span>Kernersville, NC 27284</span>
              <span>United States</span>
            </div>
          </address>
          <div className="store-location-actions">
            <a
              id="btn-get-directions"
              className="button button-dark store-dir-btn"
              href="https://maps.app.goo.gl/9AX2gYnXsv5o8ho2A"
              target="_blank"
              rel="noopener noreferrer"
            >
              <Navigation size={16}/> Get Directions
            </a>
            <a
              id="btn-view-on-maps"
              className="button button-outline store-maps-btn"
              href="https://maps.app.goo.gl/9AX2gYnXsv5o8ho2A"
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink size={15}/> View on Google Maps
            </a>
          </div>
        </div>
        <div className="store-map-embed">
          <iframe
            title="Golden Leaf Tobacco &amp; Vape location map"
            src="https://maps.google.com/maps?q=Golden%20Leaf%20Tobacco%20%26%20Vape%2C%202020%20W%20Mountain%20St%2C%20Kernersville%2C%20NC%2027284&ftid=0x8853ab7c409e8edf:0x36ba4f923af5c85e&output=embed&z=16"
            width="100%"
            height="100%"
            style={{ border: 0 }}
            allowFullScreen
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        </div>
      </div>
    </section>

    {CHRISTMAS_ENABLED && <ChristmasDivider kind="wreath" />}
    <section className="newsletter" data-reveal><div><div className="eyebrow">QUESTIONS OR FEEDBACK?</div><h2>We're here to <em>help.</em></h2><p>Stop by our store at 2020 W Mountain St, Kernersville, NC 27284, or use the information panel below.</p></div><div className="newsletter-side"><span><LockKeyhole size={15}/> Your privacy matters.</span><button className="button button-dark" onClick={() => setHelpOpen(true)}>Shopping information <ArrowRight size={16}/></button></div></section>
    <footer className="footer">
      <div className="footer-top">
        <a className="brand footer-brand" href="#top"><Image src="/golden-leaf-logo.png" width={170} height={82} alt="Golden Leaf logo"/><span className="brand-wordmark"><b>GOLDEN LEAF</b><small>TOBACCO &amp; VAPE</small></span></a>
        <div className="footer-address">
          <h3 className="footer-col-title">Store information</h3>
          <p>Golden Leaf Tobacco &amp; Vape</p>
          <address><MapPin size={12}/><span>2020 W Mountain St, Kernersville, NC 27284</span></address>
        </div>
        <div className="footer-links">
          <section className="footer-col">
            <h3 className="footer-col-title">Contact</h3>
            <button onClick={() => setHelpOpen(true)}>Contact</button>
          </section>
          <section className="footer-col">
            <h3 className="footer-col-title">Policies</h3>
            <Link href="/policies/privacy">Privacy policy</Link>
            <Link href="/policies/terms">Terms of service</Link>
            <Link href="/policies/shipping">Shipping</Link>
            <Link href="/policies/returns">Returns</Link>
            <Link href="/policies/cookies">Cookie policy</Link>
          </section>
          <section className="footer-col footer-admin">
            <h3 className="footer-col-title">Admin access</h3>
            <Link href="/admin" className="admin-link">Admin Portal</Link>
            <Link href="/admin" className="admin-link footer-admin-login-mobile">Admin Login</Link>
          </section>
        </div>
      </div>
      <div className="footer-bottom">
        <div className="footer-copy"><span>&copy; {new Date().getFullYear()} Golden Leaf Tobacco &amp; Vape</span><span>Kernersville, NC</span></div>
        <span className="footer-store-note">Confirm prices and availability in store. Online ordering is not offered.</span>
        <Link href="/admin" className="admin-link footer-admin-login">Admin Login</Link>
      </div>
      {CHRISTMAS_ENABLED && <div className="winter-scene">
        <span>Merry Christmas</span>
        <small>From all of us at Golden Leaf</small>
      </div>}
    </footer>

    {shareProduct && <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) setShareProduct(null); }}><section className="product-share-modal" role="dialog" aria-modal="true" aria-label={`Share ${shareProduct.name}`}>
      <div className="drawer-head"><div><span className="eyebrow">SHARE PRODUCT</span><h2>Share this product</h2></div><button className="icon-btn" onClick={() => setShareProduct(null)} aria-label="Close share dialog"><X/></button></div>
      <p className="product-share-name">{shareProduct.name}</p>
      <label className="product-share-label" htmlFor="product-share-url">Private product link</label>
      <input id="product-share-url" className="product-share-url" readOnly value={typeof window === 'undefined' ? '' : shareUrlFor(shareProduct)} onFocus={e => e.currentTarget.select()} />
      <div className="product-share-actions">
        <button className="button button-dark" onClick={() => copyProductLink(shareUrlFor(shareProduct))}><Share2 size={15}/> Copy link</button>
        <button className="button button-outline" onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${shareProduct.name} from Golden Leaf: ${shareUrlFor(shareProduct)}`)}`, '_blank', 'noopener,noreferrer')}><MessageCircle size={15}/> WhatsApp</button>
        <button className="button button-outline" onClick={() => shareProductNative(shareProduct, shareUrlFor(shareProduct))}><Share2 size={15}/> Share</button>
      </div>
      <p className="product-share-note">Anyone opening this link will complete the 21+ age check first, then see the current live product details.</p>
    </section></div>}

    {notice && <div className="toast" role="status"><span className="toast-check"><Check size={14}/></span>{notice}<button onClick={() => setNotice('')} aria-label="Dismiss notification"><X size={15}/></button></div>}
    {count > 0 && !cartOpen && <button className="floating-cart" onClick={() => setCartOpen(true)}><ShoppingBag size={17}/><span>{count} in list</span><b>{money(total)}</b></button>}

    {cartOpen && <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) setCartOpen(false); }}><aside className="drawer"><div className="drawer-head"><div><span className="eyebrow">YOUR SELECTION</span><h2>My product list <span>({count})</span></h2></div><button className="icon-btn" onClick={() => setCartOpen(false)} aria-label="Close cart"><X/></button></div>{count === 0 ? <div className="cart-empty"><div className="empty-bag"><ShoppingBag size={28}/></div><h3>Your list is empty.</h3><p>Browse the catalogue to save products to your list.</p><button className="button button-dark" onClick={() => { setCartOpen(false); jump('shop'); }}>Browse products <ArrowRight size={16}/></button></div> : <><div className="cart-items">{productList.filter(p => cart[p.id]).map(p => <div className="cart-item" key={p.id}><button className="cart-thumb" onClick={() => setQuickView(p)}><ProductArt product={p}/></button><div className="cart-item-info"><button className="cart-product-name" onClick={() => setQuickView(p)}>{p.name}</button><span>{money(p.price)}</span><div className="qty-control"><button onClick={() => setCart(c => ({ ...c, [p.id]: Math.max(0, (c[p.id] || 0) - 1) }))} aria-label="Decrease quantity"><Minus size={13}/></button><span>{cart[p.id]}</span><button onClick={() => setCart(c => ({ ...c, [p.id]: Math.min(p.stock, (c[p.id] || 0) + 1) }))} disabled={(cart[p.id] || 0) >= p.stock} aria-label="Increase quantity"><Plus size={13}/></button></div>{(cart[p.id] || 0) >= p.stock && <small style={{ color: '#D4A72C', fontSize: '9px' }}>Max available stock</small>}</div><button className="remove-item" onClick={() => setCart(c => ({ ...c, [p.id]: 0 }))} aria-label={`Remove ${p.name}`}><Trash2 size={16}/></button></div>)}</div><div className="cart-summary"><div><span>Estimated subtotal</span><b>{money(total)}</b></div><p>Your list is saved on this device. Confirm prices and availability in store.</p><button className="continue-link" onClick={() => setCartOpen(false)}>Continue browsing</button></div></>}</aside></div>}

    {quickView && <div className="overlay quick-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setQuickView(null); }}><section className="quick-view" role="dialog" aria-modal="true" aria-label={`${quickView.name} details`}><button className="quick-close icon-btn" onClick={() => setQuickView(null)} aria-label="Close product details"><X/></button><div className="quick-art"><ProductArt product={quickView} large/></div><div className="quick-info"><div className="eyebrow">{quickView.category.toUpperCase()}</div><h2>{quickView.name}</h2><p className="quick-brand">{quickView.brand}</p><div className="quick-price">{money(quickView.price)}</div><p className="quick-description">{quickView.description}</p><div className="quick-stock"><span className="stock-dot"><i style={{ background: quickView.stock <= 0 ? '#b73228' : quickView.stock <= 5 ? '#D4A72C' : '#78804A' }}/> {quickView.stock <= 0 ? <b style={{ color: '#FFFFFF' }}>Out of Stock</b> : quickView.stock <= 5 ? <b style={{ color: '#D4A72C' }}>Low Stock ({quickView.stock} available)</b> : `In Stock (${quickView.stock} available)`}</span><span>SKU: {quickView.id.toUpperCase()}</span></div><button className="button button-dark full" disabled={quickView.stock <= 0} onClick={() => { if (quickView.stock > 0) { add(quickView); setQuickView(null); setCartOpen(true); } }}><ShoppingBag size={17}/> {quickView.stock <= 0 ? 'Out of Stock' : 'Add to list'}</button><button className="text-button quick-save" onClick={() => toggleFavorite(quickView.id)}><Heart size={16} fill={favorites.includes(quickView.id) ? 'currentColor' : 'none'}/>{favorites.includes(quickView.id) ? 'Saved to your list' : 'Save for later'}</button></div></section></div>}

    {accountOpen && <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) setAccountOpen(false); }}><aside className="drawer account-drawer"><div className="drawer-head"><div><span className="eyebrow">GOLDEN LEAF ACCOUNT</span><h2>Your account</h2></div><button className="icon-btn" onClick={() => setAccountOpen(false)} aria-label="Close account"><X/></button></div><div className="account-locked"><div className="empty-bag"><UserRound size={26}/></div><h3>Customer accounts are not connected yet.</h3><p>Secure registration, sign-in, password recovery, saved addresses and order history require the database and authentication service to be configured.</p><div className="account-feature"><Check size={15}/> Account UI prepared for server-side authentication</div><div className="account-feature"><Check size={15}/> Cart stays saved in this browser</div><button className="button button-dark full" onClick={() => setAccountOpen(false)}>Back to shopping</button></div></aside></div>}

    {adminOpen && <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) setAdminOpen(false); }}><aside className="drawer admin-drawer"><div className="drawer-head"><div><span className="eyebrow">ADMIN WORKSPACE · PREVIEW</span><h2>Catalogue manager</h2></div><button className="icon-btn" onClick={() => setAdminOpen(false)} aria-label="Close admin workspace"><X/></button></div><div className="admin-warning"><ShieldCheck size={18}/><p>Demo interface only. Do not expose admin access publicly until server-side authentication and roles are implemented.</p></div><div className="admin-stat-grid"><div><span>Sample listings</span><b>{products.length}</b></div><div><span>Low stock examples</span><b>{products.filter(p => p.stock < 12).length}</b></div><div><span>Orders</span><b>—</b></div><div><span>Import preview</span><b>{importRows ? (importRows.errors.length ? 'Needs review' : 'Validated') : 'Ready'}</b></div></div><div className="import-box"><div className="eyebrow">BULK PRODUCT IMPORT</div><h3>Preview a product CSV</h3><p>Upload a CSV to check required columns and row values locally. No file is sent to a server or saved to the database in this starter.</p><label className="file-picker"><Upload size={16}/> Choose CSV file<input type="file" accept=".csv,text/csv" onChange={e => importFile(e.target.files?.[0])}/></label>{csvName && <div className="file-name"><FileSpreadsheet size={15}/>{csvName}</div>}{importRows && <div className={`import-results ${importRows.errors.length ? 'has-errors' : 'is-valid'}`}><b>{importRows.errors.length ? `${importRows.errors.length} validation note(s)` : `${importRows.rows.length} preview row(s) · first 8 shown`}</b>{importRows.errors.map((err, i) => <p key={i}>{err}</p>)}{importRows.headers.length > 0 && <div className="csv-preview"><div className="csv-head">{importRows.headers.slice(0, 5).map(h => <span key={h}>{h}</span>)}</div>{importRows.rows.slice(0, 4).map((r, i) => <div className="csv-row" key={i}>{importRows.headers.slice(0, 5).map((_, j) => <span key={j}>{r[j] || '—'}</span>)}</div>)}</div>}</div>}<div className="import-columns"><span>Required columns</span><code>sku, name, category, price, stock</code></div><button className="button button-dark full" onClick={() => setNotice(!importRows ? 'Choose a CSV file first.' : importRows.errors.length ? 'Fix the validation notes before importing.' : 'CSV preview validated. Database-backed import is not connected yet.')}><ShieldCheck size={16}/> Validate CSV</button></div><div className="admin-product-list"><h3>Sample catalogue inventory</h3>{products.map(p => <div key={p.id}><span>{p.name}<small>{p.id} · {p.category}</small></span><b>{p.stock} units</b></div>)}</div></aside></div>}

    {helpOpen && <div className="overlay" onMouseDown={e => { if (e.target === e.currentTarget) setHelpOpen(false); }}><aside className="drawer help-drawer"><div className="drawer-head"><div><span className="eyebrow">STORE INFORMATION</span><h2>Before you shop</h2></div><button className="icon-btn" onClick={() => setHelpOpen(false)} aria-label="Close information"><X/></button></div><div className="help-content"><div className="help-callout"><ShieldCheck size={21}/><p><b>Store information</b><br/>Confirm current prices and availability in store. Online ordering is not offered.</p></div><h3>Accounts and privacy</h3><p>Your product list and cookie preferences are stored locally in your browser.</p><h3>Age-restricted products</h3><p>You must be 21 or older with valid identification.</p><h3>Visit our store</h3><div className="help-store-address"><MapPin size={15}/><address><strong>Golden Leaf Tobacco &amp; Vape</strong><br/>2020 W Mountain St<br/>Kernersville, NC 27284</address></div><div className="help-map-buttons"><a className="button button-dark full" href="https://maps.app.goo.gl/9AX2gYnXsv5o8ho2A" target="_blank" rel="noopener noreferrer"><Navigation size={15}/> Get Directions</a><a className="button button-outline full" href="https://maps.app.goo.gl/9AX2gYnXsv5o8ho2A" target="_blank" rel="noopener noreferrer"><ExternalLink size={14}/> View on Google Maps</a></div><button className="button button-dark full" style={{marginTop:'8px'}} onClick={() => setHelpOpen(false)}>Got it</button></div></aside></div>}

    {!cookieChoice && <div className="cookie-banner"><div className="cookie-copy"><b>Your privacy matters</b><p>We use essential browser storage to keep your product list and remember your preferences. Optional analytics and marketing cookies are off by default.</p><button className="cookie-policy" onClick={() => { setCookieSettingsOpen(true); }}>Cookie preferences</button></div><div className="cookie-actions"><button onClick={() => acceptCookies('rejected')}>Reject optional</button><button onClick={() => { setCookieSettingsOpen(true); }}>Manage</button><button className="cookie-accept" onClick={() => acceptCookies('accepted')}>Accept</button></div></div>}
    {cookieSettingsOpen && <div className="overlay cookie-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setCookieSettingsOpen(false); }}><section className="cookie-modal" role="dialog" aria-modal="true" aria-label="Cookie preferences"><div className="drawer-head"><div><span className="eyebrow">PRIVACY SETTINGS</span><h2>Cookie preferences</h2></div><button className="icon-btn" onClick={() => setCookieSettingsOpen(false)} aria-label="Close cookie settings"><X/></button></div><p>Essential storage is used for basic site functions. Optional cookies remain disabled unless you choose them. No analytics or marketing vendor is currently loaded.</p><div className="cookie-setting-row"><span><b>Essential storage</b><small>Cart and preference memory · always on</small></span><span className="always-on">Always on</span></div><label className="cookie-setting-row"><span><b>Analytics cookies</b><small>Would help measure site usage after a provider is configured.</small></span><input type="checkbox" checked={analyticsCookies} onChange={e => setAnalyticsCookies(e.target.checked)}/></label><label className="cookie-setting-row"><span><b>Marketing cookies</b><small>Would support campaign measurement after a provider is configured.</small></span><input type="checkbox" checked={marketingCookies} onChange={e => setMarketingCookies(e.target.checked)}/></label><div className="cookie-modal-actions"><button className="button button-outline" onClick={() => { setAnalyticsCookies(false); setMarketingCookies(false); acceptCookies('rejected'); }}>Reject optional</button><button className="button button-dark" onClick={() => acceptCookies('custom')}>Save preferences</button></div></section></div>}
  </main>;
}
