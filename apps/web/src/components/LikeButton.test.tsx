// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LikeButton } from "@/components/LikeButton";
import { useLikeToggle } from "@/hooks/useInteractions";
import type { FeedItem } from "@/lib/feedApi";
import type { FeedPage } from "@/lib/feedApi";

const mocks = vi.hoisted(() => ({
  getPostLikes: vi.fn(),
  setPostLiked: vi.fn(),
}));

vi.mock("@/context/useAuth", () => ({
  useAuth: () => ({ user: null }),
}));

vi.mock("@/lib/interactionsApi", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/interactionsApi")>();
  return {
    ...actual,
    getPostLikes: mocks.getPostLikes,
    setPostLiked: mocks.setPostLiked,
  };
});

const post: FeedItem = {
  id: "post-1",
  mediaUrl: "https://res.cloudinary.com/test/image/upload/post.jpg",
  thumbnailUrl: null,
  mediaType: "IMAGE",
  width: 800,
  height: 1000,
  duration: null,
  caption: null,
  createdAt: "2026-12-01T10:00:00.000Z",
  author: { id: "author", username: "author", avatarUrl: null },
  likesCount: 4,
  commentsCount: 0,
  likedByMe: false,
};

function TestLikeButton() {
  const mutation = useLikeToggle(post);
  return <LikeButton mutation={mutation} post={post} />;
}

describe("LikeButton", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("optimistically updates every cached post list and reconciles the server count", async () => {
    const client = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    const feedPage: FeedPage = { items: [post], nextCursor: null };
    const listKeys = [
      ["feed"],
      ["explore"],
      ["tag-posts", "summer"],
      ["user-posts", "author"],
    ];
    listKeys.forEach((queryKey) =>
      client.setQueryData(queryKey, {
        pages: [feedPage],
        pageParams: [null],
      }),
    );
    client.setQueryData(["post", "post-1"], post);
    mocks.getPostLikes.mockResolvedValue({ items: [], nextCursor: null });
    let resolveLike!: (result: { liked: boolean; likesCount: number }) => void;
    mocks.setPostLiked.mockReturnValue(
      new Promise((resolve) => {
        resolveLike = resolve;
      }),
    );

    render(
      <QueryClientProvider client={client}>
        <TestLikeButton />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Like" }));

    await waitFor(() => {
      for (const queryKey of listKeys) {
        expect(
          client.getQueryData<{ pages: { items: FeedItem[] }[] }>(queryKey)
            ?.pages[0]?.items[0],
        ).toMatchObject({ likedByMe: true, likesCount: 5 });
      }
      expect(client.getQueryData<FeedItem>(["post", "post-1"])).toMatchObject({
        likedByMe: true,
        likesCount: 5,
      });
    });

    await act(async () => {
      resolveLike({ liked: true, likesCount: 5 });
      await Promise.resolve();
    });
    expect(mocks.setPostLiked).toHaveBeenCalledWith("post-1", true);
  });
});
