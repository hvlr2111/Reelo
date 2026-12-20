export type RandomSource = () => number;

function boundedRandom(random: RandomSource): number {
  return Math.max(0, Math.min(0.999_999_999, random()));
}

export function randomInteger(
  minimum: number,
  maximum: number,
  random: RandomSource,
): number {
  return minimum + Math.floor(boundedRandom(random) * (maximum - minimum + 1));
}

export function skewedRandomPick<T>(
  values: readonly T[],
  random: RandomSource,
  skew = 2,
): T {
  if (values.length === 0) throw new Error("Cannot pick from an empty list.");
  const index = Math.floor(boundedRandom(random) ** skew * values.length);
  return values[index]!;
}

export function generateUniqueUsername(
  base: string,
  used: Set<string>,
): string {
  const normalized = base
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 20);
  const seed = normalized.length >= 3 ? normalized : `${normalized}user`;
  let candidate = seed.slice(0, 20);
  let suffix = 1;

  while (used.has(candidate)) {
    const tail = String(suffix);
    candidate = `${seed.slice(0, 20 - tail.length)}${tail}`;
    suffix += 1;
  }

  used.add(candidate);
  return candidate;
}

export function buildCaption(
  sentencePools: readonly (readonly string[])[],
  hashtagPool: readonly string[],
  random: RandomSource,
): string | null {
  if (
    random() < 0.12 ||
    sentencePools.length === 0 ||
    hashtagPool.length === 0
  ) {
    return null;
  }

  const sentences = skewedRandomPick(sentencePools, random, 1.25);
  const sentenceCount = randomInteger(0, 3, random);
  const selectedSentences: string[] = [];
  const availableSentences = [...new Set(sentences)];
  while (
    selectedSentences.length <
    Math.min(sentenceCount, availableSentences.length)
  ) {
    const sentence = skewedRandomPick(availableSentences, random, 1.1);
    selectedSentences.push(sentence);
    availableSentences.splice(availableSentences.indexOf(sentence), 1);
  }

  const tagCount = randomInteger(1, 4, random);
  const selectedTags: string[] = [];
  const availableTags = [...hashtagPool];
  const targetTagCount = Math.min(tagCount, new Set(hashtagPool).size);
  while (selectedTags.length < targetTagCount) {
    const tag = skewedRandomPick(availableTags, random, 1.8);
    selectedTags.push(tag);
    for (let index = availableTags.length - 1; index >= 0; index -= 1) {
      if (availableTags[index] === tag) availableTags.splice(index, 1);
    }
  }

  return [...selectedSentences, ...selectedTags.map((tag) => `#${tag}`)]
    .join(" ")
    .trim();
}

export type FollowPair = { followerId: string; followingId: string };

export function buildFollowPairs(
  userIds: readonly string[],
  random: RandomSource,
  demoUserId?: string,
): FollowPair[] {
  const pairs: FollowPair[] = [];
  const incomingCounts = new Map(userIds.map((id) => [id, 0]));
  const maxNonDemoFollowers = Math.max(1, userIds.length - 2);

  for (const followerId of userIds) {
    const availableCount = Math.max(0, userIds.length - 1);
    if (availableCount < 1) continue;
    const minimum = Math.min(
      availableCount,
      followerId === demoUserId ? 12 : 3,
    );
    const targetCount = randomInteger(
      minimum,
      Math.min(15, availableCount),
      random,
    );
    const following = new Set<string>();

    if (demoUserId && followerId !== demoUserId) {
      following.add(demoUserId);
    }

    while (following.size < targetCount) {
      const candidates = userIds
        .filter(
          (id) =>
            id !== followerId &&
            !following.has(id) &&
            (id === demoUserId ||
              (incomingCounts.get(id) ?? 0) < maxNonDemoFollowers),
        )
        .sort(
          (first, second) =>
            (incomingCounts.get(second) ?? 0) -
            (incomingCounts.get(first) ?? 0),
        );
      if (candidates.length === 0) break;
      const followingId = skewedRandomPick(candidates, random, 1.6);
      following.add(followingId);
    }

    for (const followingId of following) {
      incomingCounts.set(
        followingId,
        (incomingCounts.get(followingId) ?? 0) + 1,
      );
      pairs.push({ followerId, followingId });
    }
  }
  return pairs;
}

export function selectUniqueLikers(
  userIds: readonly string[],
  postAuthorId: string,
  count: number,
  random: RandomSource,
): string[] {
  const candidates = [...new Set(userIds)].filter((id) => id !== postAuthorId);
  for (let index = candidates.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInteger(0, index, random);
    [candidates[index], candidates[swapIndex]] = [
      candidates[swapIndex]!,
      candidates[index]!,
    ];
  }
  return candidates.slice(0, Math.max(0, Math.min(count, candidates.length)));
}
