import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { PostCard } from "./PostCard";
import type { FeedItem } from "@/lib/feedApi";
import { TooltipProvider } from "@/components/ui/tooltip";

vi.mock("@/context/useAuth", () => ({
  useAuth: () => ({ user: { id: "author-1" } }),
}));
vi.mock("@/hooks/useUsers", () => ({
  useDeletePost: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/useInteractions", () => ({
  useLikeToggle: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/components/LikeButton", () => ({
  LikeButton: () => <button type="button">Like</button>,
}));
vi.mock("@/components/CommentsSheet", () => ({
  CommentsSheet: ({ children }: { children: React.ReactNode }) => (
    <button type="button">{children}</button>
  ),
}));
vi.mock("@/components/VideoPlayer", () => ({
  VideoPlayer: ({ src }: { src: string }) => (
    <video aria-label="Video post" src={src} />
  ),
}));

const basePost: FeedItem = {
  id: "post-1",
  mediaUrl: "https://res.cloudinary.com/test-cloud/image/upload/post.jpg",
  thumbnailUrl: "https://res.cloudinary.com/test-cloud/image/upload/post.jpg",
  mediaType: "IMAGE",
  width: 1080,
  height: 1350,
  duration: null,
  caption: `A thoughtful caption with enough detail to expand and link #travel. ${"Extra caption text. ".repeat(8)}`,
  createdAt: new Date().toISOString(),
  author: { id: "author-1", username: "alex", avatarUrl: null },
  likesCount: 4,
  commentsCount: 2,
  likedByMe: false,
};

function renderPost(post: FeedItem) {
  return render(
    <MemoryRouter>
      <TooltipProvider>
        <PostCard post={post} />
      </TooltipProvider>
    </MemoryRouter>,
  );
}

describe("PostCard", () => {
  it("renders images, hashtag links, and expandable captions", () => {
    renderPost(basePost);

    expect(screen.getByAltText("Post by @alex")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "#travel" }).getAttribute("href"),
    ).toBe("/tag/travel");
    fireEvent.click(screen.getByRole("button", { name: "more" }));
    expect(screen.getByRole("button", { name: "less" })).toBeTruthy();
  });

  it("renders the video player variant", () => {
    renderPost({
      ...basePost,
      mediaType: "VIDEO",
      mediaUrl: "https://res.cloudinary.com/test-cloud/video/upload/post.mp4",
      duration: 12,
    });

    expect(screen.getByLabelText("Video post").getAttribute("src")).toContain(
      "post.mp4",
    );
  });
});
