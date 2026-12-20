import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AuthContext } from "@/context/auth-context";
import type { AuthContextValue } from "@/context/auth-context";
import { CommentsSheet } from "./CommentsSheet";
import { server } from "@/test/server";

const apiUrl = "http://localhost:3000";
const existingComment = {
  id: "comment-1",
  text: "A nice view.",
  createdAt: new Date().toISOString(),
  author: { id: "viewer", username: "viewer", avatarUrl: null },
  isMine: true,
};

const authValue: AuthContextValue = {
  user: {
    id: "viewer",
    username: "viewer",
    avatarUrl: null,
    bio: null,
    createdAt: new Date().toISOString(),
  },
  isLoading: false,
  initializationError: null,
  refresh: async () => {},
  login: async () => {},
  register: async () => {},
  logout: async () => {},
  updateUser: () => {},
};

describe("CommentsSheet", () => {
  it("adds a comment and confirms its deletion", async () => {
    server.use(
      http.get(`${apiUrl}/posts/post-1/comments`, () =>
        HttpResponse.json({ items: [existingComment], nextCursor: null }),
      ),
      http.post(`${apiUrl}/posts/post-1/comments`, async ({ request }) => {
        const body = (await request.json()) as { text: string };
        return HttpResponse.json({
          ...existingComment,
          id: "comment-new",
          text: body.text,
        });
      }),
      http.delete(
        `${apiUrl}/comments/comment-new`,
        () => new HttpResponse(null, { status: 204 }),
      ),
    );
    const client = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });

    render(
      <AuthContext.Provider value={authValue}>
        <QueryClientProvider client={client}>
          <MemoryRouter>
            <CommentsSheet postId="post-1" commentsCount={1}>
              Comments
            </CommentsSheet>
          </MemoryRouter>
        </QueryClientProvider>
      </AuthContext.Provider>,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "View comments, 1 comments" }),
    );
    expect(await screen.findByText("A nice view.")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Write a comment"), {
      target: { value: "A new #moment" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Post comment" }));
    expect(await screen.findByText("A new #moment")).toBeTruthy();

    const deleteButtons = screen.getAllByRole("button", {
      name: "Delete comment by @viewer",
    });
    fireEvent.click(deleteButtons[deleteButtons.length - 1]!);
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    await waitFor(() => expect(screen.queryByText("A new #moment")).toBeNull());
  });
});
