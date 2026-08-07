import { PDFDocument, StandardFonts } from 'pdf-lib';
import { reducePdfToRelevantPages } from '../../src/llm/reducePdfToRelevantPages';

async function buildPdf(pageTexts: readonly string[]): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const text of pageTexts) {
    const page = doc.addPage();
    page.drawText(text, { x: 50, y: page.getHeight() - 50, size: 12, font });
  }
  return Buffer.from(await doc.save());
}

describe('reducePdfToRelevantPages', () => {
  it('returns a PDF at the page-count threshold unchanged', async () => {
    const pdf = await buildPdf(Array.from({ length: 20 }, (_, i) => `filler page ${i}`));

    const result = await reducePdfToRelevantPages(pdf);

    expect(result).toEqual(pdf);
  });

  it('rebuilds an oversized PDF down to just its quesito pages', async () => {
    const pdf = await buildPdf([
      ...Array.from({ length: 21 }, (_, i) => `filler page ${i}`),
      'INTENCAO DE VOTO ESTIMULADA com Fulano',
      'ESPONTANEA em quem voce votaria',
    ]);

    const result = await reducePdfToRelevantPages(pdf);

    // Which pages get kept is selectRelevantPages' job, already covered
    // with real content assertions in its own test — this just confirms
    // the rebuild lands on the right page count and actually shrinks.
    const reducedDoc = await PDFDocument.load(result);
    expect(reducedDoc.getPageCount()).toBe(2);
    expect(result.length).toBeLessThan(pdf.length);
  });

  it('returns an oversized PDF unchanged when every page matches anyway', async () => {
    const pdf = await buildPdf(Array.from({ length: 21 }, (_, i) => `ESTIMULADA page ${i}`));

    const result = await reducePdfToRelevantPages(pdf);

    expect(result).toEqual(pdf);
  });
});
