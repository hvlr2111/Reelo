import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AuthContext } from "@/context/auth-context";
import type { AuthContextValue } from "@/context/auth-context";
import { ProtectedRoute } from "./ProtectedRoute";

function authValue(user: AuthContextValue["user"]): AuthContextValue {
  return {
    user,
    isLoading: false,
    initializationError: null,
    refresh: async () => {},
    login: async () => {},
    register: async () => {},
    logout: async () => {},
    updateUser: () => {},
  };
}

describe("ProtectedRoute", () => {
  it("redirects logged-out users to login", () => {
    render(
      <AuthContext.Provider value={authValue(null)}>
        <MemoryRouter initialEntries={["/private"]}>
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/private" element={<p>Private content</p>} />
            </Route>
            <Route path="/login" element={<p>Login page</p>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    );

    expect(screen.getByText("Login page")).toBeTruthy();
  });
});
