import { createContext } from "react";
import type { AuthUser } from "../lib/authApi";
import type { LoginFormValues, RegisterFormValues } from "../schemas/auth";

export interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  initializationError: string | null;
  refresh: () => Promise<void>;
  login: (values: LoginFormValues) => Promise<void>;
  register: (values: RegisterFormValues) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
