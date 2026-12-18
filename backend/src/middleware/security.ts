import cors from "cors";
import type { RequestHandler } from "express";
import { HttpError } from "./errors.js";

export function corsMiddleware(webOrigins: readonly string[]) {
  return cors({
    origin(origin, callback) {
      if (!origin || webOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new HttpError(403, "ORIGIN_FORBIDDEN", "This origin is not allowed"));
      }
    },
    methods: ["GET", "POST", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "X-Session-Id",
      "X-Session-Token",
      "X-Admin-Token",
    ],
    maxAge: 600,
  });
}

export const securityHeaders: RequestHandler = (_request, response, next) => {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Referrer-Policy", "no-referrer");
  response.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
};

