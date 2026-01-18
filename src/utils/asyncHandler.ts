import { logger } from "./logger";

import type { NextFunction, Request, Response } from "express";

export const asyncHandler =
  (
    handler: (req: Request, res: Response, next: NextFunction) => Promise<void>
  ) =>
  (req: Request, res: Response, next: NextFunction) =>
    handler(req, res, next).catch((error) => {
      logger.error("asyncHandler: Caught error in async handler", {
        url: req.url,
        method: req.method,
        error: {
          name: error?.name,
          message: error?.message,
          stack: error?.stack,
          status: error?.status,
        },
        headersSent: res.headersSent,
      });
      next(error);
    });
