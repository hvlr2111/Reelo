import { describe, expect, it } from "vitest";
import {
  buildCaption,
  buildFollowPairs,
  generateUniqueUsername,
  selectUniqueLikers,
  skewedRandomPick,
} from "./seedHelpers";

function constantRandom(value: number) {
  return () => value;
}

describe("seed helpers", () => {
  it("biases weighted picks toward popular items", () => {
    expect(skewedRandomPick(["popular", "rare"], constantRandom(0.1))).toBe(
      "popular",
    );
    expect(skewedRandomPick(["popular", "rare"], constantRandom(0.99))).toBe(
      "rare",
    );
  });

  it("builds short captions with unique tags and at most three sentences", () => {
    const caption = buildCaption(
      [
        [
          "A slow morning by the coast.",
          "The light was perfect.",
          "Saving this one.",
        ],
      ],
      ["travel", "nature", "coffee", "art"],
      constantRandom(0.4),
    );

    expect(caption).not.toBeNull();
    expect(caption?.match(/#[a-z0-9_]+/g)?.length).toBeGreaterThanOrEqual(1);
    expect(caption?.match(/#[a-z0-9_]+/g)?.length).toBeLessThanOrEqual(4);
    expect(caption?.split(". ").length).toBeLessThanOrEqual(3);
  });

  it("generates unique usernames within the app's lowercase username rules", () => {
    const used = new Set<string>();
    const usernames = Array.from({ length: 20 }, () =>
      generateUniqueUsername("Mira_Sky", used),
    );

    expect(new Set(usernames).size).toBe(usernames.length);
    expect(
      usernames.every((username) => /^[a-z0-9_]{3,20}$/.test(username)),
    ).toBe(true);
  });

  it("creates follows without self-edges or duplicates and keeps demo popular", () => {
    const userIds = ["demo", ...Array.from({ length: 24 }, (_, i) => `u${i}`)];
    const pairs = buildFollowPairs(userIds, constantRandom(0.35), "demo");
    const uniquePairs = new Set(
      pairs.map(
        ({ followerId, followingId }) => `${followerId}:${followingId}`,
      ),
    );
    const demoFollowing = pairs.filter(
      (pair) => pair.followerId === "demo",
    ).length;
    const followerCounts = userIds.map(
      (id) => pairs.filter((pair) => pair.followingId === id).length,
    );

    expect(pairs.every((pair) => pair.followerId !== pair.followingId)).toBe(
      true,
    );
    expect(uniquePairs.size).toBe(pairs.length);
    expect(demoFollowing).toBeGreaterThanOrEqual(12);
    expect(followerCounts[0]).toBeGreaterThanOrEqual(
      Math.max(...followerCounts.slice(1)),
    );
  });

  it("selects unique likers and excludes the post author", () => {
    const likers = selectUniqueLikers(
      ["demo", "alex", "alex", "sam", "mia"],
      "demo",
      20,
      constantRandom(0.5),
    );

    expect(likers).not.toContain("demo");
    expect(new Set(likers).size).toBe(likers.length);
    expect(likers).toHaveLength(3);
  });
});
