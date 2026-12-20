// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { SearchBar } from "@/components/SearchBar";

const mocks = vi.hoisted(() => ({
  addSearch: vi.fn(),
  removeSearch: vi.fn(),
  clearSearches: vi.fn(),
  useSearchSuggest: vi.fn(),
}));

vi.mock("@/hooks/useSearch", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/useSearch")>();
  return {
    ...actual,
    useSearchSuggest: mocks.useSearchSuggest,
    useTrendingHashtags: () => ({
      data: [],
      isFetching: false,
    }),
  };
});

vi.mock("@/hooks/useRecentSearches", () => ({
  useRecentSearches: () => ({
    searches: [],
    addSearch: mocks.addSearch,
    removeSearch: mocks.removeSearch,
    clearSearches: mocks.clearSearches,
  }),
}));

vi.mock("@/components/FollowButton", () => ({
  FollowButton: () => null,
}));

vi.mock("@/components/GradientAvatar", () => ({
  GradientAvatar: () => <span aria-hidden="true" />,
}));

describe("SearchBar keyboard navigation", () => {
  beforeEach(() => {
    mocks.useSearchSuggest.mockReturnValue({
      data: {
        users: [
          {
            id: "user-1",
            username: "alex",
            avatarUrl: null,
            bio: "Photographer",
            followersCount: 5,
            isFollowing: false,
            isSelf: false,
          },
        ],
        hashtags: [{ name: "alexart", postsCount: 2 }],
      },
      isFetching: false,
      isPending: false,
      isPlaceholderData: false,
      isError: false,
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  it("moves the active option with the arrow keys", () => {
    render(
      <MemoryRouter>
        <SearchBar value="alex" onChange={vi.fn()} />
      </MemoryRouter>,
    );
    const input = screen.getByRole("combobox");
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.getAttribute("aria-activedescendant")).toBe("user-user-1");

    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(input.getAttribute("aria-activedescendant")).toBe("hashtag-alexart");

    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(input.getAttribute("aria-activedescendant")).toBe("user-user-1");
  });

  it("waits 300ms after typing before requesting suggestions", () => {
    vi.useFakeTimers();
    render(
      <MemoryRouter>
        <SearchBar />
      </MemoryRouter>,
    );
    mocks.useSearchSuggest.mockClear();
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "alex" },
    });

    act(() => vi.advanceTimersByTime(299));
    expect(
      mocks.useSearchSuggest.mock.calls.some((args) => args[0] === "alex"),
    ).toBe(false);

    act(() => vi.advanceTimersByTime(1));
    expect(
      mocks.useSearchSuggest.mock.calls.some((args) => args[0] === "alex"),
    ).toBe(true);
  });
});
