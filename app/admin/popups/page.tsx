import { redirect } from 'next/navigation';
import { getCurrentAdmin } from '@/lib/session';
import PopupManager from '@/components/popup-manager';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Website Popups | Golden Leaf Admin' };
export default async function AdminPopupsPage() {
  if (!await getCurrentAdmin().catch(() => null)) redirect('/admin/login');
  return <PopupManager />;
}
