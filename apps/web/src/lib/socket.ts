import { io } from "socket.io-client";
import type { Socket } from "socket.io-client";

const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000";

let socket: Socket | null = null;

export function getAppSocket(): Socket {
  if (!socket) {
    socket = io(apiUrl, {
      autoConnect: false,
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 500,
      reconnectionDelayMax: 10_000,
      randomizationFactor: 0.5,
    });
  }
  return socket;
}

export function clearAppSocket(): void {
  socket?.disconnect();
  socket = null;
}
