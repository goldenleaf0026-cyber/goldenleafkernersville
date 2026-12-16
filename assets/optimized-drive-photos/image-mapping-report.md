# Drive Photo Mapping Report — Golden Leaf (migration-test prep)

Source folder: Google Drive "TB and vape" (publicly accessible; download authorized in task)
Downloaded: 2026-11-16, 10 files, originals preserved untouched in `assets/incoming-drive-photos/`
Optimized WebP versions in `assets/optimized-drive-photos/` (detail ≤1200px, thumb ≤480px)

## Verdict up front
All 10 Drive images are **store/environment photographs**, not individual product shots.
**No image can be safely mapped to a catalog product (SKU). Product associations: NONE.**
They are candidates for the storefront "Inside the store" gallery and/or Vercel Blob gallery,
not for `Product.imageUrl` / `ProductImage`.

## Per-image inventory
| File | Dimensions | Optimized (detail) | Thumb | Content (visual inspection) | Product mapping | Suggested use |
|---|---|---|---|---|---|---|
| 01_Novelty.jpg | 1152x1536 | 1152x1536 / 164 KB | 480x640 / 42 KB | Novelty ashtray display ("ASS TRAY" donkey) | NONE | Gallery |
| 02_Exterior.jpg | 1536x1152 | 1200x900 / 115 KB | 480x360 / 22 KB | Golden Leaf storefront exterior, parking lot | NONE | Gallery / About |
| 03_Candle_Display.jpg | 1536x1152 | 1200x900 / 278 KB | 480x360 / 47 KB | Candle jars display wall | NONE | Gallery |
| 04_Checkout.jpg | 1536x1152 | 1200x900 / 256 KB | 480x360 / 47 KB | Checkout counter, Golden Leaf signage | NONE | Gallery / About |
| 05_Store_Aisle.jpg | 1536x1152 | 1200x900 / 417 KB | 480x360 / 64 KB | Tobacco aisle shelving | NONE | Gallery |
| 06_Store_Interior.jpg | 1536x1152 | 1200x900 / 283 KB | 480x360 / 44 KB | Wide interior, hex ceiling lights | NONE | Gallery / About |
| 07_Perfume_Cologne.PNG | 1448x1086 | 1200x900 / 233 KB | 480x360 / 49 KB | Perfume/cologne display shelf (source had JPG mismatch: PNG content) | NONE | Gallery |
| 08_Counter_Display.jpg | 1536x1152 | 1200x900 / 231 KB | 480x360 / 47 KB | Foger disposable vapes display | NONE (multi-brand retail display shot, not a single product) | Gallery |
| 09_Accessories.jpg | 1536x1152 | 1200x900 / 306 KB | 480x360 / 51 KB | Trojan/Rhino accessories endcap, store interior | NONE | Gallery |
| 10_Souvenirs.jpg | 1536x1152 | 1200x900 / 236 KB | 480x360 / 46 KB | Souvenirs mug/figurine display (UNC/Carolina Carolina merch) | NONE | Gallery |

## Duplicates / validity
- All 10 files: valid magic bytes (9 JPEG + 1 PNG), openable by sharp, no truncation.
- dHash (17x16 grayscale) pairwise comparison: **no duplicates found** (all distances ≥ 20).
- No visual or hash duplication with existing `public/images/store/*.png` (6 portrait shots) or
  `public/images/store/optimized/*.webp`.
- `07_Perfume_Cologne.PNG`: extension is uppercase PNG, content is PNG — fine; consider lowercase
  filename at Blob upload time (`drive-07-perfume-cologne-display.webp` is already normalized).

## Product image (ProductImage) plan
- No Drive image maps to a product. `ProductImage` rows: **zero to create** from this batch.
- Existing product photos (`public/images/products/gl-*.png|jpg|webp`) remain the catalog images;
  `Product.imageUrl` untouched; JSON fallback untouched.
- Drive originals must NOT be embedded as base64; when approved, these optimized WebPs are the
  Vercel Blob upload candidates (20 files: 10 detail + 10 thumb).

## Notes / blockers
- If the user intended *product* photography (single-item shots per SKU), this Drive folder is not
  it — it is store photography. Product-photo mapping requires a different source.
- Gallery wiring (e.g., `components/inside-store.tsx`) was NOT modified; adding these to the
  gallery is a small, separate step requiring approval.
