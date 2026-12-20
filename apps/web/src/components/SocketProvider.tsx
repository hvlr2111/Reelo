import { useEffect, useMemo } from "react";
import type { PropsWithChildren } from "react";
import { useAuth } from "@/context/useAuth";
import { SocketContext } from "@/context/socket-context";
import { getAppSocket } from "@/lib/socket";

export function SocketProvider({ children }: PropsWithChildren) {
  const { user, isLoading } = useAuth();
  const userId = user?.id;
  const socket = useMemo(
    () => (!isLoading && userId ? getAppSocket() : null),
    [isLoading, userId],
  );

  useEffect(() => {
    if (!socket) return;
    socket.connect();
    return () => {
      socket.disconnect();
    };
  }, [socket]);

  return (
    <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>
  );
}
