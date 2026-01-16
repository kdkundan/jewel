import { Request, Response } from "express";

import { asyncHandler } from "../../utils/asyncHandler";
import { createError } from "../../utils/error";
import { response } from "../../utils/responses";

import {
  createCheckoutSession,
  type CheckoutSessionItem,
} from "./stripe.service";

export const initializeStripePayment = asyncHandler(
  async (req: Request, res: Response) => {
    const { items, successUrl, cancelUrl } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      throw createError(400, "Items array is required and must not be empty");
    }

    // Validate items structure
    const validatedItems: CheckoutSessionItem[] = items.map((item: unknown) => {
      if (
        !item ||
        typeof item !== "object" ||
        !("id" in item) ||
        !("quantity" in item)
      ) {
        throw createError(
          400,
          "Each item must have 'id' and 'quantity' fields"
        );
      }

      const itemObj = item as {
        id: string | number;
        quantity: number;
        priceInCents?: number;
        name?: string;
      };

      if (
        typeof itemObj.quantity !== "number" ||
        itemObj.quantity <= 0
      ) {
        throw createError(400, "Quantity must be a positive number");
      }

      return {
        id: itemObj.id,
        quantity: itemObj.quantity,
        priceInCents: itemObj.priceInCents,
        name: itemObj.name,
      };
    });

    const result = await createCheckoutSession({
      items: validatedItems,
      successUrl,
      cancelUrl,
    });

    response(res, result, 200);
  }
);
