import { vi } from 'vitest';

// Mock external dependencies that require API keys
vi.mock('../lib/stripe', () => ({
  stripe: {},
}));

vi.mock('../lib/supabase/server', () => ({
  createServiceClient: () => ({}),
  createClient: () => Promise.resolve({}),
}));

import { describe, it, expect } from 'vitest';
import { calculateApplicationCost, calculatePostage, isValidDocxBuffer, hasPdfMagicBytes, hasDocxMagicBytes, ENVELOPE, HANDLING, COST_PER_PAGE } from '../lib/pdf-validation';
import { verifyInviteToken } from '../lib/b2b';
import { createHmac } from 'crypto';

// ---------------------------------------------------------------------------
// calculateApplicationCost
// ---------------------------------------------------------------------------
describe('calculateApplicationCost', () => {
  it('returns 0 for 0 pages', () => {
    expect(calculateApplicationCost(0)).toBe(0);
  });

  it('calculates correctly for 20 pages', () => {
    const expected = calculatePostage(20) + ENVELOPE + HANDLING + 20 * COST_PER_PAGE;
    expect(calculateApplicationCost(20)).toBeCloseTo(expected, 5);
  });

  it('calculates correctly for 1 page', () => {
    const expected = calculatePostage(1) + ENVELOPE + HANDLING + 1 * COST_PER_PAGE;
    expect(calculateApplicationCost(1)).toBeCloseTo(expected, 5);
  });

  it('scales linearly with page count', () => {
    const diff = calculateApplicationCost(21) - calculateApplicationCost(20);
    expect(diff).toBeCloseTo(COST_PER_PAGE, 5);
  });
});

// ---------------------------------------------------------------------------
// verifyInviteToken
// ---------------------------------------------------------------------------
describe('verifyInviteToken', () => {
  const secret = 'x'.repeat(32);

  function makeToken(payload: object): string {
    const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const sig = createHmac('sha256', secret).update(encoded).digest('base64url');
    return `${encoded}.${sig}`;
  }

  it('returns null for malformed token', () => {
    expect(verifyInviteToken('notavalidtoken')).toBeNull();
  });

  it('returns null for tampered HMAC', () => {
    const payload = Buffer.from(JSON.stringify({ orgId: 'x', email: 'a@b.com', exp: Date.now() + 60000 })).toString('base64url');
    const token = `${payload}.invalidsig`;
    process.env.INVITE_SECRET = secret;
    expect(verifyInviteToken(token)).toBeNull();
  });

  it('returns payload for valid token', () => {
    process.env.INVITE_SECRET = secret;
    const payload = { orgId: 'org-1', email: 'user@example.com', exp: Date.now() + 60000 };
    const token = makeToken(payload);
    const result = verifyInviteToken(token);
    expect(result).not.toBeNull();
    expect(result?.orgId).toBe('org-1');
    expect(result?.email).toBe('user@example.com');
  });
});

// ---------------------------------------------------------------------------
// isValidDocxBuffer
// ---------------------------------------------------------------------------
describe('isValidDocxBuffer', () => {
  function makeDocxHeader(): ArrayBuffer {
    // ZIP local file header with [Content_Types].xml as first entry
    const filename = '[Content_Types].xml';
    const fnBytes = Buffer.from(filename, 'utf8');
    const header = Buffer.alloc(30 + fnBytes.length);
    // PK signature
    header[0] = 0x50; header[1] = 0x4b; header[2] = 0x03; header[3] = 0x04;
    // filename length at offset 26-27
    header[26] = fnBytes.length & 0xff;
    header[27] = (fnBytes.length >> 8) & 0xff;
    fnBytes.copy(header, 30);
    return header.buffer.slice(header.byteOffset, header.byteOffset + header.byteLength);
  }

  it('accepts valid DOCX ZIP structure', () => {
    expect(isValidDocxBuffer(makeDocxHeader())).toBe(true);
  });

  it('rejects generic ZIP without [Content_Types].xml first entry', () => {
    const filename = 'something_else.txt';
    const fnBytes = Buffer.from(filename, 'utf8');
    const header = Buffer.alloc(30 + fnBytes.length);
    header[0] = 0x50; header[1] = 0x4b; header[2] = 0x03; header[3] = 0x04;
    header[26] = fnBytes.length & 0xff;
    header[27] = (fnBytes.length >> 8) & 0xff;
    fnBytes.copy(header, 30);
    const buf = header.buffer.slice(header.byteOffset, header.byteOffset + header.byteLength);
    expect(isValidDocxBuffer(buf)).toBe(false);
  });

  it('rejects empty buffer', () => {
    expect(isValidDocxBuffer(new ArrayBuffer(0))).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// hasPdfMagicBytes
// ---------------------------------------------------------------------------
describe('hasPdfMagicBytes', () => {
  it('accepts %PDF header', () => {
    const buf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x00]);
    expect(hasPdfMagicBytes(buf)).toBe(true);
  });

  it('rejects non-PDF header', () => {
    const buf = new Uint8Array([0x00, 0x00, 0x00, 0x00]);
    expect(hasPdfMagicBytes(buf)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// hasDocxMagicBytes
// ---------------------------------------------------------------------------
describe('hasDocxMagicBytes', () => {
  it('accepts PK ZIP header', () => {
    const buf = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);
    expect(hasDocxMagicBytes(buf)).toBe(true);
  });

  it('rejects non-ZIP header', () => {
    const buf = new Uint8Array([0x00, 0x00, 0x00, 0x00]);
    expect(hasDocxMagicBytes(buf)).toBe(false);
  });
});
