// Login tokens: a signed JWT holding the user's id, sent in an httpOnly cookie
// (JavaScript in the browser can't read it, which protects it from XSS).
import type { Response } from "express";
import jwt from "jsonwebtoken";
import { AUTH_COOKIE, TOKEN_TTL_DAYS } from "../config.ts";
import { env, isProduction } from "../env.ts";

const TTL_MS = TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

export function signToken(userId: string): string {
  return jwt.sign({}, env.JWT_SECRET, { subject: userId, expiresIn: `${TOKEN_TTL_DAYS}d` });
}

/** Returns the user id, or null if the token is missing, invalid or expired. */
export function verifyToken(token: string | undefined): string | null {
  if (!token) return null;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET);
    return typeof payload === "object" && typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

// In production the frontend (Vercel) and backend (EC2) are on different domains,
// so the cookie must be SameSite=None + Secure. Locally both are on localhost.
const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? ("none" as const) : ("lax" as const),
  path: "/",
};

export function setAuthCookie(res: Response, userId: string): void {
  res.cookie(AUTH_COOKIE, signToken(userId), { ...cookieOptions, maxAge: TTL_MS });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE, cookieOptions);
}
