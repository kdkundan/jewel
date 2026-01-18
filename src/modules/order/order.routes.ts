import { Router } from "express";

import { authenticate } from "../../middlewares/auth.middleware";

import {
  createOrUpdateCartOrderController,
  createOrderController,
  getCartOrderController,
  getOrderController,
  getUserOrdersController,
} from "./order.controller";

const router: Router = Router();

// Cart routes - work for both authenticated and guest users
router.post("/cart", createOrUpdateCartOrderController);
router.get("/cart", getCartOrderController);

// Protected routes - require authentication
router.use(authenticate); // Require login for all order routes below

router.post("/", createOrderController);
router.get("/my-orders", getUserOrdersController);
router.get("/:id", getOrderController);

export default router;
