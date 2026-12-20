import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { Camera, House } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { PostsGrid } from "@/components/PostsGrid";
import { ProfileHeader } from "@/components/ProfileHeader";
import { ProfileHeaderSkeleton } from "@/components/ProfileHeaderSkeleton";
import { Button } from "@/components/ui/button";
import { useProfile } from "@/hooks/useUsers";
import { UsersApiError } from "@/lib/usersApi";
import { Link } from "react-router-dom";

function ProfileLoading() {
  return (
    <div className="space-y-5">
      <ProfileHeaderSkeleton />
      <div
        aria-label="Loading posts"
        aria-busy="true"
        className="grid grid-cols-3 gap-1.5 sm:gap-3"
        role="status"
      >
        {Array.from({ length: 9 }, (_, index) => (
          <div
            className="shimmer aspect-square rounded-lg sm:rounded-xl"
            key={index}
          />
        ))}
      </div>
    </div>
  );
}

export function ProfilePage() {
  const { username = "" } = useParams();
  const query = useProfile(username);
  const profile = query.data;
  const profileUsername = profile?.username;

  useEffect(() => {
    if (!profileUsername) return;
    document.title = `@${profileUsername} | Reelo`;
    return () => {
      document.title = "Reelo";
    };
  }, [profileUsername]);

  if (query.isPending) return <ProfileLoading />;

  if (query.isError && query.error instanceof UsersApiError) {
    if (query.error.status === 404) {
      return (
        <div className="surface-card">
          <EmptyState
            description="This creator may have changed their username or left Reelo."
            icon={Camera}
            title="Profile not found"
          />
          <div className="px-6 pb-6 text-center">
            <Button asChild>
              <Link to="/">
                <House aria-hidden="true" />
                Back to home
              </Link>
            </Button>
          </div>
        </div>
      );
    }
  }

  if (query.isError || !profile) {
    return (
      <div className="surface-card">
        <EmptyState
          description="We couldn’t load this profile. Please try again."
          icon={Camera}
          title="Something went wrong"
        />
        <div className="px-6 pb-6 text-center">
          <Button onClick={() => void query.refetch()} variant="outline">
            Try again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <ProfileHeader profile={profile} />
      <PostsGrid profile={profile} />
    </div>
  );
}
