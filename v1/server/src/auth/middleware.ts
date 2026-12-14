import type { Request, RequestHandler } from "express";
import { AUTH_COOKIE } from "../config.ts";
import { HttpError } from "../lib/errors.ts";
import { verifyToken } from "./tokens.ts";

/** Lets the request through only with a valid login cookie, and sets req.userId. */
export const requireAuth: RequestHandler = (req, _res, next) => {
  const userId = verifyToken(req.cookies?.[AUTH_COOKIE]);
  if (!userId) throw new HttpError(401, "Please log in.");
  req.userId = userId;
  next();
};

/** The logged-in user's id, for routes behind requireAuth. */
export function userIdOf(req: Request): string {
  if (!req.userId) throw new HttpError(401, "Please log in.");
  return req.userId;
}
