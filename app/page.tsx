import Storefront from '@/components/storefront';
import { getAllStorefrontProducts } from '@/lib/product-service';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const initialProducts = await getAllStorefrontProducts();
  return <Storefront initialProducts={initialProducts} />;
}
