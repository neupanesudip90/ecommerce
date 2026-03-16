// src/lib/stripe.ts

import Stripe from "stripe";

if (!process.env.STRIPE_SECRET_KEY) {
  throw new Error("STRIPE_SECRET_KEY is not defined");
}

// ─────────────────────────────────────────
// STRIPE CLIENT
// ─────────────────────────────────────────
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: "2026-02-25.clover" as const,
});

export default stripe;

// ─────────────────────────────────────────
// CREATE PAYMENT INTENT
// creates a payment intent on Stripe
// returns clientSecret for frontend
// ─────────────────────────────────────────
export const createPaymentIntent = async (
  amount: number, // in smallest currency unit (paisa/cents)
  currency: string, // "usd", "npr" etc
  orderId: string,
  customerEmail: string,
): Promise<{
  clientSecret: string;
  paymentIntentId: string;
}> => {
  const paymentIntent = await stripe.paymentIntents.create({
    amount,
    currency,
    metadata: {
      orderId,
      customerEmail,
    },
    receipt_email: customerEmail,
    automatic_payment_methods: {
      enabled: true,
    },
  });

  return {
    clientSecret: paymentIntent.client_secret!,
    paymentIntentId: paymentIntent.id,
  };
};

// ─────────────────────────────────────────
// RETRIEVE PAYMENT INTENT
// check payment status
// ─────────────────────────────────────────
export const retrievePaymentIntent = async (
  paymentIntentId: string,
): Promise<Stripe.PaymentIntent> => {
  return stripe.paymentIntents.retrieve(paymentIntentId);
};

// ─────────────────────────────────────────
// CONSTRUCT WEBHOOK EVENT
// verifies webhook signature from Stripe
// ─────────────────────────────────────────
export const constructWebhookEvent = (
  payload: Buffer,
  signature: string,
  webhookSecret: string,
): Stripe.Event => {
  return stripe.webhooks.constructEvent(payload, signature, webhookSecret);
};

// ─────────────────────────────────────────
// CREATE REFUND
// ─────────────────────────────────────────
export const createRefund = async (
  paymentIntentId: string,
  amount?: number, // partial refund if provided
): Promise<Stripe.Refund> => {
  return stripe.refunds.create({
    payment_intent: paymentIntentId,
    ...(amount && { amount }),
  });
};
