import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { expect, it } from "vitest";
import { AuthContext } from "@/context/auth-context";
import type { AuthContextValue } from "@/context/auth-context";
import { FollowButton } from "@/components/FollowButton";
import { server } from "@/test/server";

function makeAuth(): AuthContextValue {
  return {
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
}

it("optimistically follows and rolls the cache back when the request fails", async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  client.setQueryData(["profile", "sam"], {
    id: "sam-id",
    username: "sam",
    bio: null,
    avatarUrl: null,
    createdAt: new Date().toISOString(),
    postsCount: 0,
    followersCount: 2,
    followingCount: 0,
    isFollowing: false,
    isSelf: false,
  });

  let release!: () => void;
  const pendingResponse = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.post("http://localhost:3000/users/sam-id/follow", async () => {
      await pendingResponse;
      return HttpResponse.json({ error: "Follow failed." }, { status: 500 });
    }),
  );

  render(
    <AuthContext.Provider value={makeAuth()}>
      <QueryClientProvider client={client}>
        <FollowButton
          user={{ id: "sam-id", username: "sam", isFollowing: false }}
        />
      </QueryClientProvider>
    </AuthContext.Provider>,
  );

  fireEvent.click(screen.getByRole("button", { name: "Follow @sam" }));
  await waitFor(() => {
    expect(client.getQueryData(["profile", "sam"])).toMatchObject({
      isFollowing: true,
      followersCount: 3,
    });
  });

  release();
  await waitFor(() => {
    expect(client.getQueryData(["profile", "sam"])).toMatchObject({
      isFollowing: false,
      followersCount: 2,
    });
  });
});
