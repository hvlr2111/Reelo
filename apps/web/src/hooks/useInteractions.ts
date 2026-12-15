import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { InfiniteData, QueryKey } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/context/useAuth";
import type { FeedItem } from "@/lib/feedApi";
import {
  addPostComment,
  deletePostComment,
  getPostComments,
  getPostLikes,
  setPostLiked,
} from "@/lib/interactionsApi";
import type { CommentsPage, PostComment } from "@/lib/interactionsApi";

export const postLikesQueryKey = (postId: string) =>
  ["post-likes", postId] as const;
export const postCommentsQueryKey = (postId: string) =>
  ["post-comments", postId] as const;

const postListPrefixes: QueryKey[] = [
  ["feed"],
  ["explore"],
  ["tag-posts"],
  ["user-posts"],
  ["post"],
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function updatePostCache(
  value: unknown,
  postId: string,
  update: (post: Record<string, unknown>) => Record<string, unknown>,
): unknown {
  if (!isRecord(value)) return value;
  if (value.id === postId) return update(value);
  if (!Array.isArray(value.pages)) return value;

  return {
    ...value,
    pages: value.pages.map((page: unknown) => {
      if (!isRecord(page) || !Array.isArray(page.items)) return page;
      return {
        ...page,
        items: page.items.map((item: unknown) =>
          isRecord(item) && item.id === postId ? update(item) : item,
        ),
      };
    }),
  };
}

function adjustCounts(
  queryClient: ReturnType<typeof useQueryClient>,
  postId: string,
  delta: number,
) {
  for (const prefix of postListPrefixes) {
    queryClient.setQueriesData<unknown>({ queryKey: prefix }, (data: unknown) =>
      updatePostCache(data, postId, (post) => ({
        ...post,
        commentsCount:
          typeof post.commentsCount === "number"
            ? Math.max(0, post.commentsCount + delta)
            : post.commentsCount,
      })),
    );
  }
}

export function useLikeToggle(post: {
  id: string;
  likedByMe: boolean;
  likesCount: number;
}) {
  const queryClient = useQueryClient();
  type Context = { snapshots: [QueryKey, unknown][]; nextLiked: boolean };

  return useMutation({
    mutationFn: (nextLiked: boolean) => setPostLiked(post.id, nextLiked),
    onMutate: async (nextLiked): Promise<Context> => {
      await Promise.all(
        postListPrefixes.map((queryKey) =>
          queryClient.cancelQueries({ queryKey }),
        ),
      );
      const snapshots: [QueryKey, unknown][] = postListPrefixes.flatMap(
        (queryKey) => queryClient.getQueriesData<unknown>({ queryKey }),
      );
      for (const [queryKey, data] of snapshots) {
        queryClient.setQueryData(
          queryKey,
          updatePostCache(data, post.id, (item) => ({
            ...item,
            likedByMe: nextLiked,
            likesCount:
              typeof item.likesCount === "number"
                ? Math.max(0, item.likesCount + (nextLiked ? 1 : -1))
                : item.likesCount,
          })),
        );
      }
      return { snapshots, nextLiked };
    },
    onError: (error, _nextLiked, context) => {
      context?.snapshots.forEach(([queryKey, data]) =>
        queryClient.setQueryData(queryKey, data),
      );
      toast.error(
        error instanceof Error ? error.message : "Unable to update like.",
      );
    },
    onSuccess: (result, _nextLiked, context) => {
      const snapshots = context?.snapshots ?? [];
      const keys = new Map(
        snapshots.map(([queryKey]) => [JSON.stringify(queryKey), queryKey]),
      );
      for (const queryKey of keys.values()) {
        queryClient.setQueryData(queryKey, (data: unknown) =>
          updatePostCache(data, post.id, (item) => ({
            ...item,
            likedByMe: result.liked,
            likesCount: result.likesCount,
          })),
        );
      }
    },
  });
}

export function usePostLikes(postId: string, enabled = true) {
  return useInfiniteQuery({
    queryKey: postLikesQueryKey(postId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => getPostLikes(postId, pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(postId) && enabled,
    staleTime: 30_000,
  });
}

export function useComments(postId: string) {
  return useInfiniteQuery({
    queryKey: postCommentsQueryKey(postId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => getPostComments(postId, pageParam),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    enabled: Boolean(postId),
    staleTime: 30_000,
  });
}

function replaceOptimisticComment(
  data: InfiniteData<CommentsPage> | undefined,
  optimisticId: string,
  comment: PostComment,
): InfiniteData<CommentsPage> | undefined {
  if (!data) return data;
  const pages = data.pages.map((page) => ({
    ...page,
    items: page.items.filter((item) => item.id !== optimisticId),
  }));
  const lastIndex = pages.length - 1;
  if (lastIndex >= 0) {
    pages[lastIndex] = {
      ...pages[lastIndex]!,
      items: [...pages[lastIndex]!.items, comment],
    };
  }
  return { ...data, pages };
}

export function useAddComment(postId: string) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  type Context = {
    snapshots: [QueryKey, unknown][];
    comments: InfiniteData<CommentsPage> | undefined;
    optimisticId: string;
  };

  return useMutation({
    mutationFn: (text: string) => addPostComment(postId, text),
    onMutate: async (text): Promise<Context> => {
      const commentKey = postCommentsQueryKey(postId);
      await Promise.all([
        queryClient.cancelQueries({ queryKey: commentKey }),
        ...postListPrefixes.map((queryKey) =>
          queryClient.cancelQueries({ queryKey }),
        ),
      ]);
      const snapshots: [QueryKey, unknown][] = postListPrefixes.flatMap(
        (queryKey) => queryClient.getQueriesData<unknown>({ queryKey }),
      );
      const comments =
        queryClient.getQueryData<InfiniteData<CommentsPage>>(commentKey);
      const optimisticId = `optimistic-${Date.now()}`;
      const optimistic: PostComment = {
        id: optimisticId,
        text,
        createdAt: new Date().toISOString(),
        author: {
          id: user?.id ?? "",
          username: user?.username ?? "you",
          avatarUrl: user?.avatarUrl ?? null,
        },
        isMine: true,
      };
      if (comments?.pages.length) {
        const pages = comments.pages.slice();
        const lastIndex = pages.length - 1;
        pages[lastIndex] = {
          ...pages[lastIndex]!,
          items: [...pages[lastIndex]!.items, optimistic],
        };
        queryClient.setQueryData(commentKey, { ...comments, pages });
      }
      adjustCounts(queryClient, postId, 1);
      return { snapshots, comments, optimisticId };
    },
    onError: (error, _text, context) => {
      context?.snapshots.forEach(([queryKey, data]) =>
        queryClient.setQueryData(queryKey, data),
      );
      queryClient.setQueryData(postCommentsQueryKey(postId), context?.comments);
      toast.error(
        error instanceof Error ? error.message : "Unable to post comment.",
      );
    },
    onSuccess: (comment, _text, context) => {
      const key = postCommentsQueryKey(postId);
      queryClient.setQueryData<InfiniteData<CommentsPage>>(key, (data) =>
        replaceOptimisticComment(data, context.optimisticId, comment),
      );
    },
  });
}

export function useDeleteComment(postId: string) {
  const queryClient = useQueryClient();
  type Context = {
    snapshots: [QueryKey, unknown][];
    comments: InfiniteData<CommentsPage> | undefined;
  };

  return useMutation({
    mutationFn: deletePostComment,
    onMutate: async (commentId): Promise<Context> => {
      const commentKey = postCommentsQueryKey(postId);
      await Promise.all([
        queryClient.cancelQueries({ queryKey: commentKey }),
        ...postListPrefixes.map((queryKey) =>
          queryClient.cancelQueries({ queryKey }),
        ),
      ]);
      const snapshots: [QueryKey, unknown][] = postListPrefixes.flatMap(
        (queryKey) => queryClient.getQueriesData<unknown>({ queryKey }),
      );
      const comments =
        queryClient.getQueryData<InfiniteData<CommentsPage>>(commentKey);
      if (comments) {
        queryClient.setQueryData(commentKey, {
          ...comments,
          pages: comments.pages.map((page) => ({
            ...page,
            items: page.items.filter((comment) => comment.id !== commentId),
          })),
        });
      }
      adjustCounts(queryClient, postId, -1);
      return { snapshots, comments };
    },
    onError: (error, _commentId, context) => {
      context?.snapshots.forEach(([queryKey, data]) =>
        queryClient.setQueryData(queryKey, data),
      );
      queryClient.setQueryData(postCommentsQueryKey(postId), context?.comments);
      toast.error(
        error instanceof Error ? error.message : "Unable to delete comment.",
      );
    },
  });
}

export type InteractablePost = Pick<
  FeedItem,
  "id" | "likedByMe" | "likesCount" | "commentsCount"
>;
