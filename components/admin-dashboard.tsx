'use client';

import { useState, useMemo, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Package,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Layers,
  Search,
  Plus,
  Edit2,
  Trash2,
  RefreshCw,
  LogOut,
  ExternalLink,
  Upload,
  ArrowUpDown,
  History,
  X,
  Check,
  ShieldAlert,
  Loader2,
  Image as ImageIcon,
  Archive,
  Share2,
  Link2,
  Copy,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  Mail,
  RotateCcw,
  MessageCircle,
} from 'lucide-react';
import InventorySpreadsheetPanel from './inventory-spreadsheet-panel';
import type { AdminProduct, StockMovementRecord, CatalogueShare } from '@/lib/product-service';

interface DashboardStats {
  totalProducts: number;
  availableProducts: number;
  outOfStockProducts: number;
  lowStockProducts: number;
  totalUnits: number;
  inactiveProducts: number;
}

interface AdminDashboardProps {
  admin: {
    id: string;
    email: string;
    name?: string | null;
    role: string;
  };
  initialProducts: AdminProduct[];
  initialStats: DashboardStats;
}

const money = (n: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);

export default function AdminDashboard({
  admin,
  initialProducts,
  initialStats,
}: AdminDashboardProps) {
  const router = useRouter();
  const [products, setProducts] = useState<AdminProduct[]>(initialProducts);
  const [stats, setStats] = useState<DashboardStats>(initialStats);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Filters & Sorting
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('updated');

  // Modals
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editProduct, setEditProduct] = useState<AdminProduct | null>(null);
  const [stockProduct, setStockProduct] = useState<AdminProduct | null>(null);
  const [deleteProductTarget, setDeleteProductTarget] = useState<AdminProduct | null>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [shareLinks, setShareLinks] = useState<CatalogueShare[]>([]);
  const [shareLoading, setShareLoading] = useState(false);

  // Download/export modal state
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [excelManagerOpen, setExcelManagerOpen] = useState(false);
  const [exportScope, setExportScope] = useState<'filtered' | 'all'>('filtered');
  const [exporting, setExporting] = useState<'pdf' | 'xlsx' | 'docx' | null>(null);
  const [exportError, setExportError] = useState('');

  // Stock update state
  const [stockMode, setStockMode] = useState<'set' | 'increase' | 'decrease'>('set');
  const [stockAmount, setStockAmount] = useState<number>(0);
  const [stockReason, setStockReason] = useState('Manual stock adjustment');
  const [stockMovements, setStockMovements] = useState<StockMovementRecord[]>([]);
  const [stockLoading, setStockLoading] = useState(false);

  // Add / Edit form state
  const [formData, setFormData] = useState({
    sku: '',
    name: '',
    brand: 'Golden Leaf',
    category: 'Tobacco',
    description: '',
    price: '0.00',
    initialStock: '10',
    lowStockThreshold: '5',
    imageUrl: '',
    tag: '',
    isActive: true,
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Live stock status helper for form previews
  const getLiveStockStatus = (stock: number, threshold: number, isActive: boolean) => {
    if (!isActive) {
      return { text: 'Unavailable / Hidden', cls: 'badge-inactive' };
    }
    if (stock === 0) {
      return { text: 'Out of Stock', cls: 'badge-out-of-stock' };
    }
    if (stock <= threshold) {
      return { text: `Low Stock (${stock})`, cls: 'badge-low-stock' };
    }
    return { text: `In Stock (${stock})`, cls: 'badge-in-stock' };
  };

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const preview = imagePreview;
    return () => {
      if (preview.startsWith('blob:')) URL.revokeObjectURL(preview);
    };
  }, [imagePreview]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return ['All', ...Array.from(set)];
  }, [products]);

  // Filtered & sorted products
  const filteredProducts = useMemo(() => {
    return products
      .filter((p) => {
        const term = search.toLowerCase().trim();
        const matchesSearch =
          !term ||
          p.name.toLowerCase().includes(term) ||
          p.sku.toLowerCase().includes(term) ||
          (p.brand && p.brand.toLowerCase().includes(term)) ||
          p.category.toLowerCase().includes(term);

        const matchesCat = categoryFilter === 'All' || p.category === categoryFilter;

        let matchesStatus = true;
        if (statusFilter === 'In Stock') {
          matchesStatus = p.isActive && p.stockQuantity > 0;
        } else if (statusFilter === 'Low Stock') {
          matchesStatus =
            p.isActive && p.stockQuantity > 0 && p.stockQuantity <= p.lowStockThreshold;
        } else if (statusFilter === 'Out of Stock') {
          matchesStatus = p.isActive && p.stockQuantity === 0;
        } else if (statusFilter === 'Inactive') {
          matchesStatus = !p.isActive;
        }

        return matchesSearch && matchesCat && matchesStatus;
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        if (sortBy === 'sku') return a.sku.localeCompare(b.sku);
        if (sortBy === 'price-low') return a.price - b.price;
        if (sortBy === 'price-high') return b.price - a.price;
        if (sortBy === 'stock-low') return a.stockQuantity - b.stockQuantity;
        if (sortBy === 'stock-high') return b.stockQuantity - a.stockQuantity;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }, [products, search, categoryFilter, statusFilter, sortBy]);

  const refreshData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/products', { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed to refresh data');
      const data = await res.json();
      setProducts(data.products || []);
      setStats(data.stats || initialStats);
      setToast({ message: 'Dashboard updated with latest inventory data.', type: 'success' });
    } catch (e: any) {
      setToast({ message: e.message || 'Error reloading data', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/auth/logout', { method: 'POST' });
      router.push('/admin/login');
      router.refresh();
    } catch {
      router.push('/admin/login');
    }
  };

  const loadShareLinks = async () => {
    try {
      const res = await fetch('/api/admin/catalogue-share', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load catalogue links');
      setShareLinks(data.shares || []);
    } catch (e: any) {
      setToast({ message: e.message || 'Failed to load catalogue links', type: 'error' });
    }
  };

  const openShareModal = async () => {
    setShareModalOpen(true);
    await loadShareLinks();
  };

  const openExportModal = () => {
    setExportError('');
    setExportScope(filteredProducts.length ? 'filtered' : 'all');
    setExportModalOpen(true);
  };
  const downloadBlob = (blob: Blob, fileName: string) => {
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(href);
  };
  const handleExport = async (format: 'pdf' | 'xlsx' | 'docx') => {
    const ids = filteredProducts.map((p) => p.id);
    if (exportScope === 'filtered' && ids.length === 0) {
      setExportError('No filtered products to export. Choose All products or adjust filters.');
      return;
    }
    setExporting(format);
    setExportError('');
    try {
      const res = await fetch('/api/admin/products/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ format, scope: exportScope, ids: exportScope === 'filtered' ? ids : undefined }),
      });
      if (!res.ok) {
        let msg = 'Export failed.';
        try {
          const data = await res.json();
          msg = data.error || msg;
        } catch {}
        throw new Error(msg);
      }
      const blob = await res.blob();
      const disposition = res.headers.get('content-disposition') || '';
      const match = disposition.match(/filename="([^"]+)"/i);
      const fallback = `GoldenLeaf_Admin_Products_${exportScope === 'filtered' ? 'Selected' : 'All'}.${format}`;
      downloadBlob(blob, (match && match[1]) || fallback);
      setToast({ message: `Downloaded ${format.toUpperCase()} export (${exportScope === 'filtered' ? ids.length : products.length} products).`, type: 'success' });
      setExportModalOpen(false);
    } catch (e: any) {
      setExportError(e.message || 'Export failed.');
    } finally {
      setExporting(null);
    }
  };

  const generateShareLink = async (rotateFromId?: string) => {
    setShareLoading(true);
    try {
      const res = await fetch('/api/admin/catalogue-share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rotateFromId ? { rotateFromId } : {}),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create catalogue link');
      setShareUrl(data.url);
      setToast({ message: rotateFromId ? 'Replacement catalogue link created.' : 'Live catalogue link created.', type: 'success' });
      await loadShareLinks();
    } catch (e: any) {
      setToast({ message: e.message || 'Failed to create catalogue link', type: 'error' });
    } finally {
      setShareLoading(false);
    }
  };

  const revokeShareLink = async (id: string) => {
    if (!window.confirm('Revoke this catalogue link? Anyone using it will lose access immediately.')) return;
    setShareLoading(true);
    try {
      const res = await fetch('/api/admin/catalogue-share', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to revoke catalogue link');
      if (shareLinks.find((item) => item.id === id)?.tokenSuffix && shareUrl.endsWith(shareLinks.find((item) => item.id === id)!.tokenSuffix)) setShareUrl('');
      setToast({ message: 'Catalogue link revoked.', type: 'success' });
      await loadShareLinks();
    } catch (e: any) {
      setToast({ message: e.message || 'Failed to revoke catalogue link', type: 'error' });
    } finally {
      setShareLoading(false);
    }
  };

  const copyShareLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setToast({ message: 'Catalogue link copied to clipboard.', type: 'success' });
    } catch {
      setToast({ message: 'Copy failed. Select the link and copy it manually.', type: 'error' });
    }
  };

  const shareCatalogue = async () => {
    if (!shareUrl) return;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Golden Leaf Product Catalogue', text: 'Browse the latest Golden Leaf products.', url: shareUrl });
        return;
      } catch {
        window.open(`https://wa.me/?text=${encodeURIComponent(`Golden Leaf product catalogue: ${shareUrl}`)}`, '_blank', 'noopener,noreferrer');
        return;
      }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(`Golden Leaf product catalogue: ${shareUrl}`)}`, '_blank', 'noopener,noreferrer');
  };

  const activeShare = shareLinks.find((item) => !item.revokedAt && new Date(item.expiresAt).getTime() > Date.now());

  // Image Selection & Preview (supports JPG, JPEG, PNG, WebP up to 5 MB)
  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (!allowedTypes.includes(file.type.toLowerCase())) {
      const err = 'Invalid file type. Supported formats: JPG, JPEG, PNG, and WebP.';
      setModalError(err);
      setToast({ message: err, type: 'error' });
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      const err = 'Image file exceeds 5 MB limit. Please select an image under 5 MB.';
      setModalError(err);
      setToast({ message: err, type: 'error' });
      e.target.value = '';
      return;
    }

    setModalError(null);
    setImageFile(file);
    const objectUrl = URL.createObjectURL(file);
    setImagePreview(objectUrl);
  };

  const uploadSelectedImage = async (): Promise<string | null> => {
    if (!imageFile) return null;
    const body = new FormData();
    body.append('file', imageFile);

    const res = await fetch('/api/admin/upload-image', {
      method: 'POST',
      body,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to upload image');
    return data.url;
  };

  // Open Add Modal
  const openAddModal = () => {
    setModalError(null);
    setFormData({
      sku: `GL-${Math.floor(1000 + Math.random() * 9000)}`,
      name: '',
      brand: 'Golden Leaf',
      category: 'Tobacco',
      description: '',
      price: '19.99',
      initialStock: '15',
      lowStockThreshold: '5',
      imageUrl: '',
      tag: '',
      isActive: true,
    });
    setImageFile(null);
    setImagePreview('');
    setAddModalOpen(true);
  };

  // Submit Add Product
  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSubmitting(true);
    try {
      let finalImageUrl = formData.imageUrl;
      if (imageFile) {
        const uploadedUrl = await uploadSelectedImage();
        if (uploadedUrl) finalImageUrl = uploadedUrl;
      }

      const res = await fetch('/api/admin/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          price: parseFloat(formData.price),
          initialStock: parseInt(formData.initialStock, 10),
          lowStockThreshold: parseInt(formData.lowStockThreshold, 10),
          imageUrl: finalImageUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create product');

      setToast({ message: `Product "${data.product.name}" created successfully!`, type: 'success' });
      setAddModalOpen(false);
      setModalError(null);
      await refreshData();
    } catch (err: any) {
      const msg = err.message || 'Error creating product';
      setModalError(msg);
      setToast({ message: msg, type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  // Open Edit Modal
  const openEditModal = (p: AdminProduct) => {
    setModalError(null);
    setEditProduct(p);
    setFormData({
      sku: p.sku,
      name: p.name,
      brand: p.brand || '',
      category: p.category,
      description: p.description,
      price: p.price.toString(),
      initialStock: p.stockQuantity.toString(),
      lowStockThreshold: p.lowStockThreshold.toString(),
      imageUrl: p.imageUrl || '',
      tag: p.tag || '',
      isActive: p.isActive,
    });
    setImageFile(null);
    setImagePreview(p.imageUrl || '');
  };

  // Submit Edit Product
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editProduct) return;
    setModalError(null);
    setSubmitting(true);
    try {
      let finalImageUrl = formData.imageUrl;
      if (imageFile) {
        const uploadedUrl = await uploadSelectedImage();
        if (uploadedUrl) finalImageUrl = uploadedUrl;
      }

      const res = await fetch(`/api/admin/products/${editProduct.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          brand: formData.brand,
          category: formData.category,
          description: formData.description,
          price: parseFloat(formData.price),
          stockQuantity: parseInt(formData.initialStock, 10),
          lowStockThreshold: parseInt(formData.lowStockThreshold, 10),
          imageUrl: finalImageUrl,
          tag: formData.tag,
          isActive: formData.isActive,
          sku: formData.sku,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update product');

      setToast({ message: `Product updated successfully!`, type: 'success' });
      setEditProduct(null);
      setModalError(null);
      await refreshData();
    } catch (err: any) {
      const msg = err.message || 'Error updating product';
      setModalError(msg);
      setToast({ message: msg, type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  // Open Stock Modal
  const openStockModal = async (p: AdminProduct) => {
    setStockProduct(p);
    setStockMode('set');
    setStockAmount(p.stockQuantity);
    setStockReason('Stock adjustment audit');
    setStockLoading(true);

    try {
      const res = await fetch(`/api/admin/products/${p.id}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load stock history');
      setStockMovements(data.movements || []);
    } catch (err: any) {
      setStockMovements([]);
      setToast({ message: err.message || 'Failed to load stock history', type: 'error' });
    } finally {
      setStockLoading(false);
    }
  };

  // Submit Stock Update
  const handleStockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockProduct) return;
    setSubmitting(true);

    try {
      const res = await fetch(`/api/admin/products/${stockProduct.id}/stock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: stockMode,
          amount: stockAmount,
          reason: stockReason,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update stock');

      setToast({
        message: `Stock updated for ${data.product.name}: ${data.product.stockQuantity} units available.`,
        type: 'success',
      });
      setStockProduct(null);
      await refreshData();
    } catch (err: any) {
      setToast({ message: err.message || 'Error updating stock', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Delete Product
  const handleDeleteSubmit = async () => {
    if (!deleteProductTarget) return;
    setSubmitting(true);

    try {
      const res = await fetch(`/api/admin/products/${deleteProductTarget.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete product');

      setToast({ message: data.message || 'Product deleted', type: 'success' });
      setDeleteProductTarget(null);
      await refreshData();
    } catch (err: any) {
      setToast({ message: err.message || 'Error deleting product', type: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-shell">
      {/* Top Navigation */}
      <header className="admin-topbar">
        <div className="admin-topbar-brand">
          <Image
            src="/golden-leaf-logo-fast.webp" unoptimized
            width={100}
            height={48}
            alt="Golden Leaf Logo"
            priority
          />
          <div className="admin-topbar-brand-title">
            <b>GOLDEN LEAF ADMIN</b>
            <small>TOBACCO & VAPE CONSOLE</small>
          </div>
        </div>

        <div className="admin-topbar-actions">
          <Link href="/admin/popups" className="admin-btn-outline"><ImageIcon size={15}/><span>Website Popups</span></Link>
          <Link
            href="/"
            target="_blank"
            rel="noreferrer"
            className="admin-btn-outline"
            title="Open Public Storefront"
          >
            <span>Storefront</span>
            <ExternalLink size={13} />
          </Link>
          <div className="admin-user-pill">
            <span>{admin.email}</span>
            <span className="admin-user-role">{admin.role}</span>
          </div>
          <button onClick={handleLogout} className="admin-btn-outline" title="Sign Out">
            <LogOut size={13} />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="admin-main">
        {/* Header Row */}
        <div className="admin-header-row">
          <div>
            <div className="eyebrow">INVENTORY & PRODUCT MANAGEMENT</div>
            <h1>Product Catalogue</h1>
          </div>
          <div className="admin-header-actions">
            <button type="button" onClick={() => setExcelManagerOpen(true)} className="button button-dark" title="Bulk import, export and templates"><FileSpreadsheet size={15} /><span>Excel Import / Export</span></button>
            <button onClick={openExportModal} className="button button-outline" title="Download current or all admin products">
              <Download size={14} />
              <span>Download Products</span>
            </button>
            <button onClick={openShareModal} className="button button-outline" title="Create and share a live product catalogue link">
              <Share2 size={14} />
              <span>Share Catalogue</span>
            </button>
            <button
              onClick={refreshData}
              disabled={loading}
              className="button button-outline"
              title="Refresh inventory data"
            >
              <RefreshCw size={14} className={loading ? 'spin' : ''} />
              <span>Refresh</span>
            </button>
            <button onClick={openAddModal} className="button button-dark">
              <Plus size={15} />
              <span>Add New Product</span>
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <section className="admin-kpi-grid">
          <div className="admin-kpi-card">
            <div className="admin-kpi-icon">
              <Package size={22} />
            </div>
            <div className="admin-kpi-info">
              <span>Total Products</span>
              <b>{stats.totalProducts}</b>
            </div>
          </div>

          <div className="admin-kpi-card">
            <div className="admin-kpi-icon">
              <CheckCircle2 size={22} />
            </div>
            <div className="admin-kpi-info">
              <span>Available (In Stock)</span>
              <b>{stats.availableProducts}</b>
            </div>
          </div>

          <div className="admin-kpi-card kpi-warning">
            <div className="admin-kpi-icon">
              <AlertTriangle size={22} />
            </div>
            <div className="admin-kpi-info">
              <span>Low-Stock Alerts</span>
              <b>{stats.lowStockProducts}</b>
            </div>
          </div>

          <div className="admin-kpi-card kpi-danger">
            <div className="admin-kpi-icon">
              <XCircle size={22} />
            </div>
            <div className="admin-kpi-info">
              <span>Out-of-Stock</span>
              <b>{stats.outOfStockProducts}</b>
            </div>
          </div>

          <div className="admin-kpi-card">
            <div className="admin-kpi-icon">
              <Layers size={22} />
            </div>
            <div className="admin-kpi-info">
              <span>Total Units in Stock</span>
              <b>{stats.totalUnits}</b>
            </div>
          </div>

          <div className="admin-kpi-card kpi-inactive">
            <div className="admin-kpi-icon">
              <Archive size={22} />
            </div>
            <div className="admin-kpi-info">
              <span>Inactive / Hidden</span>
              <b>{stats.inactiveProducts}</b>
            </div>
          </div>
        </section>

        {/* Table Panel */}
        <section className="admin-table-panel">
          <div className="admin-table-toolbar">
            <div className="admin-filter-group">
              <div className="admin-search-input">
                <Search size={14} />
                <input
                  type="text"
                  placeholder="Search by name, SKU, brand..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  aria-label="Search products"
                />
                {search && (
                  <button
                    onClick={() => setSearch('')}
                    aria-label="Clear product search"
                    style={{ border: 0, background: 'none' }}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              <select
                className="admin-select"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    Category: {c}
                  </option>
                ))}
              </select>

              <select
                className="admin-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
              >
                <option value="All">Status: All</option>
                <option value="In Stock">Status: In Stock</option>
                <option value="Low Stock">Status: Low Stock Alert</option>
                <option value="Out of Stock">Status: Out of Stock</option>
                <option value="Inactive">Status: Inactive / Hidden</option>
              </select>
            </div>

            <div className="admin-filter-group">
              <ArrowUpDown size={14} color="#F3EBDD" />
              <select
                className="admin-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort products"
              >
                <option value="updated">Sort: Last Updated</option>
                <option value="name">Sort: Name (A-Z)</option>
                <option value="sku">Sort: SKU</option>
                <option value="stock-low">Sort: Stock (Lowest first)</option>
                <option value="stock-high">Sort: Stock (Highest first)</option>
                <option value="price-low">Sort: Price (Lowest)</option>
                <option value="price-high">Sort: Price (Highest)</option>
              </select>
            </div>
          </div>

          <div className="admin-table-container">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Product Details</th>
                  <th>SKU / ID</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Available Stock</th>
                  <th>Status</th>
                  <th>Last Updated</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '48px 16px' }}>
                      <Package size={32} color="#F3EBDD" style={{ margin: '0 auto 8px' }} />
                      <p style={{ margin: 0, color: '#F3EBDD' }}>No products match your criteria.</p>
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => {
                    let badgeClass = 'badge-in-stock';
                    let badgeText = 'In Stock';
                    if (!p.isActive) {
                      badgeClass = 'badge-inactive';
                      badgeText = 'Inactive / Hidden';
                    } else if (p.stockQuantity === 0) {
                      badgeClass = 'badge-out-of-stock';
                      badgeText = 'Out of Stock';
                    } else if (p.stockQuantity <= p.lowStockThreshold) {
                      badgeClass = 'badge-low-stock';
                      badgeText = `Low Stock (${p.stockQuantity})`;
                    }

                    return (
                      <tr key={p.id}>
                        <td>
                          <div className="admin-td-product">
                            <div className="admin-product-thumb">
                              {p.imageUrl ? (
                                <img
                                  src={p.imageUrl}
                                  alt={p.name}
                                  onError={(e) => {
                                    (e.target as HTMLElement).style.display = 'none';
                                  }}
                                />
                              ) : (
                                <ImageIcon size={18} color="#F3EBDD" />
                              )}
                            </div>
                            <div className="admin-product-names">
                              <b>{p.name}</b>
                              <small>{p.brand || 'Golden Leaf'}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className="admin-sku-badge">{p.sku}</span>
                        </td>
                        <td>{p.category}</td>
                        <td>
                          <b>{money(p.price)}</b>
                        </td>
                        <td>
                          <b style={{ fontSize: '13px' }}>{p.stockQuantity}</b> units
                        </td>
                        <td>
                          <span className={`admin-status-badge ${badgeClass}`}>
                            {badgeText}
                          </span>
                        </td>
                        <td style={{ fontSize: '11px', color: '#F3EBDD' }}>
                          {new Date(p.updatedAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </td>
                        <td>
                          <div className="admin-table-actions" style={{ justifyContent: 'flex-end' }}>
                            <Link
                              href={`/products/${p.id}`}
                              target="_blank"
                              rel="noreferrer"
                              className="admin-action-btn"
                              title="View on storefront"
                              aria-label={`View ${p.name} on storefront`}
                            >
                              <ExternalLink size={13} />
                            </Link>
                            <button
                              onClick={() => openStockModal(p)}
                              className="admin-action-btn"
                              title="Update stock & audit history"
                              aria-label={`Update stock for ${p.name}`}
                            >
                              <Layers size={13} />
                            </button>
                            <button
                              onClick={() => openEditModal(p)}
                              className="admin-action-btn"
                              title="Edit product"
                              aria-label={`Edit ${p.name}`}
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              onClick={() => setDeleteProductTarget(p)}
                              className="admin-action-btn btn-danger"
                              title="Delete product"
                              aria-label={`Delete ${p.name}`}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Add Product Modal */}
      {addModalOpen && (
        <div className="admin-modal-overlay">
          <div className="admin-modal">
            <div className="admin-modal-head">
              <h2>Add New Product</h2>
              <button
                onClick={() => setAddModalOpen(false)}
                className="icon-btn"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <form className="admin-modal-form" onSubmit={handleAddSubmit}>
              <div className="admin-modal-body">
                {modalError && (
                  <div className="admin-modal-error-banner">
                    <AlertTriangle size={16} />
                    <span>{modalError}</span>
                  </div>
                )}
                <div className="admin-form-grid">
                  <div className="admin-form-field">
                    <label>Product SKU / ID *</label>
                    <input
                      type="text"
                      required
                      value={formData.sku}
                      onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                      placeholder="GL-9001"
                      aria-label="Product SKU"
                    />
                  </div>

                  <div className="admin-form-field">
                    <label>Category *</label>
                    <input
                      type="text"
                      required
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      placeholder="Tobacco, Vape kits, Glass..."
                      aria-label="Category"
                    />
                  </div>

                  <div className="admin-form-field admin-form-full">
                    <label>Product Name *</label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g. Montecristo Classic No. 2"
                      aria-label="Product name"
                    />
                  </div>

                  <div className="admin-form-field">
                    <label>Brand</label>
                    <input
                      type="text"
                      value={formData.brand}
                      onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                      placeholder="e.g. Golden Leaf"
                      aria-label="Brand"
                    />
                  </div>

                  <div className="admin-form-field">
                    <label>Price ($ USD) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                      aria-label="Price"
                    />
                  </div>

                  <div className="admin-form-field">
                    <label>Initial Stock Quantity *</label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      required
                      value={formData.initialStock}
                      onChange={(e) => setFormData({ ...formData, initialStock: e.target.value })}
                      aria-label="Initial stock quantity"
                    />
                    <div className="admin-stock-live-preview">
                      <small style={{ color: '#F3EBDD', fontSize: '10px' }}>Availability Status:</small>
                      {(() => {
                        const sq = parseInt(formData.initialStock || '0', 10) || 0;
                        const th = parseInt(formData.lowStockThreshold || '5', 10) || 5;
                        const st = getLiveStockStatus(sq, th, formData.isActive);
                        return <span className={`admin-status-badge ${st.cls}`}>{st.text}</span>;
                      })()}
                    </div>
                  </div>

                  <div className="admin-form-field">
                    <label>Low Stock Alert Threshold</label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      value={formData.lowStockThreshold}
                      onChange={(e) =>
                        setFormData({ ...formData, lowStockThreshold: e.target.value })
                      }
                      aria-label="Low stock threshold"
                    />
                  </div>

                  <div className="admin-form-field admin-form-full">
                    <label>Description *</label>
                    <textarea
                      required
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Product details, ingredients, compliance notices..."
                      aria-label="Description"
                    />
                  </div>

                  {/* Image Upload Area with preview */}
                  <div className="admin-form-field admin-form-full">
                    <label>Product Image <small style={{ fontWeight: 400, color: '#F3EBDD', textTransform: 'none' }}>(Optional · JPG, JPEG, PNG, WebP up to 5 MB)</small></label>
                    <div className="admin-image-upload-wrapper">
                      <input
                        id="add-product-image-file"
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/jpg"
                        onChange={handleImageFileChange}
                        className="admin-file-input"
                      />
                      <div className="admin-upload-controls">
                        <label htmlFor="add-product-image-file" className="admin-upload-btn">
                          <Upload size={16} />
                          <span>Choose Image File</span>
                        </label>
                        <span className="admin-file-selected-name">
                          {imageFile ? imageFile.name : (formData.imageUrl ? 'Custom URL configured' : 'No image file chosen')}
                        </span>
                        {imageFile && (
                          <small style={{ color: '#F3EBDD' }}>({(imageFile.size / 1024).toFixed(0)} KB)</small>
                        )}
                      </div>

                      {imagePreview ? (
                        <div className="admin-image-preview-card">
                          <div className="admin-preview-img-wrap">
                            <img
                              src={imagePreview}
                              alt="Product preview"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          </div>
                          <div className="admin-preview-meta">
                            <b>Image Preview</b>
                            <small>{imageFile ? `${imageFile.name} (Ready to upload on save)` : formData.imageUrl}</small>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setImageFile(null);
                              setImagePreview('');
                              setFormData({ ...formData, imageUrl: '' });
                            }}
                            className="admin-action-btn btn-danger"
                            title="Remove image"
                            aria-label="Remove image"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <div className="admin-image-fallback-hint">
                          <ImageIcon size={16} color="#D4A72C" />
                          <span>If no image is uploaded, a category illustration will be used automatically.</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="admin-form-field">
                    <label>Badge / Tag</label>
                    <input
                      type="text"
                      value={formData.tag}
                      onChange={(e) => setFormData({ ...formData, tag: e.target.value })}
                      placeholder="Popular, New arrival..."
                      aria-label="Badge or tag"
                    />
                  </div>

                  <div className="admin-form-field" style={{ justifyContent: 'center' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', marginTop: '16px' }}>
                        <input
                          type="checkbox"
                          checked={formData.isActive}
                          onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                          aria-label="Active for sale on storefront"
                        />
                      <span>Active for sale on storefront</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="admin-modal-foot">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="button button-outline"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  id="btn-save-product"
                  className="button button-dark admin-save-btn"
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 size={15} className="spin" />
                      <span>Saving Product...</span>
                    </>
                  ) : (
                    <>
                      <Check size={15} />
                      <span>Save Product</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Product Modal */}
      {editProduct && (
        <div className="admin-modal-overlay">
          <div className="admin-modal">
            <div className="admin-modal-head">
              <h2>Edit Product: {editProduct.name}</h2>
              <button
                onClick={() => setEditProduct(null)}
                className="icon-btn"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <form className="admin-modal-form" onSubmit={handleEditSubmit}>
              <div className="admin-modal-body">
                {modalError && (
                  <div className="admin-modal-error-banner">
                    <AlertTriangle size={16} />
                    <span>{modalError}</span>
                  </div>
                )}
                <div className="admin-form-grid">
                  <div className="admin-form-field">
                    <label>SKU</label>
                    <input
                      type="text"
                      required
                      value={formData.sku}
                      onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                      aria-label="Product SKU"
                    />
                  </div>

                  <div className="admin-form-field">
                    <label>Category *</label>
                    <input
                      type="text"
                      required
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      aria-label="Category"
                    />
                  </div>

                  <div className="admin-form-field admin-form-full">
                    <label>Product Name *</label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      aria-label="Product name"
                    />
                  </div>

                  <div className="admin-form-field">
                    <label>Brand</label>
                    <input
                      type="text"
                      value={formData.brand}
                      onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
                      aria-label="Brand"
                    />
                  </div>

                  <div className="admin-form-field">
                    <label>Price ($ USD) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                      aria-label="Price"
                    />
                  </div>

                  <div className="admin-form-field">
                    <label>Stock Quantity *</label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      required
                      value={formData.initialStock}
                      onChange={(e) => setFormData({ ...formData, initialStock: e.target.value })}
                      aria-label="Stock quantity"
                    />
                    <div className="admin-stock-live-preview">
                      <small style={{ color: '#F3EBDD', fontSize: '10px' }}>Availability Status:</small>
                      {(() => {
                        const sq = parseInt(formData.initialStock || '0', 10) || 0;
                        const th = parseInt(formData.lowStockThreshold || '5', 10) || 5;
                        const st = getLiveStockStatus(sq, th, formData.isActive);
                        return <span className={`admin-status-badge ${st.cls}`}>{st.text}</span>;
                      })()}
                    </div>
                  </div>

                  <div className="admin-form-field">
                    <label>Low Stock Alert Threshold</label>
                    <input
                      type="number"
                      step="1"
                      min="0"
                      value={formData.lowStockThreshold}
                      onChange={(e) =>
                        setFormData({ ...formData, lowStockThreshold: e.target.value })
                      }
                      aria-label="Low stock threshold"
                    />
                  </div>

                  <div className="admin-form-field">
                    <label>Badge / Tag</label>
                    <input
                      type="text"
                      value={formData.tag}
                      onChange={(e) => setFormData({ ...formData, tag: e.target.value })}
                      aria-label="Badge or tag"
                    />
                  </div>

                  <div className="admin-form-field admin-form-full">
                    <label>Description *</label>
                    <textarea
                      required
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      aria-label="Description"
                    />
                  </div>

                  {/* Image Edit Area */}
                  <div className="admin-form-field admin-form-full">
                    <label>Product Photography <small style={{ fontWeight: 400, color: '#F3EBDD', textTransform: 'none' }}>(JPG, JPEG, PNG, WebP up to 5 MB)</small></label>
                    <div className="admin-image-upload-wrapper">
                      <input
                        id="edit-product-image-file"
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/jpg"
                        onChange={handleImageFileChange}
                        className="admin-file-input"
                      />
                      <div className="admin-upload-controls">
                        <label htmlFor="edit-product-image-file" className="admin-upload-btn">
                          <Upload size={16} />
                          <span>Upload New Image</span>
                        </label>
                        <span className="admin-file-selected-name">
                          {imageFile ? imageFile.name : (formData.imageUrl ? 'Current image active' : 'No image chosen')}
                        </span>
                        {imageFile && (
                          <small style={{ color: '#F3EBDD' }}>({(imageFile.size / 1024).toFixed(0)} KB)</small>
                        )}
                      </div>

                      {imagePreview && (
                        <div className="admin-image-preview-card">
                          <div className="admin-preview-img-wrap">
                            <img
                              src={imagePreview}
                              alt="Product preview"
                              onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                              }}
                            />
                          </div>
                          <div className="admin-preview-meta">
                            <b>{imageFile ? 'New Image Ready to Upload' : 'Current Product Image'}</b>
                            <small>{imageFile ? imageFile.name : formData.imageUrl || 'Default Image'}</small>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setImageFile(null);
                              setImagePreview('');
                              setFormData({ ...formData, imageUrl: '' });
                            }}
                            className="admin-action-btn btn-danger"
                            title="Remove image"
                            aria-label="Remove image"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="admin-form-field admin-form-full">
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={formData.isActive}
                          onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                          aria-label="Active for sale on storefront"
                        />
                      <span>Active for sale on public storefront</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="admin-modal-foot">
                <button
                  type="button"
                  onClick={() => setEditProduct(null)}
                  className="button button-outline"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  id="btn-edit-save-product"
                  className="button button-dark admin-save-btn"
                  disabled={submitting}
                >
                  {submitting ? (
                    <>
                      <Loader2 size={15} className="spin" />
                      <span>Saving Changes...</span>
                    </>
                  ) : (
                    <>
                      <Check size={15} />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {stockProduct && (
        <div className="admin-modal-overlay">
          <div className="admin-modal">
            <div className="admin-modal-head">
              <div>
                <h2>Update Inventory: {stockProduct.name}</h2>
                <small style={{ color: '#F3EBDD' }}>SKU: {stockProduct.sku}</small>
              </div>
              <button
                onClick={() => setStockProduct(null)}
                className="icon-btn"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <form className="admin-modal-form" onSubmit={handleStockSubmit}>
              <div className="admin-modal-body">
                <div style={{ display: 'flex', gap: '16px', background: 'rgba(74,46,29,.55)', padding: '14px', marginBottom: '16px', border: '1px solid rgba(212,167,44,.35)' }}>
                  <div>
                    <span style={{ fontSize: '10px', color: '#F3EBDD', textTransform: 'uppercase' }}>Current Stock</span>
                    <div style={{ fontSize: '20px', fontWeight: 700, color: '#FFFFFF' }}>
                      {stockProduct.stockQuantity} units
                    </div>
                  </div>
                  <div style={{ borderLeft: '1px solid rgba(212,167,44,.35)', paddingLeft: '16px' }}>
                    <span style={{ fontSize: '10px', color: '#F3EBDD', textTransform: 'uppercase' }}>Resulting Stock</span>
                    <div style={{ fontSize: '20px', fontWeight: 700, color: '#D4A72C' }}>
                      {stockMode === 'set'
                        ? stockAmount
                        : stockMode === 'increase'
                        ? stockProduct.stockQuantity + stockAmount
                        : Math.max(0, stockProduct.stockQuantity - stockAmount)}{' '}
                      units
                    </div>
                  </div>
                </div>

                <div className="admin-form-field" style={{ marginBottom: '14px' }}>
                  <label>Adjustment Type</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                    <button
                      type="button"
                      className={`button ${stockMode === 'set' ? 'button-dark' : 'button-outline'}`}
                      style={{ minHeight: '36px', fontSize: '11px' }}
                      onClick={() => setStockMode('set')}
                    >
                      Set Exact
                    </button>
                    <button
                      type="button"
                      className={`button ${stockMode === 'increase' ? 'button-dark' : 'button-outline'}`}
                      style={{ minHeight: '36px', fontSize: '11px' }}
                      onClick={() => setStockMode('increase')}
                    >
                      + Receive Delivery
                    </button>
                    <button
                      type="button"
                      className={`button ${stockMode === 'decrease' ? 'button-dark' : 'button-outline'}`}
                      style={{ minHeight: '36px', fontSize: '11px' }}
                      onClick={() => setStockMode('decrease')}
                    >
                      - Manual Reduction
                    </button>
                  </div>
                </div>

                <div className="admin-form-field" style={{ marginBottom: '14px' }}>
                  <label>
                    {stockMode === 'set'
                      ? 'New Exact Stock Quantity'
                      : stockMode === 'increase'
                      ? 'Quantity Received'
                      : 'Quantity to Remove'}
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="0"
                    required
                    value={stockAmount}
                    onChange={(e) => setStockAmount(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    aria-label="Stock amount"
                  />
                </div>

                <div className="admin-form-field">
                  <label>Adjustment Reason (Required for audit log)</label>
                  <input
                    type="text"
                    required
                    value={stockReason}
                    onChange={(e) => setStockReason(e.target.value)}
                    placeholder="e.g. Weekly vendor delivery, Physical inventory count, Damaged goods..."
                    aria-label="Adjustment reason"
                  />
                </div>

                {/* Audit Movement History */}
                <div className="admin-movement-history">
                  <h4>Stock Movement History</h4>
                  {stockLoading ? (
                    <div style={{ textAlign: 'center', padding: '16px', color: '#F3EBDD' }}>
                      <Loader2 size={16} className="spin" style={{ margin: '0 auto 6px' }} />
                      <small>Loading history...</small>
                    </div>
                  ) : stockMovements.length === 0 ? (
                    <p style={{ margin: 0, fontSize: '11px', color: '#F3EBDD' }}>
                      No prior stock adjustments logged for this item.
                    </p>
                  ) : (
                    stockMovements.slice(0, 5).map((m) => (
                      <div key={m.id} className="admin-movement-item">
                        <div>
                          <b>{m.reason}</b>
                          <div style={{ fontSize: '10px', color: '#F3EBDD' }}>
                            {new Date(m.createdAt).toLocaleString()} · {m.actorName || 'Admin'}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <span
                            className={
                              m.delta >= 0
                                ? 'admin-movement-delta-pos'
                                : 'admin-movement-delta-neg'
                            }
                          >
                            {m.delta >= 0 ? `+${m.delta}` : m.delta}
                          </span>
                          <div style={{ fontSize: '10px', color: '#F3EBDD' }}>
                            → {m.newQuantity} left
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="admin-modal-foot">
                <button
                  type="button"
                  onClick={() => setStockProduct(null)}
                  className="button button-outline"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button type="submit" className="button button-dark" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 size={14} className="spin" />
                      <span>Updating Stock...</span>
                    </>
                  ) : (
                    <span>Confirm Stock Update</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteProductTarget && (
        <div className="admin-modal-overlay">
          <div className="admin-modal" style={{ maxWidth: '480px' }}>
            <div className="admin-modal-head">
              <h2>Confirm Deletion</h2>
              <button
                onClick={() => setDeleteProductTarget(null)}
                className="icon-btn"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="admin-modal-body">
              <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                <ShieldAlert size={28} color="#ba382d" style={{ flexShrink: 0 }} />
                <div>
                  <p style={{ margin: '0 0 8px', fontSize: '13px', color: '#FFFFFF' }}>
                    Are you sure you want to delete <b>{deleteProductTarget.name}</b> (SKU: {deleteProductTarget.sku})?
                  </p>
                  <p style={{ margin: 0, fontSize: '11px', color: '#F3EBDD', lineHeight: 1.6 }}>
                    If this item is referenced in previous customer orders, it will be safely archived and hidden from public sale rather than causing database reference errors.
                  </p>
                </div>
              </div>
            </div>
            <div className="admin-modal-foot">
              <button
                type="button"
                onClick={() => setDeleteProductTarget(null)}
                className="button button-outline"
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteSubmit}
                className="button button-dark"
                style={{ background: '#ba382d', borderColor: '#ba382d' }}
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 size={14} className="spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <span>Delete Product</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {shareModalOpen && (
        <div className="admin-modal-overlay">
          <div className="admin-modal" style={{ maxWidth: '600px' }}>
            <div className="admin-modal-head">
              <h2>Share Live Catalogue</h2>
              <button onClick={() => setShareModalOpen(false)} className="icon-btn" aria-label="Close share catalogue dialog">
                <X size={18} />
              </button>
            </div>
            <div className="admin-modal-body">
              <p style={{ margin: '0 0 18px', fontSize: '12px', lineHeight: 1.7, color: '#F3EBDD' }}>
                Generate a private link clients can open without an account. It always shows current active products, prices and images. Links expire after 30 days and can be revoked at any time.
              </p>

              {shareUrl ? (
                <div style={{ padding: '14px', border: '1px solid rgba(212,167,44,.4)', background: 'rgba(212,167,44,.06)', marginBottom: '18px' }}>
                  <label htmlFor="share-catalogue-url" style={{ display: 'block', fontSize: '10px', letterSpacing: '.12em', textTransform: 'uppercase', color: '#D4A72C', marginBottom: '8px' }}>
                    Your shareable link
                  </label>
                  <input id="share-catalogue-url" readOnly value={shareUrl} onFocus={(e) => e.currentTarget.select()} style={{ width: '100%', height: '38px', padding: '0 10px', background: '#101010', border: '1px solid rgba(212,167,44,.3)', color: '#F3EBDD', fontSize: '11px' }} />
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' }}>
                    <button type="button" onClick={copyShareLink} className="button button-dark"><Copy size={14} /> Copy link</button>
                    <button type="button" onClick={shareCatalogue} className="button button-outline"><MessageCircle size={14} /> WhatsApp / Share</button>
                    <a className="button button-outline" href={`mailto:?subject=${encodeURIComponent('Golden Leaf Product Catalogue')}&body=${encodeURIComponent(`Here is the live Golden Leaf product catalogue: ${shareUrl}`)}`}><Mail size={14} /> Email</a>
                  </div>
                </div>
              ) : (
                <button type="button" onClick={() => generateShareLink()} disabled={shareLoading} className="button button-dark" style={{ marginBottom: '18px' }}>
                  {shareLoading ? <Loader2 size={14} className="spin" /> : <Link2 size={14} />}
                  <span>Generate shareable link</span>
                </button>
              )}

              <div style={{ borderTop: '1px solid rgba(212,167,44,.2)', paddingTop: '14px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '10px' }}>
                  <b style={{ fontSize: '11px', color: '#F3EBDD' }}>Issued links</b>
                  <button type="button" onClick={loadShareLinks} className="button button-outline" style={{ minHeight: '30px', fontSize: '10px' }}><RefreshCw size={12} /> Refresh</button>
                </div>
                {shareLinks.length === 0 ? (
                  <p style={{ fontSize: '11px', color: 'rgba(243,235,221,.6)' }}>No links have been generated yet.</p>
                ) : (
                  <div style={{ display: 'grid', gap: '8px' }}>
                    {shareLinks.map((item) => {
                      const expired = new Date(item.expiresAt).getTime() <= Date.now();
                      const active = !item.revokedAt && !expired;
                      return (
                        <div key={item.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', padding: '10px 12px', border: '1px solid rgba(212,167,44,.16)' }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontFamily: 'monospace', fontSize: '11px', color: active ? '#D4A72C' : 'rgba(243,235,221,.45)' }}>...{item.tokenSuffix}</div>
                            <div style={{ fontSize: '9px', color: 'rgba(243,235,221,.55)', marginTop: '4px' }}>
                              {item.revokedAt ? 'Revoked' : expired ? 'Expired' : 'Active'} · created {new Date(item.createdAt).toLocaleDateString()} · expires {new Date(item.expiresAt).toLocaleDateString()}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                            {active && (
                              <button type="button" onClick={() => generateShareLink(item.id)} disabled={shareLoading} className="button button-outline" style={{ minHeight: '30px', fontSize: '10px' }} title="Revoke this link and issue a replacement">
                                <RotateCcw size={12} /> Replace
                              </button>
                            )}
                            {!item.revokedAt && (
                              <button type="button" onClick={() => revokeShareLink(item.id)} disabled={shareLoading} className="button button-outline" style={{ minHeight: '30px', fontSize: '10px', color: '#e08b7d', borderColor: 'rgba(224,139,125,.5)' }}>
                                <Trash2 size={12} /> Revoke
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
            <div className="admin-modal-foot">
              <button type="button" onClick={() => setShareModalOpen(false)} className="button button-outline">Close</button>
            </div>
          </div>
        </div>
      )}

      {excelManagerOpen && <InventorySpreadsheetPanel total={products.length} filteredIds={filteredProducts.map(p => p.id)} onRefresh={refreshData} onClose={() => setExcelManagerOpen(false)} />}
      {exportModalOpen && <div className="admin-modal-overlay"><section className="admin-modal" role="dialog" aria-modal="true" aria-label="Download products" style={{maxWidth: 540}}>
        <div className="admin-modal-head"><h2>Download Products</h2><button type="button" className="icon-btn" disabled={!!exporting} onClick={() => setExportModalOpen(false)} aria-label="Close"><X size={18} /></button></div>
        <div className="admin-modal-body"><div className="admin-form-field"><label htmlFor="export-scope">Products to download</label><select id="export-scope" value={exportScope} disabled={!!exporting} onChange={e => setExportScope(e.target.value as 'all' | 'filtered')}><option value="filtered">Current filtered products ({filteredProducts.length})</option><option value="all">All products ({products.length})</option></select></div><div style={{display:'flex', flexWrap:'wrap', gap:8, marginTop:12}}>{(['pdf','xlsx','docx'] as const).map(format => <button key={format} type="button" className="button button-outline" disabled={!!exporting} onClick={() => handleExport(format)}>{exporting === format ? <Loader2 size={14} className="spin" /> : <Download size={14} />} {format.toUpperCase()}</button>)}</div><p style={{fontSize:12, marginTop:12}}>For the import-compatible inventory Excel file, use Excel Import / Export.</p>{exportError && <p role="alert">{exportError}</p>}</div>
        <div className="admin-modal-foot"><button type="button" className="button button-outline" disabled={!!exporting} onClick={() => setExportModalOpen(false)}>Close</button></div>
      </section></div>}
      {/* Toast Notification */}
      {toast && (
        <div className="toast" role="status">
          <span
            className="toast-check"
            style={{
              background: toast.type === 'success' ? '#78804A' : '#ba382d',
            }}
          >
            {toast.type === 'success' ? <Check size={14} /> : <AlertTriangle size={14} />}
          </span>
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} aria-label="Dismiss toast">
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
