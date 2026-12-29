import { describe, it, expect } from 'vitest';
import {
  hasPdfMagicBytes,
  estimateDocxPages,
  isSupportedFileType,
  calculateApplicationCost,
  MAX_FILE_BYTES,
  MAX_PAGES,
} from '@/lib/pdf-validation';

describe('hasPdfMagicBytes', () => {
  it('returns true for valid %PDF header', () => {
    const header = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
    expect(hasPdfMagicBytes(header)).toBe(true);
  });

  it('returns false for a DOCX header (PK zip magic)', () => {
    const header = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
    expect(hasPdfMagicBytes(header)).toBe(false);
  });

  it('returns false for arbitrary bytes', () => {
    const header = new Uint8Array([0x00, 0x00, 0x00, 0x00]);
    expect(hasPdfMagicBytes(header)).toBe(false);
  });
});

describe('estimateDocxPages', () => {
  it('returns 1 for very small files', () => {
    expect(estimateDocxPages(100)).toBe(1);
    expect(estimateDocxPages(0)).toBe(1);
  });

  it('returns 1 for a file exactly one page size', () => {
    expect(estimateDocxPages(3500)).toBe(1);
  });

  it('returns 2 for a file just over one page', () => {
    expect(estimateDocxPages(3501)).toBe(2);
  });

  it('scales proportionally for larger files', () => {
    expect(estimateDocxPages(35000)).toBe(10);
  });
});

describe('isSupportedFileType', () => {
  it('accepts PDF by mime type', () => {
    expect(isSupportedFileType('application/pdf', 'file')).toBe(true);
  });

  it('accepts PDF by extension', () => {
    expect(isSupportedFileType('application/octet-stream', 'file.pdf')).toBe(true);
  });

  it('accepts DOCX by mime type', () => {
    expect(isSupportedFileType(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'file'
    )).toBe(true);
  });

  it('accepts DOCX by extension', () => {
    expect(isSupportedFileType('application/octet-stream', 'document.docx')).toBe(true);
  });

  it('rejects JPG', () => {
    expect(isSupportedFileType('image/jpeg', 'photo.jpg')).toBe(false);
  });

  it('rejects .exe', () => {
    expect(isSupportedFileType('application/octet-stream', 'virus.exe')).toBe(false);
  });
});

describe('calculateApplicationCost', () => {
  it('returns 0 when there are no pages (no docs uploaded yet)', () => {
    expect(calculateApplicationCost(0)).toBe(0);
  });

  it('includes fixed costs (postage + envelope + handling) for any non-zero pages', () => {
    const fixedCosts = 3.50 + 0.15 + 2.00; // 5.65
    const cost1Page = calculateApplicationCost(1);
    expect(cost1Page).toBeCloseTo(fixedCosts + 0.07, 5);
  });

  it('adds 0.07 per additional page', () => {
    const cost5 = calculateApplicationCost(5);
    const cost6 = calculateApplicationCost(6);
    expect(cost6 - cost5).toBeCloseTo(0.07, 5);
  });

  it('does not exceed realistic cost for 100-page document', () => {
    const max = calculateApplicationCost(100);
    // tier 31–100 str: postarina EUR 5.00 + 0.15 + 2.00 + 100×0.07 = 14.15
    expect(max).toBeCloseTo(5.00 + 0.15 + 2.00 + 100 * 0.07, 5);
    expect(max).toBeLessThan(20);
  });
});

describe('constants', () => {
  it('MAX_FILE_BYTES is 10 MB', () => {
    expect(MAX_FILE_BYTES).toBe(10 * 1024 * 1024);
  });

  it('MAX_PAGES is 100', () => {
    expect(MAX_PAGES).toBe(100);
  });
});
