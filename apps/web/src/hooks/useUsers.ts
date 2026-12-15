import {
  infiniteQueryOptions,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { InfiniteData } from "@tanstack/react-query";
import type { QueryKey } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/context/useAuth";
import {
  getFollowers,
  getFollowing,
  getProfile,
  getPost,
  getSuggestions,
  getUserPosts,
  setFollow,
  updateAvatar,
  updateProfile,
  deletePost,
} from "@/lib/usersApi";
import type {
  UpdatedUser,
  AvatarUpdateInput,
  UserListItem,
  UserListPage,
  UserProfile,
} from "@/lib/usersApi";
import type { FeedItem } from "@/lib/feedApi";

export const profileQueryKey = (username: string) =>
  ["profile", username] as const;
export const userPostsQueryKey = (username: string) =>
  ["user-posts", username] as const;
export const followersQueryKey = (username: string) =>
  ["followers", username] as const;
export const followingQueryKey = (username: string) =>
  ["following", username] as const;
export const suggestionsQueryKey = ["suggestions"] as const;
export const postQueryKey = (id: string) => ["post", id] as const;

export function useProfile(username: string) {
  return useQuery({
    queryKey: profileQueryKey(username),
    queryFn: () => getProfile(username),
    enabled: Boolean(username),
  });
}

export function useUserPosts(username: string) {
  return useInfiniteQuery({
    queryKey: userPostsQueryKey(username),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => getUserPosts(username, pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(username),
  });
}

function relationshipQueryOptions(
  username: string,
  kind: "followers" | "following",
  enabled: boolean,
) {
  return infiniteQueryOptions({
    queryKey:
      kind === "followers"
        ? followersQueryKey(username)
        : followingQueryKey(username),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      kind === "followers"
        ? getFollowers(username, pageParam)
        : getFollowing(username, pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(username) && enabled,
  });
}

export function useFollowers(username: string, enabled = true) {
  return useInfiniteQuery(
    relationshipQueryOptions(username, "followers", enabled),
  );
}

export function useFollowing(username: string, enabled = true) {
  return useInfiniteQuery(
    relationshipQueryOptions(username, "following", enabled),
  );
}

export function useSuggestions() {
  return useQuery({
    queryKey: suggestionsQueryKey,
    queryFn: getSuggestions,
  });
}

export function usePost(id: string) {
  return useQuery({
    queryKey: postQueryKey(id),
    queryFn: () => getPost(id),
    enabled: Boolean(id),
  });
}

export function useDeletePost() {
  const queryClient = useQueryClient();
  type CachedPage = { items: Array<Pick<FeedItem, "id">> };
  type CachedPages = InfiniteData<CachedPage>;
  type PostCacheSnapshot = [QueryKey, CachedPages | undefined][];

  return useMutation<void, Error, string, { snapshots: PostCacheSnapshot }>({
    mutationFn: deletePost,
    onMutate: async (postId) => {
      const prefixes: QueryKey[] = [
        ["feed"],
        ["explore"],
        ["tag-posts"],
        ["user-posts"],
      ];
      await Promise.all(
        prefixes.map((queryKey) => queryClient.cancelQueries({ queryKey })),
      );
      const snapshots: PostCacheSnapshot = prefixes.flatMap((queryKey) =>
        queryClient.getQueriesData<CachedPages>({ queryKey }),
      );

      for (const [queryKey, data] of snapshots) {
        if (!data) continue;
        queryClient.setQueryData<CachedPages>(queryKey, {
          ...data,
          pages: data.pages.map((page) => ({
            ...page,
            items: page.items.filter((item) => item.id !== postId),
          })),
        });
      }
      return { snapshots };
    },
    onError: (_error, _postId, context) => {
      context?.snapshots.forEach(([queryKey, data]) =>
        queryClient.setQueryData(queryKey, data),
      );
    },
    onSuccess: (_result, postId) => {
      queryClient.removeQueries({ queryKey: postQueryKey(postId) });
      void queryClient.invalidateQueries({ queryKey: ["user-posts"] });
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
      void queryClient.invalidateQueries({ queryKey: ["feed"] });
      void queryClient.invalidateQueries({ queryKey: ["explore"] });
      void queryClient.invalidateQueries({ queryKey: ["tag-posts"] });
    },
  });
}

interface FollowTarget {
  id: string;
  isFollowing: boolean;
}

interface FollowContext {
  profiles: [readonly unknown[], UserProfile | undefined][];
  followers: [readonly unknown[], InfiniteData<UserListPage> | undefined][];
  following: [readonly unknown[], InfiniteData<UserListPage> | undefined][];
  suggestions: { items: UserListItem[] } | undefined;
}

function updateInfiniteUsers(
  data: InfiniteData<UserListPage> | undefined,
  userId: string,
  isFollowing: boolean,
): InfiniteData<UserListPage> | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.map((item) =>
        item.id === userId ? { ...item, isFollowing } : item,
      ),
    })),
  };
}

export function useFollowToggle() {
  const queryClient = useQueryClient();
  const { user: currentUser } = useAuth();

  return useMutation<
    Awaited<ReturnType<typeof setFollow>>,
    Error,
    FollowTarget,
    FollowContext
  >({
    mutationFn: ({ id, isFollowing }) => setFollow(id, !isFollowing),
    onMutate: async (target) => {
      const nextFollowing = !target.isFollowing;
      await Promise.all([
        queryClient.cancelQueries({ queryKey: ["profile"] }),
        queryClient.cancelQueries({ queryKey: ["followers"] }),
        queryClient.cancelQueries({ queryKey: ["following"] }),
        queryClient.cancelQueries({ queryKey: suggestionsQueryKey }),
      ]);

      const context: FollowContext = {
        profiles: queryClient.getQueriesData<UserProfile>({
          queryKey: ["profile"],
        }),
        followers: queryClient.getQueriesData<InfiniteData<UserListPage>>({
          queryKey: ["followers"],
        }),
        following: queryClient.getQueriesData<InfiniteData<UserListPage>>({
          queryKey: ["following"],
        }),
        suggestions: queryClient.getQueryData<{ items: UserListItem[] }>(
          suggestionsQueryKey,
        ),
      };

      queryClient.setQueriesData<UserProfile>(
        { queryKey: ["profile"] },
        (profile) => {
          if (!profile) return profile;
          if (profile.id === target.id) {
            return {
              ...profile,
              isFollowing: nextFollowing,
              followersCount: Math.max(
                0,
                profile.followersCount + (nextFollowing ? 1 : -1),
              ),
            };
          }
          if (profile.id === currentUser?.id) {
            return {
              ...profile,
              followingCount: Math.max(
                0,
                profile.followingCount + (nextFollowing ? 1 : -1),
              ),
            };
          }
          return profile;
        },
      );
      queryClient.setQueriesData<InfiniteData<UserListPage>>(
        { queryKey: ["followers"] },
        (data) => updateInfiniteUsers(data, target.id, nextFollowing),
      );
      queryClient.setQueriesData<InfiniteData<UserListPage>>(
        { queryKey: ["following"] },
        (data) => updateInfiniteUsers(data, target.id, nextFollowing),
      );
      queryClient.setQueryData<{ items: UserListItem[] }>(
        suggestionsQueryKey,
        (suggestions) => {
          if (!suggestions) return suggestions;
          return {
            ...suggestions,
            items: suggestions.items.map((item) =>
              item.id === target.id
                ? { ...item, isFollowing: nextFollowing }
                : item,
            ),
          };
        },
      );

      return context;
    },
    onError: (error, _target, context) => {
      context?.profiles.forEach(([queryKey, data]) =>
        queryClient.setQueryData(queryKey, data),
      );
      context?.followers.forEach(([queryKey, data]) =>
        queryClient.setQueryData(queryKey, data),
      );
      context?.following.forEach(([queryKey, data]) =>
        queryClient.setQueryData(queryKey, data),
      );
      queryClient.setQueryData(suggestionsQueryKey, context?.suggestions);
      toast.error(error.message || "Unable to update follow status.");
    },
    onSuccess: (result, target) => {
      queryClient.setQueriesData<UserProfile>(
        { queryKey: ["profile"] },
        (profile) => {
          if (!profile) return profile;
          if (profile.id === target.id) {
            return {
              ...profile,
              isFollowing: result.isFollowing,
              followersCount: result.followersCount,
            };
          }
          if (profile.id === currentUser?.id) {
            return {
              ...profile,
              followingCount: Math.max(
                0,
                profile.followingCount + (result.isFollowing ? 1 : -1),
              ),
            };
          }
          return profile;
        },
      );
      queryClient.setQueriesData<InfiniteData<UserListPage>>(
        { queryKey: ["followers"] },
        (data) => updateInfiniteUsers(data, target.id, result.isFollowing),
      );
      queryClient.setQueriesData<InfiniteData<UserListPage>>(
        { queryKey: ["following"] },
        (data) => updateInfiniteUsers(data, target.id, result.isFollowing),
      );
      queryClient.setQueryData<{ items: UserListItem[] }>(
        suggestionsQueryKey,
        (suggestions) =>
          suggestions
            ? {
                ...suggestions,
                items: suggestions.items.map((item) =>
                  item.id === target.id
                    ? { ...item, isFollowing: result.isFollowing }
                    : item,
                ),
              }
            : suggestions,
      );
      void queryClient.invalidateQueries({ queryKey: suggestionsQueryKey });
      void queryClient.invalidateQueries({ queryKey: ["followers"] });
      void queryClient.invalidateQueries({ queryKey: ["following"] });
    },
  });
}

interface UpdateProfileInput {
  currentUsername: string;
  username: string;
  bio: string;
}

interface UpdateProfileContext {
  previous: UserProfile | undefined;
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation<
    UpdatedUser,
    Error,
    UpdateProfileInput,
    UpdateProfileContext
  >({
    mutationFn: ({ username, bio }) => updateProfile({ username, bio }),
    onMutate: async ({ currentUsername, username, bio }) => {
      const key = profileQueryKey(currentUsername);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<UserProfile>(key);

      if (previous) {
        queryClient.setQueryData<UserProfile>(key, {
          ...previous,
          username: username.trim().toLowerCase(),
          bio: bio.trim() || null,
        });
      }

      return { previous };
    },
    onError: (error, variables, context) => {
      queryClient.setQueryData(
        profileQueryKey(variables.currentUsername),
        context?.previous,
      );
      toast.error(error.message || "Unable to update your profile.");
    },
    onSuccess: (user, variables) => {
      const previous = queryClient.getQueryData<UserProfile>(
        profileQueryKey(variables.currentUsername),
      );
      const updated: UserProfile = {
        id: user.id,
        username: user.username,
        bio: user.bio,
        avatarUrl: user.avatarUrl,
        createdAt: user.createdAt,
        postsCount: previous?.postsCount ?? 0,
        followersCount: previous?.followersCount ?? 0,
        followingCount: previous?.followingCount ?? 0,
        isFollowing: previous?.isFollowing ?? false,
        isSelf: true,
      };
      queryClient.setQueryData(
        profileQueryKey(variables.currentUsername),
        updated,
      );
      queryClient.setQueryData(profileQueryKey(user.username), updated);
    },
  });
}

export function useUpdateAvatar() {
  const queryClient = useQueryClient();
  const { updateUser } = useAuth();

  return useMutation({
    mutationFn: (input: AvatarUpdateInput) => updateAvatar(input),
    onSuccess: (user) => {
      updateUser({ avatarUrl: user.avatarUrl });
      queryClient.setQueriesData<UserProfile>(
        { queryKey: ["profile"] },
        (profile) =>
          profile?.id === user.id
            ? { ...profile, avatarUrl: user.avatarUrl }
            : profile,
      );
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}
