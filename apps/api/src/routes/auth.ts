import bcrypt from "bcryptjs";
import { Router } from "express";
import type { Prisma } from "@prisma/client";
import { asyncHandler } from "../middleware/asyncHandler";
import { HttpError } from "../middleware/errorHandler";
import { requireAuth } from "../middleware/requireAuth";
import { clearAuthCookie, setAuthCookie } from "../lib/authToken";
import { prisma } from "../lib/prisma";
import { loginSchema, registerSchema } from "../schemas/auth";

const publicUserSelect = {
  id: true,
  username: true,
  email: true,
  avatarUrl: true,
  bio: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

const loginUserSelect = {
  ...publicUserSelect,
  passwordHash: true,
} satisfies Prisma.UserSelect;

type PublicUser = {
  id: string;
  username: string;
  email: string;
  avatarUrl: string | null;
  bio: string | null;
  createdAt: Date;
};

function toPublicUser(user: PublicUser) {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    createdAt: user.createdAt,
  };
}

export const authRouter = Router();

authRouter.post(
  "/register",
  asyncHandler(async (request, response) => {
    const input = registerSchema.parse(request.body);
    const passwordHash = await bcrypt.hash(input.password, 12);
    const user = await prisma.user.create({
      data: {
        username: input.username,
        email: input.email,
        passwordHash,
      },
      select: publicUserSelect,
    });

    setAuthCookie(response, user.id);
    response.status(201).json({ user: toPublicUser(user) });
  }),
);

authRouter.post(
  "/login",
  asyncHandler(async (request, response) => {
    const input = loginSchema.parse(request.body);
    const user = await prisma.user.findUnique({
      where: { email: input.email },
      select: loginUserSelect,
    });

    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw new HttpError(401, "Invalid email or password.");
    }

    setAuthCookie(response, user.id);
    response.json({ user: toPublicUser(user) });
  }),
);

authRouter.post("/logout", (_request, response) => {
  clearAuthCookie(response);
  response.json({ message: "Logged out." });
});

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (request, response) => {
    if (!request.auth) {
      throw new HttpError(401, "Authentication required.");
    }

    const user = await prisma.user.findUnique({
      where: { id: request.auth.userId },
      select: publicUserSelect,
    });

    if (!user) {
      clearAuthCookie(response);
      throw new HttpError(401, "Authentication required.");
    }

    response.json({ user: toPublicUser(user) });
  }),
);
