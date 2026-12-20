import "dotenv/config";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { env } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import { feedRouter } from "./routes/feed";
import { authRouter } from "./routes/auth";
import { commentsRouter, postInteractionsRouter } from "./routes/interactions";
import { postsRouter } from "./routes/posts";
import { uploadsRouter } from "./routes/uploads";
import { usersRouter } from "./routes/users";
import { notificationsRouter } from "./routes/notifications";
import { searchRouter } from "./routes/search";

export const app = express();

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === "test" ? 100 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_request, response) => {
    response
      .status(429)
      .json({ error: "Too many authentication attempts. Try again later." });
  },
});

app.disable("x-powered-by");
app.use(cors({ origin: env.CLIENT_ORIGIN, credentials: true }));
app.use(express.json({ limit: "10kb" }));
app.use(cookieParser());
app.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});
app.use("/auth", authRateLimit, authRouter);
app.use("/uploads", uploadsRouter);
app.use("/posts", postsRouter);
app.use("/posts", postInteractionsRouter);
app.use("/comments", commentsRouter);
app.use("/", feedRouter);
app.use("/users", usersRouter);
app.use("/notifications", notificationsRouter);
app.use("/search", searchRouter);
app.use(errorHandler);
