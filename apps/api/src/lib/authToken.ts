import type { CookieOptions, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";

export const AUTH_COOKIE_NAME = "reelo_session";
export const AUTH_TOKEN_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;

const cookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};

export function setAuthCookie(response: Response, userId: string): void {
  const token = jwt.sign({ sub: userId }, env.JWT_SECRET, {
    algorithm: "HS256",
    audience: "reelo-web",
    expiresIn: AUTH_TOKEN_MAX_AGE_SECONDS,
    issuer: "reelo-api",
  });

  response.cookie(AUTH_COOKIE_NAME, token, {
    ...cookieOptions,
    maxAge: AUTH_TOKEN_MAX_AGE_SECONDS * 1000,
  });
}

export function clearAuthCookie(response: Response): void {
  response.clearCookie(AUTH_COOKIE_NAME, cookieOptions);
}

export function getUserIdFromToken(token: string): string {
  const payload = jwt.verify(token, env.JWT_SECRET, {
    algorithms: ["HS256"],
    audience: "reelo-web",
    issuer: "reelo-api",
  });

  if (typeof payload === "string" || typeof payload.sub !== "string") {
    throw new jwt.JsonWebTokenError("Invalid authentication token.");
  }

  return payload.sub;
}
