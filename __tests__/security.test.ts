import { afterEach, describe, expect, it, vi } from 'vitest';
import { getInviteSecret, isCronAuthorized } from '@/lib/secrets';
import { jsonLd } from '@/lib/json-ld';

afterEach(() => vi.unstubAllEnvs());

describe('isCronAuthorized', () => {
  it('odbija sve kad CRON_SECRET nije postavljen', () => {
    vi.stubEnv('CRON_SECRET', undefined);
    expect(isCronAuthorized('Bearer undefined')).toBe(false);
    expect(isCronAuthorized('Bearer ')).toBe(false);
    expect(isCronAuthorized(null)).toBe(false);
  });

  it('prihvaća samo točnu tajnu', () => {
    vi.stubEnv('CRON_SECRET', 'tajna');
    expect(isCronAuthorized('Bearer tajna')).toBe(true);
    expect(isCronAuthorized('Bearer tajnA')).toBe(false);
    expect(isCronAuthorized('tajna')).toBe(false);
  });
});

describe('getInviteSecret', () => {
  it.each([undefined, '', 'prekratko'])('odbija %s', value => {
    vi.stubEnv('INVITE_SECRET', value);
    expect(() => getInviteSecret()).toThrow();
  });
});

describe('jsonLd', () => {
  it('ne dopušta zatvaranje script oznake, a podaci ostaju isti', () => {
    const data = { description: '</script><script>alert(1)</script>' };
    expect(jsonLd(data)).not.toContain('<');
    expect(JSON.parse(jsonLd(data))).toEqual(data);
  });
});
