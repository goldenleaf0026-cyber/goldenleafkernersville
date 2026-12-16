import type { NextConfig } from 'next';
const nextConfig: NextConfig = { poweredByHeader: false, serverExternalPackages: ['pdfkit', 'exceljs', 'docx'], images: { remotePatterns: [{ protocol: 'https', hostname: '**.public.blob.vercel-storage.com' }] } };
export default nextConfig;
