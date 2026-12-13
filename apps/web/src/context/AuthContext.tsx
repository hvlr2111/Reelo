import { useCallback, useEffect, useMemo, useState } from "react";
import type { PropsWithChildren } from "react";
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from "../lib/authApi";
import type { AuthUser } from "../lib/authApi";
import type { LoginFormValues, RegisterFormValues } from "../schemas/auth";
import { AuthContext } from "./auth-context";

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [initializationError, setInitializationError] = useState<string | null>(
    null,
  );

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setInitializationError(null);

    try {
      setUser(await getCurrentUser());
    } catch (error) {
      setUser(null);
      setInitializationError(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then((currentUser) => {
        if (active) {
          setUser(currentUser);
          setInitializationError(null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setUser(null);
          setInitializationError(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (values: LoginFormValues) => {
    setUser(await loginUser(values));
    setInitializationError(null);
  }, []);

  const register = useCallback(async (values: RegisterFormValues) => {
    setUser(await registerUser(values));
    setInitializationError(null);
  }, []);

  const logout = useCallback(async () => {
    await logoutUser();
    setUser(null);
  }, []);

  const updateUser = useCallback(
    (updates: Partial<Pick<AuthUser, "username" | "bio" | "avatarUrl">>) => {
      setUser((currentUser) =>
        currentUser ? { ...currentUser, ...updates } : currentUser,
      );
    },
    [],
  );

  const value = useMemo(
    () => ({
      user,
      isLoading,
      initializationError,
      refresh,
      login,
      register,
      logout,
      updateUser,
    }),
    [
      user,
      isLoading,
      initializationError,
      refresh,
      login,
      register,
      logout,
      updateUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
