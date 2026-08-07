import { PDFDocument } from 'pdf-lib';
import pdfParse from 'pdf-parse';
import { selectRelevantPages } from './selectRelevantPages';

// Below this page count, filtering isn't worth the extra parsing work or
// the (small) risk of mis-selecting pages — every pesquisa PDF seen in
// practice besides the odd outlier report stays under this comfortably.
const PAGE_COUNT_THRESHOLD = 20;

interface PdfJsTextItem {
  str: string;
}

async function extractPageTexts(pdf: Buffer): Promise<string[]> {
  const pageTexts: string[] = [];
  await pdfParse(pdf, {
    pagerender: (pageData: { getTextContent: () => Promise<{ items: PdfJsTextItem[] }> }) =>
      pageData.getTextContent().then((content) => {
        const text = content.items.map((item) => item.str).join(' ');
        pageTexts.push(text);
        return text;
      }),
  });
  return pageTexts;
}

/**
 * Rebuilds oversized pesquisa result PDFs down to just their quesito pages
 * (see selectRelevantPages) before they're sent to the LLM as a vision
 * input — some pollsters publish 90+ page reports where the actual
 * voting-intention pages are a small fraction, large enough on their own to
 * exceed the model's context window. Returns the original PDF unchanged
 * when it's already small, or when every page was selected anyway.
 */
export async function reducePdfToRelevantPages(pdf: Buffer): Promise<Buffer> {
  const sourceDoc = await PDFDocument.load(pdf);
  if (sourceDoc.getPageCount() <= PAGE_COUNT_THRESHOLD) return pdf;

  const pageTexts = await extractPageTexts(pdf);
  const selectedIndices = selectRelevantPages(pageTexts);
  if (selectedIndices.length === pageTexts.length) return pdf;

  const reducedDoc = await PDFDocument.create();
  const copiedPages = await reducedDoc.copyPages(sourceDoc, selectedIndices);
  for (const page of copiedPages) {
    reducedDoc.addPage(page);
  }
  // useObjectStreams: false — pdf-lib's default output uses compressed
  // cross-reference/object streams (PDF 1.5+), which some older PDF readers
  // (including the vendored pdf.js this repo's own tests run against) can't
  // parse. The classic xref-table format costs a little size but is
  // universally readable.
  return Buffer.from(await reducedDoc.save({ useObjectStreams: false }));
}
