import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const notFoundHandler: RequestHandler = (_request, _response, next) => {
  next(new HttpError(404, "NOT_FOUND", "The requested API route does not exist"));
};

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof HttpError) {
    response.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details !== undefined ? { details: error.details } : {}),
      },
    });
    return;
  }
  const transportError = error as { status?: unknown; type?: unknown };
  if (error?.code==="LIMIT_FILE_SIZE" || transportError.status === 413 || transportError.type === "entity.too.large") {
    response.status(413).json({
      error: { code: "PAYLOAD_TOO_LARGE", message: "Request body exceeds the size limit" },
    });
    return;
  }
  if (error instanceof ZodError) {
    response.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: "Request validation failed",
        details: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      },
    });
    return;
  }
  if (error instanceof SyntaxError && "body" in error) {
    response.status(400).json({
      error: { code: "INVALID_JSON", message: "Request body must be valid JSON" },
    });
    return;
  }

  if (typeof transportError.status === "number"
    && transportError.status >= 400
    && transportError.status < 500) {
    response.status(transportError.status).json({
      error: { code: "REQUEST_REJECTED", message: "The request could not be processed" },
    });
    return;
  }

  console.error("Unhandled API error", error instanceof Error ? error.name : "Unknown error");
  response.status(500).json({
    error: { code: "INTERNAL_ERROR", message: "An unexpected server error occurred" },
  });
};

