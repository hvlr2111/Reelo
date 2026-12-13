import { Link } from "react-router-dom";
import { UserRoundPlus } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { FollowButton } from "@/components/FollowButton";
import { GradientAvatar } from "@/components/GradientAvatar";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useSuggestions } from "@/hooks/useUsers";

export function SuggestedUsers() {
  const query = useSuggestions();

  return (
    <Card className="mt-6 p-5">
      <h2 className="text-lg font-bold tracking-tight">Suggested for you</h2>
      {query.isPending && (
        <div aria-busy="true" className="mt-3 space-y-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div className="flex items-center gap-3" key={index}>
              <Skeleton className="size-10 rounded-full" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-8 w-16 rounded-full" />
            </div>
          ))}
        </div>
      )}
      {query.isError && (
        <p className="mt-3 text-sm text-muted-foreground">
          Suggestions aren’t available right now.
        </p>
      )}
      {query.data?.items.length === 0 && (
        <EmptyState
          description="You’re all caught up with the creators you follow."
          icon={UserRoundPlus}
          title="No suggestions right now"
        />
      )}
      {query.data && query.data.items.length > 0 && (
        <ul className="mt-3 space-y-1">
          {query.data.items.map((user) => (
            <li
              className="flex items-center gap-3 rounded-xl py-2"
              key={user.id}
            >
              <Link
                aria-label={`View @${user.username}'s profile`}
                className="rounded-full"
                to={`/u/${encodeURIComponent(user.username)}`}
              >
                <GradientAvatar
                  name={user.username}
                  size="sm"
                  src={user.avatarUrl}
                />
              </Link>
              <Link
                className="min-w-0 flex-1 truncate text-sm font-semibold hover:underline"
                to={`/u/${encodeURIComponent(user.username)}`}
              >
                @{user.username}
              </Link>
              <FollowButton size="sm" user={user} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
