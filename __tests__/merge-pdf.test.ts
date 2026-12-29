import { describe, it, expect } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { mergePdfs } from '@/lib/pdf';

async function makeTestPdf(pageCount = 1): Promise<ArrayBuffer> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pageCount; i++) doc.addPage();
  return (await doc.save()).buffer as ArrayBuffer;
}

describe('mergePdfs', () => {
  it('does not throw when given an empty array and returns a loadable PDF', async () => {
    const result = await mergePdfs([]);
    // Just verify it doesn't throw and returns bytes that pdf-lib can load.
    // Note: buildFinalPdf guards against empty doc lists before calling mergePdfs.
    await expect(PDFDocument.load(result)).resolves.toBeDefined();
  });

  it('preserves single-PDF page count', async () => {
    const buf = await makeTestPdf(3);
    const result = await mergePdfs([buf]);
    const merged = await PDFDocument.load(result);
    expect(merged.getPageCount()).toBe(3);
  });

  it('concatenates page counts from multiple PDFs', async () => {
    const a = await makeTestPdf(2);
    const b = await makeTestPdf(5);
    const result = await mergePdfs([a, b]);
    const merged = await PDFDocument.load(result);
    expect(merged.getPageCount()).toBe(7);
  });

  it('handles many single-page PDFs', async () => {
    const bufs = await Promise.all(Array.from({ length: 10 }, () => makeTestPdf(1)));
    const result = await mergePdfs(bufs);
    const merged = await PDFDocument.load(result);
    expect(merged.getPageCount()).toBe(10);
  });
});
