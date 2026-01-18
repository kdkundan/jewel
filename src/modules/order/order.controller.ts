import { Request, Response } from "express";

import { asyncHandler } from "../../utils/asyncHandler";
import { createError } from "../../utils/error";
import { response } from "../../utils/responses";

import {
  createOrUpdateCartOrder,
  createOrder,
  getCartOrder,
  getOrderById,
  getUserOrders,
} from "./order.service";

export const createOrderController = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    if (!userId) throw createError(401, "Unauthorized");

    const { items } = req.body;
    const order = await createOrder(userId, items);
    response(res, order, 201);
  }
);

export const getOrderController = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    const order = await getOrderById(id as string);
    // Optional: Check if order belongs to user
    response(res, order);
  }
);

export const getUserOrdersController = asyncHandler(
  async (req: Request, res: Response) => {
    const userId = req.user?.id;
    if (!userId) throw createError(401, "Unauthorized");

    const orders = await getUserOrders(userId);
    response(res, orders);
  }
);

/**
 * Create or update cart order
 * Works with or without authentication
 * If authenticated, uses req.user.id
 * If not authenticated, expects userId in request body (for guest users)
 */
export const createOrUpdateCartOrderController = asyncHandler(
  async (req: Request, res: Response) => {
    // Try to get userId from authenticated user first
    let userId = req.user?._id || req.user?.id;
    
    // If not authenticated, get userId from request body (for guest users)
    if (!userId) {
      userId = req.body.userId;
      if (!userId) {
        throw createError(400, "userId is required when not authenticated");
      }
    }

    const { items } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0) {
      throw createError(400, "items array is required and must not be empty");
    }

    const order = await createOrUpdateCartOrder(String(userId), items);
    response(res, order, 201);
  }
);

/**
 * Get cart order for a user
 * Works with or without authentication
 */
export const getCartOrderController = asyncHandler(
  async (req: Request, res: Response) => {
    // Try to get userId from authenticated user first
    let userId = req.user?._id || req.user?.id;
    
    // If not authenticated, get userId from query params (for guest users)
    if (!userId) {
      userId = req.query.userId as string;
      if (!userId) {
        throw createError(400, "userId is required when not authenticated");
      }
    }

    const order = await getCartOrder(String(userId));
    if (!order) {
      response(res, null, 404);
      return;
    }
    response(res, order);
  }
);
