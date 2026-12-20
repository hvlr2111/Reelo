// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useRecentSearches } from "@/hooks/useRecentSearches";

describe("useRecentSearches", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it("persists, caps, removes, and clears recent searches", () => {
    const { result, unmount } = renderHook(() => useRecentSearches());

    act(() => {
      result.current.addSearch({ type: "user", value: "alex" });
      result.current.addSearch({ type: "hashtag", value: "travel" });
      for (let index = 0; index < 9; index += 1) {
        result.current.addSearch({ type: "text", value: `query-${index}` });
      }
    });
    expect(result.current.searches).toHaveLength(8);
    expect(result.current.searches[0]).toEqual({
      type: "text",
      value: "query-8",
    });

    act(() => {
      result.current.clearSearches();
      result.current.addSearch({ type: "user", value: "alex" });
      result.current.addSearch({ type: "hashtag", value: "travel" });
    });
    expect(result.current.searches).toEqual([
      { type: "hashtag", value: "travel" },
      { type: "user", value: "alex" },
    ]);

    unmount();
    const persisted = renderHook(() => useRecentSearches());
    expect(persisted.result.current.searches).toHaveLength(2);
    act(() =>
      persisted.result.current.removeSearch({
        type: "user",
        value: "alex",
      }),
    );
    expect(persisted.result.current.searches).toEqual([
      { type: "hashtag", value: "travel" },
    ]);
    act(() => persisted.result.current.clearSearches());
    expect(persisted.result.current.searches).toEqual([]);
  });
});
