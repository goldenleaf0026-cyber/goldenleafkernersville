import type { Paragraph, TableRow } from 'docx';
import type { SharedCatalogueProduct } from '@/lib/product-service';

type ExportProduct = SharedCatalogueProduct & { stockQuantity?: number };
type Audience = 'catalogue' | 'inventory';
const statusLabel = (p: ExportProduct) => p.availability === 'INACTIVE' ? 'Inactive' : 'Active';

const GOLD = '#D4A72C';
const INK = '#20211F';
const MUTED = '#6B6255';

const clean = (value: string) =>
  value
    .normalize('NFKD')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u00B7\u2022]/g, '-')
    .replace(/[^\x20-\x7E]/g, '')
    .trim();

const money = (value: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(value);

const availabilityLabel = (value: SharedCatalogueProduct['availability']) =>
  value === 'IN_STOCK'
    ? 'In Stock'
    : value === 'LOW_STOCK'
      ? 'Low Stock'
      : value === 'INACTIVE'
        ? 'Unavailable'
        : 'Out of Stock';

function isAllowedImageUrl(url: string, origin: string) {
  try {
    const parsed = new URL(url, origin);
    const base = new URL(origin);
    const secureImage = parsed.protocol === 'https:' || (parsed.protocol === 'http:' && base.protocol === 'http:');
    return secureImage && (parsed.origin === base.origin || parsed.hostname.endsWith('.public.blob.vercel-storage.com'));
  } catch {
    return false;
  }
}

async function fetchImage(url: string | undefined, origin: string): Promise<{ data: Buffer; ext: string } | null> {
  if (!url || !isAllowedImageUrl(url, origin)) return null;
  try {
    const res = await fetch(new URL(url, origin), { signal: AbortSignal.timeout(8000), redirect: 'error', cache: 'no-store' });
    if (!res.ok) return null;
    const data = Buffer.from(await res.arrayBuffer());
    if (!data.length || data.length > 8 * 1024 * 1024) return null;
    const { default: sharp } = await import('sharp');
    const thumbnail = await sharp(data, { limitInputPixels: 36000000 }).rotate()
      .resize(320, 320, { fit: 'inside', withoutEnlargement: true }).png({ palette: true }).toBuffer();
    return { data: thumbnail, ext: 'png' };
  } catch {
    return null;
  }
}

async function fetchLogo(origin: string) {
  const image = await fetchImage('/golden-leaf-logo.png', origin);
  return image?.ext === 'png' ? image.data : null;
}

export async function generateCataloguePdf(products: ExportProduct[], origin: string, audience: Audience = 'catalogue'): Promise<Buffer> {
  const { PDFDocument } = await import('./pdf-runtime.mjs');
  const doc = new PDFDocument({ size: 'A4', margin: 46, bufferPages: true, info: { Title: 'Golden Leaf Product Catalogue', Author: 'Golden Leaf Tobacco & Vape' } });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
  const logo = await fetchLogo(origin);

  const drawMasthead = () => {
    if (logo) {
      try {
        doc.image(logo, 430, 36, { fit: [118, 56], align: 'right' });
      } catch {
        // A malformed logo asset must not stop the catalogue from rendering.
      }
    }
    doc.fillColor(GOLD).font('Times-Bold').fontSize(11).text('GOLDEN LEAF', 46, 46);
    doc.fillColor(MUTED).font('Helvetica').fontSize(8).text('TOBACCO & VAPE  |  KERNERSVILLE, NC', 46, 62);
    doc.moveTo(46, 104).lineTo(549, 104).lineWidth(1).strokeColor(GOLD).stroke();
  };

  drawMasthead();
  doc.moveDown(2.4);
  doc.fillColor(INK).font('Times-Bold').fontSize(25).text(audience === 'inventory' ? 'Admin Product Inventory' : 'Product Catalogue', 46);
  doc.moveDown(0.35);
  doc.fillColor(MUTED).font('Helvetica').fontSize(9).text(`${products.length} ${audience === 'inventory' ? 'products  |  Internal inventory' : 'active products  |  Live catalogue'}  |  Generated ${new Date().toISOString().slice(0, 10)}`, 46);
  doc.moveDown(1.6);

  for (const product of products) {
    if (doc.y > 678) {
      doc.addPage();
      drawMasthead();
      doc.y = 120;
    }
    const startY = doc.y;
    const image = await fetchImage(product.imageUrl, origin);
    if (image) {
      try {
        doc.image(image.data, 46, startY, { fit: [74, 74], align: 'center', valign: 'center' });
      } catch {
        // Unsupported image encodings are skipped; the product details remain.
      }
    } else {
      doc.roundedRect(46, startY, 74, 74, 3).lineWidth(0.6).strokeColor('#D8CDAE').stroke();
      doc.fillColor(GOLD).font('Times-Bold').fontSize(16).text('GL', 46, startY + 27, { width: 74, align: 'center' });
    }

    const textX = 134;
    doc.fillColor(INK).font('Helvetica-Bold').fontSize(11).text(clean(product.name).slice(0, 110), textX, startY, { width: 300 });
    doc.fillColor(MUTED).font('Helvetica').fontSize(8.5);
    doc.text(`SKU ${clean(product.sku)}  |  ${clean(product.brand)}`, textX, startY + 19, { width: 300 });
    doc.text(clean(product.category), textX, startY + 34, { width: 300 });
    doc.fillColor(GOLD).font('Helvetica-Bold').fontSize(11).text(money(product.price), textX, startY + 51, { width: 150 });
    doc.fillColor(MUTED).font('Helvetica').fontSize(8.5).text(availabilityLabel(product.availability), textX + 150, startY + 53, { width: 150 });
    if (audience === 'inventory') doc.text(`${statusLabel(product)}  |  Stock: ${product.stockQuantity ?? 'N/A'}`, textX, startY + 69);
    doc.moveTo(46, startY + 84).lineTo(549, startY + 84).lineWidth(0.5).strokeColor('#E3DCC9').stroke();
    doc.y = startY + 96;
  }

  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i += 1) {
    doc.switchToPage(range.start + i);
    doc.moveTo(46, 782).lineTo(549, 782).lineWidth(0.5).strokeColor(GOLD).stroke();
    doc.fillColor(MUTED).font('Helvetica').fontSize(8).text('Golden Leaf Tobacco & Vape  |  2020 W Mountain St, Kernersville, NC', 46, 785, { lineBreak: false });
    doc.text(`Page ${i + 1} of ${range.count}`, 482, 785, { lineBreak: false });
  }

  doc.end();
  return done;
}

export async function generateCatalogueXlsx(products: ExportProduct[], audience: Audience = 'catalogue'): Promise<Buffer> {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Golden Leaf Tobacco & Vape';
  workbook.created = new Date();
  const sheet = workbook.addWorksheet('Golden Leaf Catalogue');

  sheet.columns = [
    { header: 'Product Name', key: 'name', width: 46 },
    { header: 'SKU', key: 'sku', width: 22 },
    { header: 'Brand', key: 'brand', width: 26 },
    { header: 'Category', key: 'category', width: 22 },
    { header: 'Price (USD)', key: 'price', width: 16 },
    { header: 'Availability', key: 'availability', width: 18 },
    ...(audience === 'inventory' ? [{ header: 'Status', key: 'status', width: 15 }, { header: 'Stock quantity', key: 'stock', width: 18 }] : []),
  ];

  const header = sheet.getRow(1);
  header.height = 26;
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FF101010' }, size: 11 };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD4A72C' } };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = { bottom: { style: 'thin', color: { argb: 'FF8C7132' } } };
  });

  products.forEach((product) => {
    const row = sheet.addRow({
      name: product.name,
      sku: product.sku,
      brand: product.brand,
      category: product.category,
      price: product.price,
      availability: availabilityLabel(product.availability),
      ...(audience === 'inventory' ? { status: statusLabel(product), stock: product.stockQuantity } : {}),
    });
    row.getCell('price').numFmt = '"$"#,##0.00';
    row.eachCell((cell) => {
      cell.font = { color: { argb: 'FF20211F' }, size: 10 };
      cell.alignment = { vertical: 'middle' };
    });
  });

  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  sheet.autoFilter = { from: 'A1', to: audience === 'inventory' ? 'H1' : 'F1' };
  sheet.addRow([]);
  sheet.addRow(['Golden Leaf Tobacco & Vape  |  Live catalogue  |  Generated ' + new Date().toISOString().slice(0, 10)]);

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export async function generateCatalogueDocx(products: ExportProduct[], origin: string, audience: Audience = 'catalogue'): Promise<Buffer> {
  const { AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel, ImageRun, PageNumber, Packer, Paragraph, Table, TableCell, TableRow, TextRun, VerticalAlign, WidthType } = await import('docx');
  const logo = await fetchLogo(origin);
  const headerChildren: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      children: logo
        ? [new ImageRun({ data: logo, type: 'png', transformation: { width: 96, height: 46 }, altText: { title: 'Golden Leaf', description: 'Golden Leaf Tobacco and Vape', name: 'golden-leaf-logo' } })]
        : [new TextRun({ text: 'GOLDEN LEAF', bold: true, color: GOLD, size: 20 })],
    }),
    new Paragraph({
      alignment: AlignmentType.RIGHT,
      children: [new TextRun({ text: 'TOBACCO & VAPE  |  KERNERSVILLE, NC', color: MUTED, size: 8 })],
    }),
  ];

  const rows: TableRow[] = [
    new TableRow({
      tableHeader: true,
      children: ['Product', 'SKU', 'Brand', 'Category', 'Price', audience === 'inventory' ? 'Inventory' : 'Availability'].map((label) =>
        new TableCell({
          shading: { fill: GOLD },
          margins: { top: 90, bottom: 90, left: 100, right: 100 },
          children: [new Paragraph({ children: [new TextRun({ text: label, bold: true, color: INK, size: 18 })] })],
        })
      ),
    }),
  ];

  for (const product of products) {
    const image = await fetchImage(product.imageUrl, origin);
    const productChildren: Paragraph[] = [
      new Paragraph({ children: [new TextRun({ text: product.name, bold: true, size: 18, color: INK })] }),
    ];
    if (image && (image.ext === 'png' || image.ext === 'jpg' || image.ext === 'gif')) {
      productChildren.unshift(
        new Paragraph({
          children: [
            new ImageRun({
              data: image.data,
              type: image.ext === 'jpg' ? 'jpg' : image.ext,
              transformation: { width: 64, height: 64 },
              altText: { title: product.name, description: product.name, name: product.sku },
            }),
          ],
        })
      );
    }
    rows.push(
      new TableRow({
        children: [
          new TableCell({ verticalAlign: VerticalAlign.CENTER, children: productChildren }),
          ...[product.sku, product.brand, product.category].map((value) =>
            new TableCell({ verticalAlign: VerticalAlign.CENTER, children: [new Paragraph({ children: [new TextRun({ text: value, size: 18 })] })] })
          ),
          new TableCell({ verticalAlign: VerticalAlign.CENTER, children: [new Paragraph({ children: [new TextRun({ text: money(product.price), bold: true, color: '8C7132', size: 18 })] })] }),
          new TableCell({ verticalAlign: VerticalAlign.CENTER, children: [availabilityLabel(product.availability), ...(audience === 'inventory' ? [statusLabel(product), `Stock: ${product.stockQuantity ?? 'N/A'}`] : [])].map(text => new Paragraph({children:[new TextRun({text, size:18, color:MUTED})]})) }),
        ],
      })
    );
  }

  const document = new Document({
    creator: 'Golden Leaf Tobacco & Vape',
    title: 'Golden Leaf Product Catalogue',
    sections: [
      {
        properties: { page: { margin: { top: 1100, right: 720, bottom: 900, left: 720 } } },
        headers: { default: new Header({ children: headerChildren }) },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  new TextRun({ text: 'Golden Leaf Tobacco & Vape  |  Page ', color: MUTED, size: 8 }),
                  new TextRun({ children: [PageNumber.CURRENT], color: MUTED, size: 8 }),
                ],
              }),
            ],
          }),
        },
        children: [
          new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text: audience === 'inventory' ? 'Admin Product Inventory' : 'Product Catalogue', bold: true, color: GOLD, size: 34 })] }),
          new Paragraph({ children: [new TextRun({ text: `${products.length} ${audience === 'inventory' ? 'products  |  Internal inventory' : 'active products  |  Live catalogue'}  |  Generated ${new Date().toISOString().slice(0, 10)}`, color: MUTED, size: 18 })] }),
          new Paragraph({ spacing: { after: 220 }, border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: GOLD } }, children: [] }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows,
          }),
        ],
      },
    ],
  });

  return Packer.toBuffer(document);
}
