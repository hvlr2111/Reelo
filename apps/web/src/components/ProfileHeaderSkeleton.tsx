import { Skeleton } from "@/components/ui/skeleton";

export function ProfileHeaderSkeleton() {
  return (
    <section
      aria-busy="true"
      aria-label="Loading profile"
      className="surface-card flex flex-col gap-5 p-6 sm:flex-row sm:items-center"
    >
      <Skeleton className="size-20 rounded-full" />
      <div className="flex-1 space-y-3">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-3 w-56 max-w-full" />
        <div className="flex gap-4">
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-16" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
    </section>
  );
}
