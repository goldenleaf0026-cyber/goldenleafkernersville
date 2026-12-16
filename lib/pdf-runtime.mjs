import PDFDocument, { registerStdFonts } from 'pdfkit';
import helvetica from 'pdfkit/standard-fonts/Helvetica';
import bold from 'pdfkit/standard-fonts/HelveticaBold';
import times from 'pdfkit/standard-fonts/TimesBold';

registerStdFonts(helvetica, bold, times);
export { PDFDocument };
