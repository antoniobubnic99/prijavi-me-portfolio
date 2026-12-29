import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  app: {} as Record<string, unknown>,
  jobs: new Map<string, unknown>(),
  events: new Set<string>(),
  failAppUpdate: false,
  failJob: false,
}));
const mail = vi.hoisted(() => ({
  sendPaymentConfirmation: vi.fn(async () => {}),
  sendAdminNewApplication: vi.fn(async () => {}),
  sendApplicationRefunded: vi.fn(async () => {}),
}));
const refundsCreate = vi.hoisted(() => vi.fn(async () => ({})));

vi.mock('@/lib/email', () => mail);
vi.mock('@/lib/stripe', () => ({ stripe: { refunds: { create: refundsCreate } } }));
vi.mock('stripe', () => ({
  default: class { webhooks = { constructEvent: (body: string) => JSON.parse(body) }; },
}));

const DB_ERROR = { code: '08006', message: 'veza prekinuta' };
const client = {
  from: (table: string) => {
    if (table === 'processed_stripe_events') return {
      select: () => ({ eq: (_: string, id: string) => ({
        maybeSingle: async () => ({ data: state.events.has(id) ? { stripe_event_id: id } : null }),
      }) }),
      insert: async (r: { stripe_event_id: string }) => {
        if (state.events.has(r.stripe_event_id)) return { error: { code: '23505' } };
        state.events.add(r.stripe_event_id);
        return { error: null };
      },
    };
    if (table === 'pdf_build_jobs') return {
      upsert: async (r: { stripe_event_id: string }) => {
        if (state.failJob) return { error: DB_ERROR };
        if (!state.jobs.has(r.stripe_event_id)) state.jobs.set(r.stripe_event_id, r);
        return { error: null };
      },
    };
    return {
      select: () => ({ eq: () => ({ single: async () => ({ data: state.app, error: null }) }) }),
      update: (values: Record<string, unknown>) => {
        const run = async () => {
          if (state.failAppUpdate) return { error: DB_ERROR };
          Object.assign(state.app, values);
          return { error: null };
        };
        const chain = { eq: () => chain, then: (ok: (v: unknown) => unknown) => run().then(ok) };
        return chain;
      },
    };
  },
};
vi.mock('@/lib/supabase/server', () => ({ createServiceClient: () => client }));

import { POST } from '@/app/api/webhooks/stripe/route';
import { issueRefundAndNotify } from '@/lib/refund';

const deliver = () => POST(new Request('http://test/api', {
  method: 'POST',
  headers: { 'stripe-signature': 'x' },
  body: JSON.stringify({
    id: 'evt_1', type: 'checkout.session.completed',
    data: { object: { id: 'cs_1', payment_intent: 'pi_1', metadata: { application_id: 'a1' } } },
  }),
}) as never);

beforeEach(() => {
  vi.clearAllMocks();
  state.app = {
    status_placanja: 'unpaid', status_slanja: 'u_obradi', stripe_payment_intent: null,
    users: { ime: 'Ana', prezime: 'Test', email: 'ana@example.com' },
    contests: { naslov: 'Referent', institucija: 'Grad' },
  };
  state.jobs.clear();
  state.events.clear();
  state.failAppUpdate = state.failJob = false;
});

describe('Stripe webhook', () => {
  it('ponovljeni event ne stvara drugi posao ni drugi mail', async () => {
    await deliver();
    const res = await deliver();
    expect(await res.json()).toMatchObject({ duplicate: true });
    expect(state.app.status_placanja).toBe('paid');
    expect(state.jobs.size).toBe(1);
    expect(mail.sendPaymentConfirmation).toHaveBeenCalledTimes(1);
  });

  it.each(['failAppUpdate', 'failJob'] as const)('nakon greške (%s) Stripeov retry dovrši plaćanje', async flag => {
    state[flag] = true;
    expect((await deliver()).status).toBe(500);
    expect(state.events.size).toBe(0);
    expect(mail.sendPaymentConfirmation).not.toHaveBeenCalled();

    state[flag] = false;
    expect((await deliver()).status).toBe(200);
    expect(state.app.status_placanja).toBe('paid');
    expect(state.jobs.size).toBe(1);
    expect(mail.sendPaymentConfirmation).toHaveBeenCalledTimes(1);
  });
});

describe('povrat novca', () => {
  it('vraća po spremljenom payment intentu, samo jednom', async () => {
    state.app.stripe_payment_intent = 'pi_1';
    await issueRefundAndNotify(client as never, 'a1');
    await issueRefundAndNotify(client as never, 'a1');
    expect(refundsCreate).toHaveBeenCalledTimes(1);
    expect(refundsCreate).toHaveBeenCalledWith({ payment_intent: 'pi_1' }, { idempotencyKey: 'refund-a1' });
    expect(state.app.status_slanja).toBe('refunded');
  });

  it('neuspjeli povrat ne označava prijavu vraćenom i ne javlja korisniku', async () => {
    state.app.stripe_payment_intent = 'pi_1';
    refundsCreate.mockRejectedValueOnce(new Error('stripe down'));
    await expect(issueRefundAndNotify(client as never, 'a1')).rejects.toThrow('stripe down');
    expect(state.app.status_slanja).toBe('u_obradi');
    expect(mail.sendApplicationRefunded).not.toHaveBeenCalled();
  });
});
