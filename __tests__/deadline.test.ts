import { beforeEach, describe, expect, it, vi } from 'vitest';
import { danaDoRoka, primaPrijave, rokIstekao } from '@/lib/deadline';

const state = vi.hoisted(() => ({ contest: null as Record<string, unknown> | null }));
const createCheckoutSession = vi.hoisted(() => vi.fn(async () => 'https://stripe.test/x'));

vi.mock('@/lib/stripe', () => ({ createCheckoutSession }));
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: async () => ({ allowed: true }) }));
vi.mock('@/lib/b2b', () => ({ getUserOrg: async () => null, PLAN_CONFIG: {}, getOrgStripeCustomer: vi.fn() }));
vi.mock('@/lib/subscriptions', () => ({
  hasActiveSubscription: async () => false, SUBSCRIPTION_DISCOUNT: 0, YEARLY_DISCOUNT_CAP: 0,
  getOrCreateStripeCustomer: async () => 'cus_1',
}));
vi.mock('@/lib/supabase/server', () => ({
  createServiceClient: () => {
    const chain = { eq: () => chain, then: (ok: (v: unknown) => unknown) => Promise.resolve({ error: null }).then(ok) };
    return { from: () => ({ update: () => chain }) };
  },
}));
vi.mock('@/lib/auth-helpers', () => ({
  requireUser: async () => ({
    ok: true, user: { id: 'u1', email: 'ana@example.com' },
    supabase: {
      from: (table: string) => {
        const chain = {
          select: () => chain, eq: () => chain,
          single: async () => ({ data: { id: 'a1', status_placanja: 'unpaid', contests: state.contest } }),
          is: async () => ({ data: table === 'documents' ? [{ page_count: 1 }] : [] }),
        };
        return chain;
      },
    },
  }),
}));

import { POST } from '@/app/api/checkout/route';

const NOW = new Date('2026-12-27T17:00:00Z');

describe('rok natječaja', () => {
  it('zadnji dan nije istekao, ali se više ne naplaćuje', () => {
    expect(danaDoRoka('2026-12-27', NOW)).toBe(0);
    expect(rokIstekao('2026-12-27', NOW)).toBe(false);
    expect(primaPrijave('2026-12-27', NOW)).toBe(false);
  });
  it('dan ranije je otvoren, dan kasnije istekao, bez roka otvoren', () => {
    expect(primaPrijave('2026-12-28', NOW)).toBe(true);
    expect(rokIstekao('2026-12-26', NOW)).toBe(true);
    expect(primaPrijave(null, NOW)).toBe(true);
  });
  it('dan se mijenja u ponoć po Zagrebu', () => {
    expect(danaDoRoka('2026-12-28', new Date('2026-12-27T23:30:00Z'))).toBe(0);
  });
});

describe('POST /api/checkout', () => {
  const pay = () => POST(new Request('http://test/api/checkout', {
    method: 'POST', body: JSON.stringify({ application_id: 'a1' }),
  }) as never);

  beforeEach(() => createCheckoutSession.mockClear());

  it.each([
    ['istekao rok', { naslov: 'R', rok_prijave: '2020-01-01', aktivan: true }],
    ['ugašen natječaj', { naslov: 'R', rok_prijave: null, aktivan: false }],
    ['skriven natječaj', null],
  ])('%s: nema naplate', async (_, contest) => {
    state.contest = contest;
    expect((await pay()).status).toBe(409);
    expect(createCheckoutSession).not.toHaveBeenCalled();
  });

  it('otvoren natječaj ide na plaćanje', async () => {
    state.contest = { naslov: 'R', rok_prijave: '2099-01-01', aktivan: true };
    expect((await pay()).status).toBe(200);
    expect(createCheckoutSession).toHaveBeenCalledOnce();
  });
});
