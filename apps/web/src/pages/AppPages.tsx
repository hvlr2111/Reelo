import { Bell, House, Search, Settings } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

interface PageIntroProps {
  title: string;
  description: string;
}

function PageIntro({ title, description }: PageIntroProps) {
  return (
    <header className="mb-6">
      <h1 className="text-3xl">{title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
    </header>
  );
}

interface EmptyPageProps extends PageIntroProps {
  icon: LucideIcon;
  emptyTitle: string;
  emptyDescription: string;
  action?: ReactNode;
}

function EmptyPage({
  title,
  description,
  icon,
  emptyTitle,
  emptyDescription,
  action,
}: EmptyPageProps) {
  return (
    <>
      <PageIntro title={title} description={description} />
      <Card>
        <EmptyState
          action={action}
          description={emptyDescription}
          icon={icon}
          title={emptyTitle}
        />
      </Card>
    </>
  );
}

export function SearchPage() {
  return (
    <EmptyPage
      description="Find creators, places, and moments worth keeping."
      emptyDescription="Search is warming up. Soon you’ll be able to explore the Reelo community."
      emptyTitle="Discover something new"
      icon={Search}
      title="Search"
    />
  );
}

export function NotificationsPage() {
  return (
    <EmptyPage
      description="A quiet place for likes, comments, and new followers."
      emptyDescription="When someone interacts with your posts, you’ll see it here."
      emptyTitle="You’re all caught up"
      icon={Bell}
      title="Notifications"
    />
  );
}

export function SettingsPage() {
  return (
    <EmptyPage
      description="Make Reelo feel like your own."
      emptyDescription="Profile and notification preferences will live here."
      emptyTitle="Settings are coming soon"
      icon={Settings}
      title="Settings"
    />
  );
}

export function NotFoundPage() {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-5 py-12 text-foreground">
      <Card className="w-full max-w-md text-center">
        <EmptyState
          description="We couldn’t find the page you were looking for. It may have moved or no longer exists."
          icon={Search}
          title="This moment is missing"
        />
        <div className="px-6 pb-6">
          <Button asChild>
            <Link to="/">
              <House aria-hidden="true" />
              Back to home
            </Link>
          </Button>
        </div>
      </Card>
    </main>
  );
}
