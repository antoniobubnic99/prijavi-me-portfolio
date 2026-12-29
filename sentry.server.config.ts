import * as Sentry from '@sentry/nextjs';

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1.0,
  debug: false,
  beforeSend(event) {
    // Ne šalji normalne auth flowove kao greške
    const msg = event.exception?.values?.[0]?.value ?? '';
    if (msg.includes('Neautentificiran') || msg.includes('Zabranjen pristup')) return null;
    return event;
  },
});
