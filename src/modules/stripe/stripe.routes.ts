import { Router } from "express";

import * as stripeController from "./stripe.controller";

export const stripeRouter = Router();

stripeRouter.post(
  "/create-checkout-session",
  stripeController.initializeStripePayment
);
