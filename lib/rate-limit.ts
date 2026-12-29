/**
 * Rate limiting utility koristeći Upstash Redis.
 * Gracefully no-ops (dopušta request) ako env vars nisu postavljeni —
 * važno za dev okolinu i postupno uvođenje.
 *
 * Env vars potrebni za aktivaciju:
 *   UPSTASH_REDIS_REST_URL
 *   UPSTASH_REDIS_REST_TOKEN
 */

let ratelimit: import('@upstash/ratelimit').Ratelimit | null = null;

async function getRatelimiter(): Promise<import('@upstash/ratelimit').Ratelimit | null> {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return null;
  }

  if (ratelimit) return ratelimit;

  try {
    const { Redis } = await import('@upstash/redis');
    const { Ratelimit } = await import('@upstash/ratelimit');

    const redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });

    ratelimit = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(20, '1 h'),
      analytics: false,
      prefix: 'rl:upload',
    });
  } catch (e) {
    console.error('[RateLimit] Inicijalizacija nije uspjela:', e);
    return null;
  }

  return ratelimit;
}

export type RateLimitResult = { allowed: true } | { allowed: false; resetAt: number };

/**
 * Provjeri rate limit za zadani identifikator (userId ili IP).
 * @param identifier - jedinstveni ključ (npr. user ID)
 * @param limit      - max zahtjeva u prozoru (default: 20/sat)
 */
export async function checkRateLimit(
  identifier: string,
  limit: number = 20,
): Promise<RateLimitResult> {
  const limiter = await getRatelimiter();

  if (!limiter) {
    // Upstash nije konfiguriran — propusti sve (dev mode ili postepeno uvođenje)
    return { allowed: true };
  }

  try {
    const { success, reset } = await limiter.limit(`${identifier}:${limit}`);
    if (success) return { allowed: true };
    return { allowed: false, resetAt: reset };
  } catch (e) {
    // Greška u Redis konekciji — fail open (ne blokiramo korisnike zbog Redis problema)
    console.error('[RateLimit] Provjera nije uspjela, propuštam request:', e);
    return { allowed: true };
  }
}
