import Stripe from 'stripe';

export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-02-24.acacia',
});

interface CheckoutOptions {
  customerId?: string;
  includeCheck?: boolean;
  discountApplied?: boolean;
}

export async function createCheckoutSession(
  applicationId: string,
  userEmail: string,
  contestName: string,
  unitAmountCents: number,
  options: CheckoutOptions = {}
): Promise<string> {
  const { customerId, includeCheck = false, discountApplied = false } = options;
  const baseAmount = includeCheck ? unitAmountCents - 300 : unitAmountCents;

  const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = [
    {
      price_data: {
        currency: 'eur',
        unit_amount: baseAmount,
        product_data: {
          name: `Prijava na natječaj: ${contestName}`,
          description: 'Usluga pripreme i slanja papirnate prijave poštom',
        },
      },
      quantity: 1,
    },
  ];

  if (includeCheck) {
    lineItems.push({
      price_data: {
        currency: 'eur',
        unit_amount: 300,
        product_data: {
          name: 'Provjera kompletnosti dokumentacije',
          description: 'AI provjera je li vaša prijava potpuna prema uvjetima natječaja',
        },
      },
      quantity: 1,
    });
  }

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    mode: 'payment',
    // Bez ovoga link vrijedi 24 h, pa bi se moglo platiti i nakon isteka roka
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
    ...(customerId ? { customer: customerId } : { customer_email: userEmail }),
    line_items: lineItems,
    metadata: {
      application_id: applicationId,
      include_check: includeCheck ? 'true' : 'false',
      discount_applied: discountApplied ? 'true' : 'false',
    },
    success_url: `${process.env.NEXT_PUBLIC_APP_URL}/applications/${applicationId}?payment=success`,
    cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/applications/${applicationId}?payment=cancelled`,
  });

  return session.url!;
}
