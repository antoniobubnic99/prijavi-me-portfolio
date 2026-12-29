import { PDFDocument, rgb, PDFPage } from 'pdf-lib';
import * as fs from 'fs';
import * as path from 'path';

interface CoverPageData {
  senderName: string;
  senderAddress: string;
  senderOib: string;
  recipientName: string;
  recipientAddress: string;
  contestName: string;
  envelopeNote?: string;
}

// Omotava tekst na određenu širinu (pdf-lib nema auto-wrap)
function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if ((current + word).length > maxChars) {
      if (current) lines.push(current.trim());
      current = word + ' ';
    } else {
      current += word + ' ';
    }
  }
  if (current.trim()) lines.push(current.trim());
  return lines;
}

function drawLabel(
  page: PDFPage,
  label: string,
  lines: string[],
  x: number,
  y: number,
  boldFont: ReturnType<PDFDocument['embedFont']> extends Promise<infer T> ? T : never,
  regularFont: ReturnType<PDFDocument['embedFont']> extends Promise<infer T> ? T : never
): number {
  const labelSize = 9;
  const textSize = 11;
  const lineHeight = 16;

  page.drawText(label, { x, y, size: labelSize, font: boldFont, color: rgb(0.4, 0.4, 0.4) });
  let currentY = y - lineHeight;

  for (const line of lines) {
    page.drawText(line, { x, y: currentY, size: textSize, font: regularFont, color: rgb(0, 0, 0) });
    currentY -= lineHeight;
  }

  return currentY;
}

const fontCache: Record<string, Uint8Array> = {};
function loadFontBytes(filename: string): Uint8Array {
  if (!fontCache[filename]) {
    fontCache[filename] = fs.readFileSync(path.join(process.cwd(), 'lib', 'fonts', filename));
  }
  return fontCache[filename];
}

export async function generateCoverPage(data: CoverPageData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit((await import('@pdf-lib/fontkit')).default);
  const page = doc.addPage([595.28, 841.89]); // A4

  const regularFont = await doc.embedFont(loadFontBytes('Roboto-Regular.ttf'));
  const boldFont = await doc.embedFont(loadFontBytes('Roboto-Bold.ttf'));

  const { width, height } = page.getSize();

  // Gornji border (dekorativni)
  page.drawRectangle({
    x: 0,
    y: height - 8,
    width,
    height: 8,
    color: rgb(0.13, 0.37, 0.71),
  });

  // ── POŠILJATELJ — gore lijevo ──────────────────────────────
  const senderLines = [
    `${data.senderName}`,
    ...wrapText(data.senderAddress, 40),
    `OIB: ${data.senderOib}`,
  ];
  drawLabel(page, 'POŠILJATELJ', senderLines, 50, height - 60, boldFont, regularFont);

  // ── NASLOV NATJEČAJA — sredina stranice ────────────────────
  const contestLines = wrapText(data.contestName, 50);
  const centerY = height / 2 + 30;

  page.drawText('PRIJAVA NA NATJEČAJ', {
    x: width / 2 - 120,
    y: centerY + 30,
    size: 13,
    font: boldFont,
    color: rgb(0.13, 0.37, 0.71),
  });

  page.drawLine({
    start: { x: 80, y: centerY + 18 },
    end: { x: width - 80, y: centerY + 18 },
    thickness: 0.5,
    color: rgb(0.8, 0.8, 0.8),
  });

  let contestY = centerY;
  for (const line of contestLines) {
    page.drawText(line, {
      x: width / 2 - (line.length * 4),
      y: contestY,
      size: 14,
      font: boldFont,
      color: rgb(0, 0, 0),
    });
    contestY -= 20;
  }

  page.drawLine({
    start: { x: 80, y: contestY - 5 },
    end: { x: width - 80, y: contestY - 5 },
    thickness: 0.5,
    color: rgb(0.8, 0.8, 0.8),
  });

  // ── PRIMATELJ — dolje desno ────────────────────────────────
  const recipientLines = [
    data.recipientName,
    ...wrapText(data.recipientAddress, 38),
  ];

  const recipientX = width - 220;
  const recipientY = 180;
  drawLabel(page, 'PRIMATELJ', recipientLines, recipientX, recipientY, boldFont, regularFont);

  // Donji footer
  page.drawText('Generirano putem Prijavi me na natječaj', {
    x: 50,
    y: 20,
    size: 7,
    font: regularFont,
    color: rgb(0.7, 0.7, 0.7),
  });

  return doc.save();
}

// Stranica s adresom primatelja za lijepljenje na omotnicu
export async function generateEnvelopePage(data: CoverPageData): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit((await import('@pdf-lib/fontkit')).default);
  const regular = await doc.embedFont(loadFontBytes('Roboto-Regular.ttf'));
  const bold = await doc.embedFont(loadFontBytes('Roboto-Bold.ttf'));

  const page = doc.addPage([595.28, 841.89]);
  const { width, height } = page.getSize();

  // Uputa za ispis
  page.drawText('STRANICA ZA OMOTNICU — izrežite i zalijepite', {
    x: 50, y: height - 40, size: 8, font: regular, color: rgb(0.6, 0.6, 0.6),
  });
  page.drawLine({
    start: { x: 50, y: height - 50 }, end: { x: width - 50, y: height - 50 },
    thickness: 0.5, color: rgb(0.8, 0.8, 0.8),
  });

  // Pošiljatelj — gore lijevo
  page.drawText('POŠILJATELJ:', { x: 60, y: height - 90, size: 8, font: bold, color: rgb(0.4, 0.4, 0.4) });
  page.drawText(data.senderName, { x: 60, y: height - 106, size: 10, font: bold, color: rgb(0, 0, 0) });
  const senderAddrLines = wrapText(data.senderAddress, 55);
  senderAddrLines.forEach((line, i) => {
    page.drawText(line, { x: 60, y: height - 120 - i * 14, size: 10, font: regular, color: rgb(0, 0, 0) });
  });

  // Crta za rezanje
  const cutY = height / 2;
  page.drawLine({
    start: { x: 30, y: cutY }, end: { x: width - 30, y: cutY },
    thickness: 0.5, color: rgb(0.7, 0.7, 0.7), dashArray: [4, 4],
  });
  page.drawText('✂  ovdje izrežite', {
    x: width / 2 - 40, y: cutY + 5, size: 7, font: regular, color: rgb(0.7, 0.7, 0.7),
  });

  // Primatelj — dolje, veće i boldano
  const recipientY = cutY - 60;
  page.drawText('PRIMATELJ:', { x: 60, y: recipientY + 20, size: 8, font: bold, color: rgb(0.4, 0.4, 0.4) });

  const recipientNameLines = wrapText(data.recipientName, 45);
  let currentY = recipientY;
  recipientNameLines.forEach(line => {
    page.drawText(line, { x: 60, y: currentY, size: 14, font: bold, color: rgb(0, 0, 0) });
    currentY -= 20;
  });

  currentY -= 4;
  const recipientAddrLines = wrapText(data.recipientAddress, 55);
  recipientAddrLines.forEach(line => {
    page.drawText(line, { x: 60, y: currentY, size: 12, font: regular, color: rgb(0, 0, 0) });
    currentY -= 18;
  });

  // Napomena na kuverty (npr. "Prijava na natječaj – ne otvarati")
  if (data.envelopeNote) {
    currentY -= 16;
    page.drawText('OZNAKA:', { x: 60, y: currentY, size: 8, font: bold, color: rgb(0.4, 0.4, 0.4) });
    currentY -= 14;
    const noteLines = wrapText(data.envelopeNote, 55);
    noteLines.forEach(line => {
      page.drawText(line, { x: 60, y: currentY, size: 10, font: bold, color: rgb(0.1, 0.1, 0.5) });
      currentY -= 14;
    });
  }

  return doc.save();
}

// Konvertira plain text u PDF stranice s Roboto fontom (podržava hrvatska slova)
export async function textToPdf(text: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit((await import('@pdf-lib/fontkit')).default);
  const font = await doc.embedFont(loadFontBytes('Roboto-Regular.ttf'));

  const pageWidth = 595.28, pageHeight = 841.89, margin = 50, lineHeight = 14;
  const charsPerLine = Math.floor((pageWidth - margin * 2) / 6.5);

  const lines = text.split('\n').flatMap(line => {
    if (line.length <= charsPerLine) return [line];
    const chunks: string[] = [];
    for (let i = 0; i < line.length; i += charsPerLine) chunks.push(line.slice(i, i + charsPerLine));
    return chunks;
  });

  const linesPerPage = Math.floor((pageHeight - margin * 2) / lineHeight);
  for (let i = 0; i < Math.max(lines.length, 1); i += linesPerPage) {
    const page = doc.addPage([pageWidth, pageHeight]);
    lines.slice(i, i + linesPerPage).forEach((line, idx) => {
      page.drawText(line || ' ', { x: margin, y: pageHeight - margin - idx * lineHeight, size: 11, font });
    });
  }

  return doc.save();
}

export async function htmlToPdf(html: string): Promise<Uint8Array> {
  const { load } = await import('cheerio');
  const doc = await PDFDocument.create();
  doc.registerFontkit((await import('@pdf-lib/fontkit')).default);
  const regular = await doc.embedFont(loadFontBytes('Roboto-Regular.ttf'));
  const bold = await doc.embedFont(loadFontBytes('Roboto-Bold.ttf'));

  const PW = 595.28, PH = 841.89, M = 50, CW = PW - M * 2;
  let page = doc.addPage([PW, PH]);
  let y = PH - M;

  function ensureY(needed: number) {
    if (y - needed < M) { page = doc.addPage([PW, PH]); y = PH - M; }
  }

  type EmbedFont = Awaited<ReturnType<typeof doc.embedFont>>;

  function wrapWords(str: string, font: EmbedFont, size: number, maxW: number): string[] {
    if (!str.trim()) return [''];
    const words = str.split(/\s+/).filter(Boolean);
    const result: string[] = [];
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (font.widthOfTextAtSize(test, size) <= maxW) { line = test; }
      else { if (line) result.push(line); line = w; }
    }
    if (line) result.push(line);
    return result.length ? result : [''];
  }

  function drawBlock(str: string, font: EmbedFont, size: number, indent = 0) {
    for (const l of wrapWords(str, font, size, CW - indent)) {
      ensureY(size + 3);
      page.drawText(l || ' ', { x: M + indent, y, size, font, color: rgb(0, 0, 0) });
      y -= size + 3;
    }
  }

  type Run = { text: string; bold: boolean };

  function extractRuns(node: Record<string, unknown>, inherited = false): Run[] {
    const runs: Run[] = [];
    if (node['type'] === 'text') {
      if (node['data']) runs.push({ text: node['data'] as string, bold: inherited });
    } else if (node['type'] === 'tag') {
      const tag = ((node['name'] as string) || '').toLowerCase();
      const isBold = inherited || tag === 'strong' || tag === 'b';
      for (const c of (node['children'] as Record<string, unknown>[] || []))
        runs.push(...extractRuns(c, isBold));
    }
    return runs;
  }

  function renderRuns(runs: Run[], size: number, indent = 0) {
    const maxW = CW - indent;
    type Seg = { text: string; bold: boolean; x: number };
    const lines: Seg[][] = [];
    let line: Seg[] = [], cx = 0;
    for (const run of runs) {
      for (const tok of run.text.split(/(\s+)/)) {
        if (!tok) continue;
        const f = run.bold ? bold : regular;
        const w = f.widthOfTextAtSize(tok, size);
        const isWS = /^\s+$/.test(tok);
        if (!isWS && cx + w > maxW && cx > 0) { lines.push(line); line = []; cx = 0; }
        if (isWS && cx === 0) continue;
        line.push({ text: tok, bold: run.bold, x: cx });
        cx += w;
      }
    }
    if (line.length) lines.push(line);
    for (const segs of lines) {
      ensureY(size + 3);
      for (const s of segs)
        page.drawText(s.text, { x: M + indent + s.x, y, size, font: s.bold ? bold : regular, color: rgb(0, 0, 0) });
      y -= size + 3;
    }
  }

  const $ = load(html);
  for (const el of $('body').children().toArray()) {
    if (el.type !== 'tag') continue;
    const tag = (el.name || '').toLowerCase();
    const $el = $(el);

    if (tag === 'h1') {
      y -= 6; drawBlock($el.text().trim(), bold, 16); y -= 4;
    } else if (tag === 'h2') {
      y -= 4; drawBlock($el.text().trim(), bold, 14); y -= 3;
    } else if (tag === 'h3') {
      y -= 3; drawBlock($el.text().trim(), bold, 12); y -= 2;
    } else if (tag === 'p') {
      const runs = extractRuns(el as unknown as Record<string, unknown>);
      if (runs.some(r => r.text.trim())) { renderRuns(runs, 11); y -= 4; }
    } else if (tag === 'ul' || tag === 'ol') {
      $el.children('li').each((i, li) => {
        const bullet = tag === 'ol' ? `${i + 1}.` : '•';
        const wrapped = wrapWords($(li).text().trim(), regular, 11, CW - 18);
        wrapped.forEach((ln, j) => {
          ensureY(14);
          if (j === 0) page.drawText(bullet, { x: M + 2, y, size: 11, font: regular, color: rgb(0, 0, 0) });
          page.drawText(ln, { x: M + 16, y, size: 11, font: regular, color: rgb(0, 0, 0) });
          y -= 14;
        });
      });
      y -= 4;
    } else if (tag === 'table') {
      const rows = $el.find('tr').toArray();
      if (!rows.length) continue;
      const maxCols = Math.max(...rows.map(r => $(r).find('td,th').length));
      if (!maxCols) continue;
      const colW = CW / maxCols;
      const cs = 10, cp = 4, clh = cs + 3;
      for (const row of rows) {
        const cells = $(row).find('td,th').toArray();
        const isHdr = cells.length > 0 && cells.every(c => c.name === 'th');
        const cf = isHdr ? bold : regular;
        const wrapped = cells.map(c => {
          const span = parseInt($(c).attr('colspan') || '1');
          return wrapWords($(c).text().trim(), cf, cs, colW * span - cp * 2);
        });
        const rowH = Math.max(1, ...wrapped.map(w => w.length)) * clh + cp * 2;
        ensureY(rowH + 2);
        const rowTopY = y;
        let cellX = M;
        cells.forEach((cell, ci) => {
          const span = parseInt($(cell).attr('colspan') || '1');
          const cw = colW * span;
          page.drawRectangle({
            x: cellX, y: rowTopY - rowH, width: cw, height: rowH,
            borderColor: rgb(0.6, 0.6, 0.6), borderWidth: 0.5,
            color: isHdr ? rgb(0.92, 0.92, 0.92) : rgb(1, 1, 1),
          });
          wrapped[ci].forEach((ln, li) => {
            page.drawText(ln, {
              x: cellX + cp, y: rowTopY - cp - cs - li * clh,
              size: cs, font: cf, color: rgb(0, 0, 0),
            });
          });
          cellX += cw;
        });
        y -= rowH;
      }
      y -= 6;
    } else if (tag === 'br') {
      y -= 8;
    }
  }

  return doc.save();
}

export async function mergePdfs(pdfBuffers: ArrayBuffer[]): Promise<Uint8Array> {
  const merged = await PDFDocument.create();

  for (const buffer of pdfBuffers) {
    const doc = await PDFDocument.load(buffer, { ignoreEncryption: true });
    const indices = doc.getPageIndices();
    const copied = await merged.copyPages(doc, indices);
    copied.forEach(p => merged.addPage(p));
  }

  return merged.save();
}
