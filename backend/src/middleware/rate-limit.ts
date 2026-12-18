import type { Request, RequestHandler, Response } from "express";
import { HttpError } from "./errors.js";

interface Bucket {
  count: number;
  resetAt: number;
}

export class RateLimiter {
  private readonly buckets = new Map<string, Bucket>();

  consume(key: string, limit: number, windowMs: number): { allowed: boolean; retryAfter: number } {
    const now = Date.now();
    if (this.buckets.size > 10_000) {
      for (const [bucketKey, bucket] of this.buckets) {
        if (bucket.resetAt <= now) {
          this.buckets.delete(bucketKey);
        }
      }
    }

    const current = this.buckets.get(key);
    if (!current || current.resetAt <= now) {
      this.buckets.set(key, { count: 1, resetAt: now + windowMs });
      return { allowed: true, retryAfter: 0 };
    }
    current.count += 1;
    return {
      allowed: current.count <= limit,
      retryAfter: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }
}

export function ipRateLimit(
  limiter: RateLimiter,
  namespace: string,
  limit: number,
  windowMs: number,
): RequestHandler {
  return (request: Request, response: Response, next) => {
    const result = limiter.consume(`${namespace}:ip:${request.ip ?? "unknown"}`, limit, windowMs);
    if (!result.allowed) {
      response.setHeader("Retry-After", result.retryAfter);
      next(new HttpError(429, "RATE_LIMITED", "Too many requests; please retry later"));
      return;
    }
    next();
  };
}

export function enforceSessionRateLimit(
  limiter: RateLimiter,
  sessionId: string,
  limit: number,
  windowMs: number,
  response: Response,
): void {
  const result = limiter.consume(`chat:session:${sessionId}`, limit, windowMs);
  if (!result.allowed) {
    response.setHeader("Retry-After", result.retryAfter);
    throw new HttpError(429, "RATE_LIMITED", "Too many messages in this session; please retry later");
  }
}
