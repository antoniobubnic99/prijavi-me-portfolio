export const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_PAGES = 100;

// Jedinstveni izvor za sve troškove — koriste se i u UI i u checkout API-ju
export const POSTAGE = 3.50; // bazni tier (1–10 str), za prikaz u UI
export const ENVELOPE = 0.15;
export const HANDLING = 2.00;
export const COST_PER_PAGE = 0.07;

// HP preporučena pošiljka naplaćuje po težini (A4 ≈ 5g/str + omotnica ~10g)
// Tiers osiguravaju min. 20% maržu na svim kombinacijama popusta
export const POSTAGE_TIERS = [
  { maxPages: 10,  price: 3.50 },
  { maxPages: 30,  price: 4.00 },
  { maxPages: 100, price: 5.00 },
] as const;

export function calculatePostage(pages: number): number {
  return POSTAGE_TIERS.find(t => pages <= t.maxPages)?.price ?? 5.00;
}

export function hasPdfMagicBytes(header: Uint8Array): boolean {
  return (
    header[0] === 0x25 && // %
    header[1] === 0x50 && // P
    header[2] === 0x44 && // D
    header[3] === 0x46    // F
  );
}

export function hasDocxMagicBytes(header: Uint8Array): boolean {
  // DOCX je ZIP format (PK signature)
  return header[0] === 0x50 && header[1] === 0x4B && header[2] === 0x03 && header[3] === 0x04;
}


export function isValidDocxBuffer(buffer: ArrayBuffer): boolean {
  // DOCX mora sadrzavati [Content_Types].xml. Standard nalaze da je prvi ZIP entry,
  // ali LibreOffice i neki online alati ne garantiraju redoslijed -- skeniramo prvih 5.
  const MAX_ENTRIES = 5;
  const bytes = new Uint8Array(buffer.slice(0, 512));
  let offset = 0;

  for (let i = 0; i < MAX_ENTRIES; i++) {
    if (offset + 30 > bytes.length) return false;
    if (bytes[offset] !== 0x50 || bytes[offset+1] !== 0x4B ||
        bytes[offset+2] !== 0x03 || bytes[offset+3] !== 0x04) return false;

    const fnLen  = bytes[offset+26] | (bytes[offset+27] << 8);
    const extLen = bytes[offset+28] | (bytes[offset+29] << 8);
    if (fnLen === 0 || offset + 30 + fnLen > bytes.length) return false;

    const fname = new TextDecoder('utf-8', { fatal: false })
      .decode(bytes.slice(offset + 30, offset + 30 + fnLen));
    if (fname === '[Content_Types].xml') return true;

    const compressedSize = bytes[offset+18] | (bytes[offset+19] << 8) |
      (bytes[offset+20] << 16) | (bytes[offset+21] << 24);
    if (compressedSize === 0) return false;
    offset += 30 + fnLen + extLen + compressedSize;
  }

  return false;
}
export function estimateDocxPages(fileSizeBytes: number): number {
  return Math.min(MAX_PAGES, Math.max(1, Math.ceil(fileSizeBytes / 3500)));
}

export function isSupportedFileType(mimeType: string, fileName: string): boolean {
  const name = fileName.toLowerCase();
  const isPdf = mimeType === 'application/pdf' || name.endsWith('.pdf');
  const isDocx =
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    name.endsWith('.docx');
  return isPdf || isDocx;
}

export function calculateApplicationCost(totalPages: number): number {
  if (totalPages === 0) return 0;
  return calculatePostage(totalPages) + ENVELOPE + HANDLING + totalPages * COST_PER_PAGE;
}

