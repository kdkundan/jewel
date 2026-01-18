import { logger } from "../utils/logger";
import { response } from "../utils/responses";

import type { NextFunction, Request, Response } from "express";

type ErrorWithStatus = {
  status?: number;
  statusCode?: number;
  message?: string;
};

const resolveStatus = (err: ErrorWithStatus): number => {
  const status = err.status ?? err.statusCode;
  if (typeof status === "number" && status >= 400 && status < 600) {
    return status;
  }
  return 500;
};

export const errorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  const errorLike = (err ?? {}) as ErrorWithStatus;
  const status = resolveStatus(errorLike);
  const message =
    err instanceof Error
      ? err.message
      : typeof err === "string"
      ? err
      : "Internal server error";

  // If headers are already sent, the response was likely sent successfully
  // and this error is from a post-send issue (like stream error)
  if (res.headersSent) {
    logger.warn(
      {
        err,
        status,
        stack: err instanceof Error ? err.stack : undefined,
        url: req.url,
        method: req.method,
        headersSent: res.headersSent,
        errorName: err instanceof Error ? err.name : typeof err,
      },
      "Error after response sent (response likely successful)"
    );
    return; // Don't try to send error response if headers already sent
  }

  logger.error(
    {
      err,
      status,
      stack: err instanceof Error ? err.stack : undefined,
      url: req.url,
      method: req.method,
      headersSent: res.headersSent,
      errorName: err instanceof Error ? err.name : typeof err,
    },
    "Request failed"
  );

  // Only send error response if headers haven't been sent
  try {
    response(
      res,
      {
        message,
      },
      status
    );
  } catch (responseError: any) {
    logger.error(
      {
        error: {
          name: responseError.name,
          message: responseError.message,
          stack: responseError.stack,
        },
        originalError: message,
        headersSent: res.headersSent,
      },
      "Failed to send error response"
    );
  }
};
