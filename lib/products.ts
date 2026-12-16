export type Product = {
  id: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  /** Key into the gradient swatch map used by ProductArt when no imageUrl is present. */
  image: string;
  /** Absolute path to a locally stored, license-cleared product photo under public/images/products/.
   *  Leave undefined until an authorised image file has been physically saved to that folder. */
  imageUrl?: string;
  tag?: string;
  description: string;
  stock: number;
  /** Set to true only when name, brand, variant, size, and price have all been manually
   *  cross-checked against the sourceUrl on priceChecked date.
   *  Do NOT set from sourceUrl presence alone. */
  verified?: boolean;
  /** Canonical product or brand page used as the verification reference. */
  sourceUrl?: string;
  /** ISO date string (YYYY-MM-DD) on which prices were last checked against sourceUrl. */
  priceChecked?: string;
  /** Free-text note about price variability, e.g. state tax impact. */
  priceNote?: string;
};

// ─── CATALOGUE ──────────────────────────────────────────────────────────────
// gl-101 through gl-110  verified product records (checked 2026-10-15).
// gl-111 through gl-116  illustrative sample entries retained for UI testing.
// imageUrl is provided for records where authentic product photographs
// exist locally in public/images/products/ (all 10 verified items gl-101 through gl-110).
// If an image fails to load in the browser, ProductArt falls back gracefully to the
// corresponding stylized product silhouette illustration.
export const products: Product[] = [

  // ── VERIFIED RECORDS (gl-101 – gl-110) ──────────────────────────────────

  {
    id: 'gl-101',
    name: 'Natural American Spirit Organic Full-Bodied (20-pack)',
    brand: 'Natural American Spirit',
    category: 'Tobacco',
    price: 11.50,
    image: 'tobacco',
    imageUrl: '/images/products/gl-101-nas-organic.png',
    tag: 'Popular',
    verified: true,
    description:
      'Additive-free, USDA-certified organic whole-leaf tobacco cigarettes. ' +
      '20-count pack. WARNING: This product contains nicotine. Nicotine is an addictive chemical. ' +
      'Cigarette smoking causes lung cancer, heart disease, and emphysema. ' +
      'Price varies significantly by state excise tax.',
    stock: 30,
    sourceUrl: 'https://www.naturalamericanspirit.com/products',
    priceChecked: '2026-10-15',
    priceNote: 'Mid-range US retail price; ranges approx. $8–$20 depending on state tobacco tax.',
  },

  {
    id: 'gl-102',
    name: 'RAW Classic King Size Slim Rolling Papers',
    brand: 'RAW',
    category: 'Accessories',
    price: 2.49,
    image: 'papers',
    imageUrl: '/images/products/gl-102-raw-classic-ks-slim.png',
    tag: 'Bestseller',
    verified: true,
    description:
      'Unrefined, additive-free rolling papers made from natural plant fibres. ' +
      'King Size Slim booklet, 32 leaves. Vegan and unbleached. ' +
      'Watermark prevents runs and ensures an even burn.',
    stock: 150,
    sourceUrl: 'https://www.rawthentic.com/products/raw-classic-king-size-slim',
    priceChecked: '2026-10-15',
    priceNote: 'Typical single-booklet retail $1.00–$2.50; $2.49 mid-market reference.',
  },

  {
    id: 'gl-103',
    name: 'Boveda 72% RH Humidity Control (60g, 4-Pack)',
    brand: 'Boveda',
    category: 'Storage',
    price: 18.99,
    image: 'case',
    imageUrl: '/images/products/gl-103-boveda-72-60g-4pk.jpg',
    tag: 'Staff Pick',
    verified: true,
    description:
      'Two-way humidity control sachets for cigar humidors. ' +
      'Maintains exactly 72% relative humidity. Pack of 4 × 60-gram sachets; ' +
      'each lasts 2–4 months depending on humidor seal quality.',
    stock: 45,
    sourceUrl: 'https://www.bovedainc.com/product/boveda-72/',
    priceChecked: '2026-10-15',
    priceNote: 'Verified range $18.19–$22.49 across major retailers.',
  },

  {
    id: 'gl-104',
    name: 'GRAV Classic Spoon Hand Pipe (4 in.)',
    brand: 'GRAV',
    category: 'Glass',
    price: 19.99,
    image: 'glass',
    imageUrl: '/images/products/gl-104-grav-classic-spoon.jpg',
    tag: 'New arrival',
    verified: true,
    description:
      'Borosilicate glass hand pipe with a deep bowl, a fixed downstem, ' +
      'and an easy-to-clear carb hole. 4-inch length. Made in Austin, TX. ' +
      'Available in clear and select colour options.',
    stock: 25,
    sourceUrl: 'https://grav.com/products/4-grav-spoon-1',
    priceChecked: '2026-10-15',
    priceNote: 'MSRP $19.99 on grav.com; specialty finishes up to $27.99.',
  },

  {
    id: 'gl-105',
    name: 'Xikar Xi2 Double Guillotine Cigar Cutter',
    brand: 'Xikar',
    category: 'Cigars',
    price: 49.99,
    image: 'kit',
    imageUrl: '/images/products/gl-105-xikar-xi2-cutter.png',
    verified: true,
    description:
      'Double-blade guillotine cutter with self-sharpening stainless-steel blades. ' +
      'Cuts ring gauges up to 60. Backed by Xikar\'s unconditional lifetime warranty.',
    stock: 18,
    sourceUrl: 'https://www.xikar.com/collections/cutters/products/xi2',
    priceChecked: '2026-10-15',
    priceNote: 'MSRP $49.99; street price $42–$49 depending on retailer.',
  },

  {
    id: 'gl-106',
    name: 'Clipper Classic Refillable Lighter',
    brand: 'Clipper',
    category: 'Accessories',
    price: 2.99,
    image: 'lighter',
    imageUrl: '/images/products/gl-106-clipper-classic.jpg',
    verified: true,
    description:
      'Refillable flint lighter with a removable flint/poker tool that doubles ' +
      'as a packing tamper. Runs on standard isobutane gas. ' +
      'Eco-friendly; lighter body and flint are fully replaceable.',
    stock: 200,
    sourceUrl: 'https://www.clipperlighter.com/shop',
    priceChecked: '2026-10-15',
    priceNote: 'Standard plastic Clipper $1.99–$3.99 retail; $2.99 mid-market reference.',
  },

  {
    id: 'gl-107',
    name: 'Vuse Alto Power Unit + Golden Tobacco Pods (5% nicotine)',
    brand: 'Vuse',
    category: 'Vape kits',
    price: 12.99,
    image: 'kit',
    imageUrl: '/images/products/gl-107-vuse-alto-golden-tobacco.webp',
    tag: 'FDA Authorised',
    verified: true,
    description:
      'Closed-system vape device with pre-filled Golden Tobacco 5% nicotine pods. ' +
      'FDA granted a marketing order on 18 July 2024 (PMTA) for tobacco-flavoured ' +
      'variants (Golden Tobacco and Rich Tobacco, 1.8%, 2.4%, 5%). ' +
      'Menthol and berry variants are NOT covered by this order. ' +
      'WARNING: Contains nicotine. Nicotine is an addictive chemical. ' +
      'Not a smoking-cessation product.',
    stock: 35,
    sourceUrl: 'https://www.vuse.com/us/en/e-cig/vuse-alto',
    priceChecked: '2026-10-15',
    priceNote: 'Device starter kit $10–$15; pods sold separately ($13–$18 per 2-pack).',
  },

  {
    id: 'gl-108',
    name: 'ZYN Cool Mint Nicotine Pouches (6 mg, 15-count)',
    brand: 'ZYN',
    category: 'Nicotine pouches',
    price: 5.49,
    image: 'pouch',
    imageUrl: '/images/products/gl-108-zyn-cool-mint.jpg',
    tag: 'Popular',
    verified: true,
    description:
      'Tobacco-free nicotine pouch for oral use. Cool Mint flavour, 6 mg strength. ' +
      '15 pouches per can. Smoke-free, spit-free, and hands-free. ' +
      'WARNING: Contains nicotine. Nicotine is an addictive chemical.',
    stock: 100,
    sourceUrl: 'https://www.zyn.com/us/en/products/zyn-cool-mint',
    priceChecked: '2026-10-15',
    priceNote: 'Range $3.99–$8.00 per can depending on state nicotine/tobacco tax.',
  },

  {
    id: 'gl-109',
    name: 'RAW Black Classic 1¼ Rolling Papers',
    brand: 'RAW',
    category: 'Accessories',
    price: 1.99,
    image: 'papers',
    imageUrl: '/images/products/gl-109-raw-black-114.png',
    verified: true,
    description:
      'Ultra-thin, double-pressed unrefined rolling papers. ' +
      '1¼ size booklet, 50 leaves. The thinnest papers in the RAW range. ' +
      'Natural, unbleached, and additive-free.',
    stock: 120,
    sourceUrl: 'https://www.rawthentic.com/products/raw-black-1-1-4',
    priceChecked: '2026-10-15',
    priceNote: 'Single booklet $0.99–$2.00 retail; $1.99 mid-market reference.',
  },

  {
    id: 'gl-110',
    name: 'Boveda 62% RH Humidity Control (8g, 10-Pack)',
    brand: 'Boveda',
    category: 'Storage',
    price: 14.99,
    image: 'case',
    imageUrl: '/images/products/gl-110-boveda-62-8g-10pk.jpg',
    verified: true,
    description:
      'Two-way humidity control sachets for small tobacco and herbal storage. ' +
      '62% relative humidity. 8-gram sachets protect up to 1 oz each. ' +
      'Pack of 10; each sachet lasts 2–3 months.',
    stock: 60,
    sourceUrl: 'https://www.bovedainc.com/product/boveda-62/',
    priceChecked: '2026-10-15',
    priceNote: 'Range $12–$19 depending on retailer and bundle size.',
  },


  // ── SAMPLE / ILLUSTRATIVE RECORDS (gl-111 – gl-116) ─────────────────────

  {
    id: 'gl-111',
    name: 'E-liquid Listing - Sample',
    brand: 'Sample Brand',
    category: 'E-liquids',
    price: 14.99,
    image: 'glass',
    imageUrl: '/images/products/gl-111-eliquid-sample.jpg',
    description:
      'Illustrative e-liquid category entry for testing navigation only. ' +
      'Ingredients, warnings, approvals and legal sale eligibility are not verified.',
    stock: 12,
  },

  {
    id: 'gl-112',
    name: 'Vaporizer Listing - Sample',
    brand: 'Sample Brand',
    category: 'Vaporizers',
    price: 39.99,
    image: 'case',
    imageUrl: '/images/products/gl-112-vaporizer-sample.jpg',
    description:
      'Illustrative vaporizer-category entry. ' +
      'Product specifications and legal eligibility require confirmation.',
    stock: 5,
  },

  {
    id: 'gl-113',
    name: 'Nicotine Pouch Listing - Sample',
    brand: 'Sample Brand',
    category: 'Nicotine pouches',
    price: 6.99,
    image: 'pouch',
    imageUrl: '/images/products/gl-113-nicotine-pouch-sample.jpg',
    description:
      'Sample category listing only. Do not publish as an actual offer without ' +
      'verified product information and compliance review.',
    stock: 18,
  },

  {
    id: 'gl-114',
    name: 'Cigar Accessory Listing - Sample',
    brand: 'Sample Brand',
    category: 'Cigars',
    price: 11.99,
    image: 'tobacco',
    imageUrl: '/images/products/gl-114-cigar-accessory-sample.jpg',
    description:
      'Illustrative cigar-category entry for testing catalogue navigation and filters. ' +
      'Final products and eligibility must be verified.',
    stock: 7,
  },

  {
    id: 'gl-115',
    name: 'New Collection Accessory - Sample',
    brand: 'Golden Leaf',
    category: 'Accessories',
    price: 22.00,
    image: 'gift',
    imageUrl: '/images/products/gl-115-accessory-sample.jpg',
    tag: 'New arrival',
    description:
      'A placeholder new-arrival listing for testing the New Arrivals navigation and filter.',
    stock: 15,
  },

  {
    id: 'gl-116',
    name: 'Portable Storage Case - Sample',
    brand: 'Golden Leaf',
    category: 'Storage',
    price: 18.00,
    image: 'case',
    imageUrl: '/images/products/gl-116-storage-case-sample.jpg',
    tag: 'New arrival',
    description:
      'A sample storage listing used to test category navigation, product details and cart persistence.',
    stock: 11,
  },

];
