import { Types } from "mongoose";

import { createError } from "../../utils/error";
import { getProductById } from "../product/product.service";
import { getUserByEmail } from "../user/user.service";

import { Order } from "./order.model";
import { IOrderItem, OrderStatus } from "./order.types";

/**
 * Resolve userId to ObjectId
 * userId can be either:
 * - A valid MongoDB ObjectId string (24 hex characters)
 * - An email address (will look up user by email)
 */
const resolveUserIdToObjectId = async (userId: string): Promise<Types.ObjectId> => {
  // Check if userId is a valid ObjectId
  if (Types.ObjectId.isValid(userId) && userId.length === 24) {
    return new Types.ObjectId(userId);
  }

  // If not a valid ObjectId, treat it as an email and look up the user
  const user = await getUserByEmail(userId);
  if (!user) {
    throw createError(404, `User not found: ${userId}`);
  }

  return user._id as Types.ObjectId;
};

export const createOrder = async (
  userId: string,
  items: { productId: string; quantity: number }[]
) => {
  if (!items || items.length === 0) {
    throw createError(400, "Order must have at least one item");
  }

  let totalAmount = 0;
  const orderItems: IOrderItem[] = [];

  for (const item of items) {
    const product = await getProductById(item.productId);

    if (!product) {
      throw createError(404, `Product not found: ${item.productId}`);
    }

    if (product.stock < item.quantity) {
      throw createError(400, `Insufficient stock for product: ${product.name}`);
    }

    // Use the calculated final price from product service
    // product.pricing is populated by getProductById
    const priceAtOrder = product.pricing?.finalPrice || 0;

    orderItems.push({
      productId: new Types.ObjectId(item.productId),
      productName: product.name,
      quantity: item.quantity,
      priceAtOrder,
      currency: product.pricing?.currency || "INR", // Default to INR if not set
    });

    totalAmount += priceAtOrder * item.quantity;
  }

  const order = new Order({
    userId: new Types.ObjectId(userId),
    items: orderItems,
    totalAmount,
    status: OrderStatus.PENDING,
  });

  return await order.save();
};

export const getOrderById = async (orderId: string) => {
  const order = await Order.findById(orderId).populate("items.productId");
  if (!order) {
    throw createError(404, "Order not found");
  }
  return order;
};

export const getUserOrders = async (userId: string) => {
  return await Order.find({ userId }).sort({ createdAt: -1 });
};

export const updateOrderStatus = async (
  orderId: string,
  status: OrderStatus
) => {
  const order = await Order.findByIdAndUpdate(
    orderId,
    { status },
    { new: true }
  );
  if (!order) {
    throw createError(404, "Order not found");
  }
  return order;
};

/**
 * Create or update cart order
 * If an order with IN_CART status exists for the user, update it
 * Otherwise, create a new one
 */
export const createOrUpdateCartOrder = async (
  userId: string,
  items: { productId: string; quantity: number }[]
) => {
  if (!items || items.length === 0) {
    throw createError(400, "Order must have at least one item");
  }

  // Resolve userId to ObjectId (handles both ObjectId strings and emails)
  const userObjectId = await resolveUserIdToObjectId(userId);

  // Check if there's an existing IN_CART order for this user
  const existingCartOrder = await Order.findOne({
    userId: userObjectId,
    status: OrderStatus.IN_CART,
  });

  let totalAmount = 0;
  const orderItems: IOrderItem[] = [];

  // Build order items from cart items
  for (const item of items) {
    const product = await getProductById(item.productId);

    if (!product) {
      throw createError(404, `Product not found: ${item.productId}`);
    }

    // Use the calculated final price from product service
    // getProductById returns product with pricing.finalPrice calculated
    const priceAtOrder = product.pricing?.finalPrice || 0;
    
    if (priceAtOrder === 0) {
      throw createError(400, `Product ${product.name} has no valid price`);
    }

    orderItems.push({
      productId: new Types.ObjectId(item.productId),
      productName: product.name,
      quantity: item.quantity,
      priceAtOrder,
      currency: product.pricing?.currency || "INR",
    });

    totalAmount += priceAtOrder * item.quantity;
  }

  if (existingCartOrder) {
    // Update existing cart order
    existingCartOrder.items = orderItems;
    existingCartOrder.totalAmount = totalAmount;
    existingCartOrder.updatedAt = new Date();
    return await existingCartOrder.save();
  } else {
    // Create new cart order
    const order = new Order({
      userId: userObjectId,
      items: orderItems,
      totalAmount,
      status: OrderStatus.IN_CART,
    });
    return await order.save();
  }
};

/**
 * Get cart order for a user
 */
export const getCartOrder = async (userId: string) => {
  // Resolve userId to ObjectId (handles both ObjectId strings and emails)
  const userObjectId = await resolveUserIdToObjectId(userId);
  
  return await Order.findOne({
    userId: userObjectId,
    status: OrderStatus.IN_CART,
  }).populate("items.productId");
};
