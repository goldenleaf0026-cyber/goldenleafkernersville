import { NewYear, Celebration } from '@/components/new-year';
import Link from 'next/link';
import Image from 'next/image';
import { products, type Product } from '@/lib/products';
import { getProductById, getAllStorefrontProducts } from '@/lib/product-service';
import ProductDetail from '@/components/product-detail';

export const dynamic = 'force-dynamic';

function UnavailableProduct() {
  return (
    <Celebration><main className="detail-page-shell">
      <div className="detail-site-header">
        <NewYear part="header" />
        <Link className="detail-brand-link" href="/">
          <Image src="/golden-leaf-logo.png" width={170} height={82} alt="Golden Leaf logo" />
        </Link>
      </div>
      <div className="product-unavailable">
        <div className="eyebrow">GOLDEN LEAF · PRODUCT CATALOGUE</div>
        <h1>This product is no longer available.</h1>
        <p>It may have been removed, deactivated, or the link may be out of date. Browse the live catalogue to see current products.</p>
        <Link className="button button-dark" href="/#shop">Back to Store <span>→</span></Link>
      </div>
    </main></Celebration>
  );
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  
  // Try fetching from persistent product service
  const dbProduct = await getProductById(id);
  let product: Product | undefined;

  if (dbProduct) {
    if (!dbProduct.isActive) return <UnavailableProduct />;
    product = {
      id: dbProduct.id,
      name: dbProduct.name,
      brand: dbProduct.brand,
      category: dbProduct.category,
      price: dbProduct.price,
      image: dbProduct.image || 'tobacco',
      imageUrl: dbProduct.imageUrl,
      tag: dbProduct.tag,
      description: dbProduct.description,
      stock: dbProduct.stockQuantity,
      verified: dbProduct.verified,
      sourceUrl: dbProduct.sourceUrl,
      priceChecked: dbProduct.priceChecked,
      priceNote: dbProduct.priceNote,
    };
  } else {
    product = products.find((item) => item.id === id);
  }

  if (!product) return <UnavailableProduct />;

  const allActive = await getAllStorefrontProducts();
  const related = allActive
    .filter((item) => item.id !== product!.id && item.category === product!.category)
    .slice(0, 3);

  return (
    <Celebration><main className="detail-page-shell">
      <div className="detail-site-header">
        <NewYear part="header" />
        <Link className="detail-brand-link" href="/">
          <Image
            src="/golden-leaf-logo.png"
            width={170}
            height={82}
            alt="Golden Leaf logo"
          />
          <span>
            <b>GOLDEN LEAF</b>
            <small>TOBACCO & VAPE</small>
          </span>
        </Link>
        <nav>
          <Link href="/#shop">Shop all</Link>
          <Link href="/#about">Our store</Link>
        </nav>
        <Link className="detail-header-cart" href="/#shop">
          Continue shopping <span>→</span>
        </Link>
      </div>
      <div className="detail-compliance">
        <span>AGE-RESTRICTED STORE</span>
        <i /> 21+ · VALID ID REQUIRED
      </div>
      <div className="detail-page">
        <div className="detail-topline">
          <Link href="/">Home</Link>
          <span>›</span>
          <Link href="/#shop">Shop</Link>
          <span>›</span>
          <span>{product.name}</span>
        </div>
        <ProductDetail product={product} related={related} />
      </div>
    </main></Celebration>
  );
}
