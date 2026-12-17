'use client';

import { useRef, useState } from 'react';
import { Download, FileSpreadsheet, Upload, Loader2, X } from 'lucide-react';
import type { ImportResult, PreviewResult, RowIssue } from '@/lib/inventory-spreadsheet';

const endpoint = '/api/admin/products/spreadsheet';
const BATCH = 10;

async function responseError(res: Response) {
  const data = await res.json().catch(() => ({}));
  return new Error(data.error || `Request failed (${res.status}).`);
}
async function saveFile(res: Response, fallback: string) {
  if (!res.ok) throw await responseError(res);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = res.headers.get('content-disposition')?.match(/filename="([^"\r\n]+)"/)?.[1] || fallback;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Issues({ title, issues }: { title: string; issues: RowIssue[] }) {
  if (!issues.length) return null;
  return <details style={{ marginTop: 12 }}><summary>{title} ({issues.length})</summary><div style={{ maxHeight: 200, overflow: 'auto', marginTop: 8 }}>
    {issues.map((issue, i) => <p key={`${issue.row}-${i}`} style={{ margin: '5px 0', fontSize: 12, overflowWrap: 'anywhere' }}>Row {issue.row} {issue.sku ? `· ${issue.sku}` : ''}: {issue.message}</p>)}
  </div></details>;
}

export default function InventorySpreadsheetPanel({ total, filteredIds, onRefresh, onClose }: { total: number; filteredIds: string[]; onRefresh: () => Promise<void>; onClose: () => void }) {
  const [rowCount, setRowCount] = useState('100');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const running = useRef(false);
  const count = Number(rowCount);
  const validCount = Number.isInteger(count) && count >= 1 && count <= 1000;
  const run = async (label: string, fn: () => Promise<void>) => {
    if (running.current) return;
    running.current = true; setBusy(label); setError('');
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : 'Request failed.'); }
    finally { running.current = false; setBusy(''); }
  };
  const downloadTemplate = () => run('template', async () => {
    await saveFile(await fetch(`${endpoint}?mode=template&rows=${count}`, { cache: 'no-store' }), `GoldenLeaf_Product_Template_${count}.xlsx`);
  });
  const exportAll = () => run('export', async () => {
    await saveFile(await fetch(`${endpoint}?mode=export`, { cache: 'no-store' }), 'GoldenLeaf_Inventory.xlsx');
  });
  const exportFiltered = () => run('export', async () => {
    await saveFile(await fetch(`${endpoint}?action=export`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: filteredIds }) }), 'GoldenLeaf_Filtered_Inventory.xlsx');
  });
  const previewFile = () => run('preview', async () => {
    if (!file) return;
    setPreview(null); setResult(null); setProgress(0);
    const form = new FormData(); form.append('file', file);
    const res = await fetch(`${endpoint}?action=preview`, { method: 'POST', body: form });
    if (!res.ok) throw await responseError(res);
    setPreview(await res.json());
  });
  const importProducts = () => run('import', async () => {
    if (!preview?.rows.length) return;
    const combined: ImportResult = { created: 0, skipped: [...preview.skipped], errors: [...preview.errors] };
    setResult(combined); setProgress(0);
    try {
      for (let i = 0; i < preview.rows.length; i += BATCH) {
        const batch = preview.rows.slice(i, i + BATCH);
        const res = await fetch(`${endpoint}?action=import`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rows: batch }) });
        if (!res.ok) throw await responseError(res);
        const data: ImportResult = await res.json();
        combined.created += data.created;
        combined.skipped.push(...data.skipped);
        combined.errors.push(...data.errors);
        setResult({ ...combined, skipped: [...combined.skipped], errors: [...combined.errors] });
        setProgress(i + batch.length);
      }
    } catch (e) {
      throw new Error(`${e instanceof Error ? e.message : 'Import interrupted.'} Some rows may already be saved. Preview the same file again to continue safely.`);
    } finally {
      setPreview(null);
      await onRefresh();
    }
  });

  return <div className="admin-modal-overlay"><section className="admin-modal" role="dialog" aria-modal="true" aria-labelledby="inventory-excel-heading" style={{ maxWidth: 760 }}>
    <div className="admin-modal-head"><h2 id="inventory-excel-heading"><FileSpreadsheet size={20} style={{ verticalAlign: 'middle', marginRight: 8 }} /> Excel Import &amp; Export</h2><button className="icon-btn" type="button" onClick={onClose} disabled={!!busy} aria-label="Close Excel manager"><X size={18} /></button></div>
    <div className="admin-modal-body" style={{ display: 'grid', gap: 20 }}>
      <div style={{ padding: 14, border: '1px solid rgba(212,167,44,.25)', borderRadius: 8 }}><strong>Current catalogue: {total.toLocaleString()} products</strong><p style={{ fontSize: 12, margin: '8px 0 12px' }}>Download inventory with product names, prices, stock, SKUs and image URLs.</p><div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}><button type="button" className="button button-dark" disabled={!!busy} onClick={exportAll}><Download size={15} /> Export all ({total})</button><button type="button" className="button button-outline" disabled={!!busy || !filteredIds.length} onClick={exportFiltered}><Download size={15} /> Export filtered ({filteredIds.length})</button></div></div>
      <div className="admin-form-field"><label htmlFor="excel-template-rows">Number of products in blank template</label><div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}><input id="excel-template-rows" type="number" min={1} max={1000} step={1} value={rowCount} disabled={!!busy} onChange={e => setRowCount(e.target.value)} style={{ width: 130 }} />{[25,50,100,250,500,1000].map(n => <button key={n} type="button" className="button button-outline" disabled={!!busy} onClick={() => setRowCount(String(n))}>{n}</button>)}</div><button type="button" className="button button-dark" disabled={!!busy || !validCount} onClick={downloadTemplate}><Download size={15} /> Download {validCount ? count : ''}-row Excel template</button><small>Choose 1–1,000 product rows. The workbook includes column headings and instructions.</small></div>
      <div className="admin-form-field"><label htmlFor="excel-import-file">Import products from Excel</label><input id="excel-import-file" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={!!busy} onChange={e => { setFile(e.target.files?.[0] || null); setPreview(null); setResult(null); setError(''); setProgress(0); }} /><small>Maximum 1,000 populated rows, 3 MiB. New SKUs are added; existing products are not changed. Image URLs only.</small><button type="button" className="button button-outline" disabled={!!busy || !file} onClick={previewFile}><Upload size={15} /> Validate &amp; preview</button></div>
      {preview && <div style={{ border: '1px solid rgba(212,167,44,.35)', borderRadius: 8, padding: 14 }}><strong>Preview: {preview.total} populated rows</strong><p>{preview.rows.length} ready to add · {preview.skipped.length} skipped · {preview.errors.length} invalid</p><div style={{ overflowX: 'auto', maxHeight: 220 }}><table style={{ width: '100%', fontSize: 12, textAlign: 'left' }}><thead><tr><th>Row</th><th>SKU</th><th>Product</th><th>Price</th><th>Stock</th></tr></thead><tbody>{preview.rows.slice(0, 20).map(({ row, product }) => <tr key={row}><td>{row}</td><td>{product.sku}</td><td>{product.name}</td><td>${product.price.toFixed(2)}</td><td>{product.initialStock}</td></tr>)}</tbody></table></div>{preview.rows.length > 20 && <small>Showing the first 20 valid rows.</small>}<Issues title="Skipped rows" issues={preview.skipped} /><Issues title="Rows to correct" issues={preview.errors} /><button type="button" className="button button-dark" disabled={!!busy || !preview.rows.length} onClick={importProducts} style={{ marginTop: 12 }}>Add {preview.rows.length} valid products</button></div>}
      {busy && <p role="status"><Loader2 size={15} className="spin" /> {busy === 'import' ? `Importing: ${progress} of ${preview?.rows.length ?? progress} rows processed` : 'Processing workbook…'}</p>}
      {result && <div role="status" style={{ padding: 14, border: '1px solid rgba(212,167,44,.25)' }}><strong>{busy === 'import' ? 'Import progress' : 'Import result'}: {result.created} added</strong><p>{result.skipped.length} skipped · {result.errors.length} errors</p><Issues title="Skipped rows" issues={result.skipped} /><Issues title="Error details" issues={result.errors} /></div>}
      {error && <p role="alert" style={{ color: '#f2a39a', overflowWrap: 'anywhere' }}>{error}</p>}
    </div><div className="admin-modal-foot"><button className="button button-outline" type="button" disabled={!!busy} onClick={onClose}>Close</button></div>
  </section></div>;
}
