import type { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import {
  AUTH_COOKIE_NAME,
  clearAuthCookie,
  getUserIdFromToken,
} from "../lib/authToken";

export const optionalAuth: RequestHandler = (request, response, next) => {
  const token: unknown = request.cookies?.[AUTH_COOKIE_NAME];

  if (typeof token !== "string") {
    next();
    return;
  }

  try {
    request.auth = { userId: getUserIdFromToken(token) };
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      clearAuthCookie(response);
      next();
      return;
    }

    next(error);
  }
};
