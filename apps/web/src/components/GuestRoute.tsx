import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { SessionLoading } from "@/components/SessionLoading";

export function GuestRoute() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <SessionLoading />;
  }

  return user ? <Navigate to="/" replace /> : <Outlet />;
}
