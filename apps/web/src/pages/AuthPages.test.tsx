import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { ReactNode } from "react";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeProvider";
import { server } from "@/test/server";
import { LoginPage } from "./LoginPage";
import { RegisterPage } from "./RegisterPage";

const apiUrl = "http://localhost:3000";

function renderWithAuth(page: ReactNode) {
  return render(
    <MemoryRouter>
      <ThemeProvider>
        <AuthProvider>{page}</AuthProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
}

describe("authentication pages", () => {
  it("shows login validation and server errors", async () => {
    server.use(
      http.post(`${apiUrl}/auth/login`, () =>
        HttpResponse.json(
          { error: "Invalid email or password." },
          { status: 401 },
        ),
      ),
    );
    renderWithAuth(<LoginPage />);

    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(
      await screen.findByText("Enter a valid email address."),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "alex@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "Password123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Invalid email or password.",
    );
  });

  it("shows register validation and server errors", async () => {
    server.use(
      http.post(`${apiUrl}/auth/register`, () =>
        HttpResponse.json(
          { error: "Username is already taken." },
          { status: 409 },
        ),
      ),
    );
    renderWithAuth(<RegisterPage />);

    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    expect(
      await screen.findByText("Username must be at least 3 characters."),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Username"), {
      target: { value: "alex_1" },
    });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "alex@example.test" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "Password123!" },
    });
    fireEvent.change(screen.getByLabelText("Confirm password"), {
      target: { value: "Password123!" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "Username is already taken.",
      );
    });
  });
});
