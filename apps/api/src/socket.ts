import type { Server as HttpServer } from "node:http";
import cookie from "cookie";
import { Server } from "socket.io";
import { env } from "./config/env";
import { AUTH_COOKIE_NAME, getUserIdFromToken } from "./lib/authToken";

let io: Server | null = null;

export function initSocket(server: HttpServer): Server {
  if (io) return io;

  io = new Server(server, {
    cors: {
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const cookies = cookie.parse(socket.handshake.headers.cookie ?? "");
    const token = cookies[AUTH_COOKIE_NAME];
    if (!token) {
      next(new Error("unauthorized"));
      return;
    }

    try {
      socket.data.userId = getUserIdFromToken(token);
      next();
    } catch {
      next(new Error("unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    const userId: unknown = socket.data.userId;
    if (typeof userId === "string") {
      void socket.join(`user:${userId}`);
    } else {
      socket.disconnect(true);
    }
  });

  return io;
}

export function isSocketInitialized(): boolean {
  return io !== null;
}

export function emitToUser(
  userId: string,
  event: string,
  payload: unknown,
): void {
  io?.to(`user:${userId}`).emit(event, payload);
}

export async function closeSocket(): Promise<void> {
  const active = io;
  io = null;
  if (!active) return;
  await new Promise<void>((resolve) => active.close(() => resolve()));
}
