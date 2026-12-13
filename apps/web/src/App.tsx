import { useState } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { GuestRoute } from "./components/GuestRoute";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { useAuth } from "./context/useAuth";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";

function App() {
  const { user, initializationError, refresh, logout } = useAuth();
  const [logoutError, setLogoutError] = useState<string | null>(null);

  const handleLogout = async () => {
    setLogoutError(null);

    try {
      await logout();
    } catch (error) {
      setLogoutError(
        error instanceof Error ? error.message : "Unable to log out.",
      );
    }
  };

  return (
    <>
      {initializationError && (
        <div
          className="fixed inset-x-0 top-0 z-10 flex items-center justify-center gap-3 bg-rose-950 px-4 py-3 text-sm text-rose-100"
          role="alert"
        >
          <span>{initializationError}</span>
          <button
            className="font-semibold underline"
            onClick={() => void refresh()}
            type="button"
          >
            Retry
          </button>
        </div>
      )}
      <Routes>
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route element={<ProtectedRoute />}>
          <Route
            path="/"
            element={
              <main className="flex min-h-screen items-center justify-center bg-gray-950 px-6 text-white">
                <section className="text-center">
                  <p className="text-sm font-semibold uppercase tracking-[0.3em] text-fuchsia-400">
                    Reelo
                  </p>
                  <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-6xl">
                    Welcome, {user?.username}.
                  </h1>
                  <p className="mx-auto mt-5 max-w-xl text-lg text-gray-400">
                    You’re signed in and ready to share.
                  </p>
                  {logoutError && (
                    <p className="mt-4 text-sm text-rose-400" role="alert">
                      {logoutError}
                    </p>
                  )}
                  <button
                    className="mt-8 rounded-lg border border-gray-700 px-5 py-3 font-semibold text-white transition hover:border-fuchsia-400 hover:text-fuchsia-300"
                    onClick={() => void handleLogout()}
                    type="button"
                  >
                    Log out
                  </button>
                </section>
              </main>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default App;
