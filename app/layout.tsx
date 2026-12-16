import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import './globals.css';
import './redesign.css';
import './advanced-motion.css';
import './marketplace.css';
import './entry-popups.css';
import AgeGate from '@/components/age-gate';

export const metadata: Metadata = {
  title: 'Golden Leaf Tobacco & Vape | Kernersville, NC',
  description: 'Golden Leaf Tobacco & Vape — located at 2020 W Mountain St, Kernersville, NC 27284. Browse our catalogue of tobacco, vape kits, disposables, e-liquids, cigars, and accessories.',
  robots: { index: false, follow: false },
};

const localBusinessSchema = {
  '@context': 'https://schema.org',
  '@type': 'TobaccoStore',
  name: 'Golden Leaf Tobacco & Vape',
  address: {
    '@type': 'PostalAddress',
    streetAddress: '2020 W Mountain St',
    addressLocality: 'Kernersville',
    addressRegion: 'NC',
    postalCode: '27284',
    addressCountry: 'US',
  },
  url: 'https://goldenleaf-vape.com',
  hasMap: 'https://maps.app.goo.gl/9AX2gYnXsv5o8ho2A',
};

export default async function RootLayout({ children }: Readonly<{children: React.ReactNode}>) {
  const cookieStore = await cookies();
  const isVerified = cookieStore.get('gl-age-verified-v2')?.value === 'yes';

  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessSchema) }}
        />
      </head>
      <body><AgeGate isVerifiedInitially={isVerified}>{children}</AgeGate></body>
    </html>
  );
}
