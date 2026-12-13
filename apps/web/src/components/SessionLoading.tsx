import { Logo } from "@/components/Logo";

export function SessionLoading() {
  return (
    <main
      aria-busy="true"
      aria-live="polite"
      className="flex min-h-svh items-center justify-center bg-background text-foreground"
    >
      <div className="flex flex-col items-center gap-4">
        <Logo className="animate-pulse text-3xl motion-reduce:animate-none" />
        <p className="text-sm text-muted-foreground">
          Loading your Reelo session…
        </p>
      </div>
    </main>
  );
}
