import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { unstable_noStore as noStore } from 'next/cache';
import { ArrowRight, Download, FileSpreadsheet, FileText, ShieldCheck } from 'lucide-react';
import { getSharedCatalogueProducts, lookupCatalogueShare } from '@/lib/product-service';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Golden Leaf | Shared Product Catalogue',
  description: 'Live product catalogue from Golden Leaf Tobacco & Vape, Kernersville, NC.',
  robots: { index: false, follow: false },
};

const money = (value: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);

const availabilityText = (value: string) =>
  value === 'IN_STOCK' ? 'In stock' : value === 'LOW_STOCK' ? 'Low stock' : value === 'INACTIVE' ? 'Unavailable' : 'Out of stock';

export default async function SharedCataloguePage({ params }: { params: Promise<{ token: string }> }) {
  noStore();
  const { token } = await params;
  const lookup = await lookupCatalogueShare(token);

  if (!lookup.valid) {
    const heading = lookup.reason === 'expired' ? 'This catalogue link has expired' : lookup.reason === 'revoked' ? 'This catalogue link has been revoked' : 'This catalogue link is invalid';
    const detail = lookup.reason === 'expired'
      ? 'Ask Golden Leaf for a fresh catalogue link.'
      : lookup.reason === 'revoked'
        ? 'The administrator who shared this catalogue has disabled the link.'
        : 'Check the link you received and try again.';
    return (
      <main className="catalogue-page">
        <div className="catalogue-shell catalogue-unavailable">
          <Image className="catalogue-logo" src="/golden-leaf-logo.png" alt="Golden Leaf Tobacco and Vape" width={210} height={102} priority />
          <div className="eyebrow">GOLDEN LEAF · KERNERSVILLE, NC</div>
          <h1>{heading}</h1>
          <p>{detail}</p>
          <Link className="button button-dark" href="/">Return to Golden Leaf <ArrowRight size={16} /></Link>
        </div>
      </main>
    );
  }

  let products: Awaited<ReturnType<typeof getSharedCatalogueProducts>> = [];
  let loadError = false;
  try {
    products = await getSharedCatalogueProducts();
  } catch {
    loadError = true;
  }

  const formats = [
    { format: 'pdf', label: 'Download PDF', detail: 'Print-ready catalogue', icon: FileText },
    { format: 'xlsx', label: 'Download Excel', detail: 'Editable spreadsheet', icon: FileSpreadsheet },
    { format: 'docx', label: 'Download Word', detail: 'Editable document', icon: FileText },
  ];

  return (
    <main className="catalogue-page">
      <div className="catalogue-shell">
        <header className="catalogue-topbar">
          <Image className="catalogue-logo" src="/golden-leaf-logo.png" alt="Golden Leaf Tobacco and Vape" width={190} height={92} priority />
          <div className="catalogue-topbar-meta">
            <span>GOLDEN LEAF · SHARED CATALOGUE</span>
            <span>21+ ONLY · PLEASE ENJOY RESPONSIBLY</span>
          </div>
        </header>

        <section className="catalogue-intro">
          <div className="eyebrow">LIVE · DIRECT FROM OUR DATABASE</div>
          <h1>Product <em>catalogue.</em></h1>
          <p>The latest active Golden Leaf products, updated every time you open this link. Prices and availability reflect current store records.</p>
          <div className="catalogue-intro-stats">
            <span><b>{products.length}</b> active products</span>
            <span><b>{new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</b> current as of</span>
          </div>
        </section>

        <section className="catalogue-downloads" aria-label="Download catalogue">
          {formats.map(({ format, label, detail, icon: Icon }) => (
            <a key={format} className="catalogue-download" href={`/api/shared-catalogue/${token}/download?format=${format}`}>
              <span className="catalogue-download-icon"><Download size={17} /><Icon size={17} /></span>
              <span><b>{label}</b><small>{detail}</small></span>
            </a>
          ))}
        </section>

        {loadError ? (
          <div className="catalogue-empty">The catalogue is temporarily unavailable. Please try again shortly.</div>
        ) : products.length === 0 ? (
          <div className="catalogue-empty">There are currently no active products to display.</div>
        ) : (
          <section className="catalogue-grid" aria-label="Products">
            {products.map((product) => (
              <article className="catalogue-card" key={product.id}>
                <div className="catalogue-card-media">
                  {product.imageUrl ? (
                    <Image src={product.imageUrl} alt={product.name} fill sizes="(max-width: 560px) 100vw, (max-width: 900px) 50vw, 25vw" unoptimized className="catalogue-card-image" />
                  ) : (
                    <span className="catalogue-card-mark">GL</span>
                  )}
                </div>
                <div className="catalogue-card-body">
                  <span className="catalogue-card-category">{product.category}</span>
                  <h2>{product.name}</h2>
                  <dl>
                    <div><dt>SKU</dt><dd>{product.sku}</dd></div>
                    <div><dt>Brand</dt><dd>{product.brand}</dd></div>
                  </dl>
                  <div className="catalogue-card-foot">
                    <strong>{money(product.price)}</strong>
                    <span className={`catalogue-availability catalogue-availability-${product.availability.toLowerCase()}`}>
                      {availabilityText(product.availability)}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}

        <footer className="catalogue-footer">
          <span>Confirm prices and availability in store.</span>
          <span>Golden Leaf Tobacco &amp; Vape · 2020 W Mountain St, Kernersville, NC 27284</span>
        </footer>
      </div>
    </main>
  );
}
