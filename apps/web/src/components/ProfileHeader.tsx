import { EditProfileDialog } from "@/components/EditProfileDialog";
import { FollowButton } from "@/components/FollowButton";
import { GradientAvatar } from "@/components/GradientAvatar";
import {
  FollowersDialog,
  FollowingDialog,
} from "@/components/RelationshipDialog";
import { Card } from "@/components/ui/card";
import type { UserProfile } from "@/lib/usersApi";

interface ProfileHeaderProps {
  profile: UserProfile;
}

export function ProfileHeader({ profile }: ProfileHeaderProps) {
  return (
    <Card className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:gap-7 sm:p-7">
      <GradientAvatar
        className="self-center sm:self-auto"
        name={profile.username}
        size="lg"
        src={profile.avatarUrl}
      />
      <div className="min-w-0 flex-1 text-center sm:text-left">
        <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold tracking-tight">
              @{profile.username}
            </h1>
          </div>
          {profile.isSelf ? (
            <EditProfileDialog profile={profile} />
          ) : (
            <FollowButton
              user={{
                id: profile.id,
                username: profile.username,
                isFollowing: profile.isFollowing,
              }}
            />
          )}
        </div>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
          {profile.bio || "A little space for the moments that matter."}
        </p>
        <div className="mt-4 flex justify-center divide-x divide-border sm:justify-start">
          <div className="flex flex-col items-center px-3 first:pl-0">
            <span className="text-base font-bold tabular-nums">
              {profile.postsCount.toLocaleString()}
            </span>
            <span className="text-xs text-muted-foreground">Posts</span>
          </div>
          <FollowersDialog
            count={profile.followersCount}
            username={profile.username}
          />
          <FollowingDialog
            count={profile.followingCount}
            username={profile.username}
          />
        </div>
      </div>
    </Card>
  );
}
