import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationBell } from "./NotificationBell";

const mocks = vi.hoisted(() => ({ unreadCount: 0 }));

vi.mock("@/hooks/useNotifications", () => ({
  useUnreadCount: () => ({ data: { count: mocks.unreadCount } }),
  useNotifications: () => ({
    data: { pages: [{ items: [] }] },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
}));

describe("NotificationBell", () => {
  beforeEach(() => {
    mocks.unreadCount = 0;
  });

  it("announces the unread count and caps the visible badge at 9+", () => {
    mocks.unreadCount = 12;
    render(
      <MemoryRouter>
        <NotificationBell mobile />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("link", { name: "Notifications, 12 unread" }),
    ).toBeTruthy();
    expect(screen.getByText("9+")).toBeTruthy();
  });

  it("hides the badge at zero", () => {
    render(
      <MemoryRouter>
        <NotificationBell mobile />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole("link", { name: "Notifications, 0 unread" }),
    ).toBeTruthy();
    expect(screen.queryByText("9+")).toBeNull();
  });
});
