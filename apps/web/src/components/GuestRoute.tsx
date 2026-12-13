import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/useAuth";

export function GuestRoute() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-950 text-gray-300">
        Loading your account…
      </main>
    );
  }

  return user ? <Navigate to="/" replace /> : <Outlet />;
}
