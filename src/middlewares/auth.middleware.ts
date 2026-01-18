import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";

import { appConfig } from "../config/env";
import { User } from "../modules/user/user.model";
import { createError } from "../utils/error";
import { logger } from "../utils/logger";

// --- Types ---
export interface JWTUser {
  userId: string;
  email: string;
  role: string;
  iat?: number;
  exp?: number;
}

// --- Middleware: Verify JWT from Cookie ---
export const authenticate = (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  logger.debug("authenticate: Starting authentication", {
    hasCookies: !!req.cookies,
    cookieKeys: req.cookies ? Object.keys(req.cookies) : [],
  });

  // Get token from cookie
  const token = req.cookies?.accessToken;

  if (!token) {
    logger.warn("authenticate: No access token in cookies", {
      cookies: req.cookies,
    });
    return next(createError(401, "No access token provided"));
  }

  try {
    logger.debug("authenticate: Verifying JWT token");
    // Verify JWT token
    const decoded = jwt.verify(token, appConfig.env.JWT_SECRET) as JWTUser;
    logger.debug("authenticate: Token verified", {
      userId: decoded.userId,
      email: decoded.email,
    });

    // Fetch user from database to ensure they still exist and are active
    User.findById(decoded.userId)
      .populate("profileId")
      .populate("phoneId")
      .then((user) => {
        logger.debug("authenticate: User query completed", {
          userId: decoded.userId,
          found: !!user,
          hasProfile: !!user?.profileId,
          hasPhone: !!user?.phoneId,
        });

        if (!user) {
          logger.warn("authenticate: User not found in database", {
            userId: decoded.userId,
          });
          return next(createError(401, "User not found"));
        }

        if (user.status !== "active") {
          logger.warn("authenticate: User account not active", {
            userId: decoded.userId,
            status: user.status,
          });
          return next(createError(403, "Account is not active"));
        }

        // Attach user info to request
        req.user = {
          _id: user._id.toString(),
          email: user.email,
          role: user.role,
          ...decoded,
        };

        logger.debug("authenticate: Authentication successful", {
          userId: req.user._id,
          email: req.user.email,
        });

        next();
      })
      .catch((dbErr) => {
        logger.error("authenticate: Database error", {
          userId: decoded.userId,
          error: {
            name: dbErr.name,
            message: dbErr.message,
            stack: dbErr.stack,
          },
        });
        next(dbErr);
      });
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      logger.warn("authenticate: Token expired");
      return next(createError(401, "Token expired"));
    }
    if (err instanceof jwt.JsonWebTokenError) {
      logger.warn("authenticate: Invalid token", {
        error: err.message,
      });
      return next(createError(401, "Invalid token"));
    }
    logger.error("authenticate: Unexpected error", {
      error: {
        name: (err as Error).name,
        message: (err as Error).message,
        stack: (err as Error).stack,
      },
    });
    return next(createError(401, "Authentication failed"));
  }
};

// --- Middleware: Require Role (RBAC) ---
export const requireRole = (role: string) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || req.user.role !== role) {
      return next(createError(403, `Requires ${role} role`));
    }
    next();
  };
};

// Backwards compatibility with existing code or specific helper
export const requireAdmin = requireRole("admin");
