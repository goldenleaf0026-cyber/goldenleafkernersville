import { redirect } from 'next/navigation';
import { getCurrentAdmin } from '@/lib/session';
import { getAdminProducts, getDashboardStats } from '@/lib/product-service';
import AdminDashboard from '@/components/admin-dashboard';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Admin Dashboard | Golden Leaf Tobacco & Vape',
  description: 'Golden Leaf Inventory and Product Management Console',
};

export default async function AdminPage() {
  const admin = await getCurrentAdmin().catch(() => null);
  if (!admin) {
    redirect('/admin/login');
  }

  const products = await getAdminProducts();
  const stats = await getDashboardStats();

  return (
    <AdminDashboard
      admin={admin}
      initialProducts={products}
      initialStats={stats}
    />
  );
}
