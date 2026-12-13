import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/useAuth";
import { useFollowToggle } from "@/hooks/useUsers";
import type { UserListItem } from "@/lib/usersApi";

interface FollowButtonProps {
  user: Pick<UserListItem, "id" | "username" | "isFollowing">;
  size?: "sm" | "default";
}

export function FollowButton({ user, size = "default" }: FollowButtonProps) {
  const { user: currentUser } = useAuth();
  const mutation = useFollowToggle();

  if (currentUser?.id === user.id) return null;

  return (
    <Button
      aria-label={`${user.isFollowing ? "Unfollow" : "Follow"} @${user.username}`}
      disabled={mutation.isPending}
      onClick={() => mutation.mutate(user)}
      size={size}
      variant={user.isFollowing ? "outline" : "default"}
    >
      {user.isFollowing ? "Following" : "Follow"}
    </Button>
  );
}
