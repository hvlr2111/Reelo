import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ThemeProvider } from "./ThemeProvider";
import { useTheme } from "./useTheme";

function ThemeControl() {
  const { setTheme } = useTheme();
  return (
    <button onClick={() => setTheme("dark")} type="button">
      Use dark theme
    </button>
  );
}

describe("ThemeProvider", () => {
  it("persists the selected theme and applies the dark class", async () => {
    const view = render(
      <ThemeProvider>
        <ThemeControl />
      </ThemeProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Use dark theme" }));

    await waitFor(() => {
      expect(window.localStorage.getItem("reelo-theme")).toBe("dark");
      expect(document.documentElement.classList.contains("dark")).toBe(true);
    });

    view.unmount();
    render(
      <ThemeProvider>
        <ThemeControl />
      </ThemeProvider>,
    );
    await waitFor(() =>
      expect(document.documentElement.classList.contains("dark")).toBe(true),
    );
  });
});
