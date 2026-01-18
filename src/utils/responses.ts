import { logger } from "./logger";

import type { Response } from "express";


type ResponseData = object | unknown[] | string | null;

const buildResponse = (status: number, data: ResponseData) => {
  try {
    return {
      status,
      success: status >= 200 && status < 400,
      data,
    };
  } catch (error: any) {
    logger.error(
      {
        error: error.message,
        status,
      },
      "buildResponse: Error building response"
    );
    throw error;
  }
};

const ok = <T extends ResponseData>(res: Response, data: T, status = 200) => {
  try {
    const responseObj = buildResponse(status, data);
    
    let result;
    try {
      result = res.status(status).json(responseObj);
    } catch (jsonError: any) {
      // If headers are already sent, the response was likely sent successfully
      // and this error is from a post-send issue (like stream error)
      if (res.headersSent) {
        return res;
      }
      throw jsonError;
    }
    
    return result;
  } catch (error: any) {
    // Only try to send error if headers haven't been sent
    if (!res.headersSent) {
      try {
        return res.status(500).json({
          status: 500,
          success: false,
          data: { message: "Internal server error" },
        });
      } catch (sendError: any) {
        logger.error(
          {
            error: {
              name: sendError.name,
              message: sendError.message,
            },
          },
          "Failed to send error response"
        );
      }
    } else {
      // Don't throw if headers already sent - response was likely sent successfully
      return res;
    }
    
    throw error;
  }
};

const fail = (res: Response, data: ResponseData, status = 400) => {
  const payload =
    typeof data === "string"
      ? { message: data }
      : data ?? { message: "An error occurred" };
  return res.status(status).json(buildResponse(status, payload));
};

export const response = (res: Response, data: ResponseData, status = 200) => {
  if (status < 400) {
    return ok(res, data, status);
  } else {
    return fail(res, data, status);
  }
};

export const okHtml = (res: Response, html: string, status = 200) =>
  res.status(status).type("html").send(html);

export const okFile = (res: Response, filePath: string, status = 200) =>
  res.status(status).sendFile(filePath);

export const okRaw = (res: Response, data: unknown, status = 200) =>
  res.status(status).send(data);
