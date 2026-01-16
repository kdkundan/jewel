import Stripe from "stripe";

import { env } from "../../config/env";
import { createError } from "../../utils/error";

let stripeInstance: Stripe | null = null;

export const getStripeInstance = (): Stripe => {
  if (!env.STRIPE_PRIVATE_KEY) {
    throw createError(500, "Stripe private key is not configured");
  }

  if (!stripeInstance) {
    stripeInstance = new Stripe(env.STRIPE_PRIVATE_KEY, {
      apiVersion: "2025-12-15.clover",
    });
  }

  return stripeInstance;
};

export interface CheckoutSessionItem {
  id: string | number;
  quantity: number;
  priceInCents?: number;
  name?: string;
}

export interface CreateCheckoutSessionParams {
  items: CheckoutSessionItem[];
  successUrl?: string;
  cancelUrl?: string;
}

export const createCheckoutSession = async (
  params: CreateCheckoutSessionParams
) => {
  const stripe = getStripeInstance();

  const { items, successUrl, cancelUrl } = params;

  // Only require CLIENT_URL if successUrl or cancelUrl are not provided
  const finalSuccessUrl = successUrl || (env.CLIENT_URL ? `${env.CLIENT_URL}/success.html` : null);
  const finalCancelUrl = cancelUrl || (env.CLIENT_URL ? `${env.CLIENT_URL}/cancel.html` : null);

  if (!finalSuccessUrl || !finalCancelUrl) {
    throw createError(
      400,
      "Either provide successUrl and cancelUrl in the request, or configure CLIENT_URL in environment variables"
    );
  }

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ["card"],
    mode: "payment",
    line_items: items.map((item) => {
      if (!item.priceInCents || !item.name) {
        throw createError(
          400,
          "Each item must have priceInCents and name when using price_data"
        );
      }

      return {
        price_data: {
          currency: "usd",
          product_data: {
            name: item.name,
          },
          unit_amount: item.priceInCents,
        },
        quantity: item.quantity,
      };
    }),
    success_url: finalSuccessUrl,
    cancel_url: finalCancelUrl,
  });

  return { url: session.url };
};
