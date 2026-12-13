import type { PropsWithChildren, ReactNode } from "react";
import { Camera, Clapperboard, Image, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";

interface AuthCardProps extends PropsWithChildren {
  title: string;
  description: string;
  footer: ReactNode;
}

export function AuthCard({
  title,
  description,
  children,
  footer,
}: AuthCardProps) {
  return (
    <main className="auth-page relative isolate grid min-h-screen min-h-[100svh] bg-background text-foreground transition-colors duration-200 lg:grid-cols-[minmax(0,1.05fr)_minmax(28rem,.95fr)]">
      <aside className="auth-story relative hidden min-h-[100svh] flex-col justify-between overflow-hidden px-10 py-12 lg:flex xl:px-16">
        <div aria-hidden="true" className="auth-orb auth-orb-violet" />
        <div aria-hidden="true" className="auth-orb auth-orb-pink" />
        <div className="relative z-10">
          <Logo className="text-3xl" />
          <div className="mt-24 max-w-xl xl:mt-32">
            <p className="mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.18em] text-primary">
              <Sparkles aria-hidden="true" className="size-4" />A little more
              color in your day
            </p>
            <h2 className="max-w-lg text-5xl leading-[1.08] xl:text-6xl">
              Share your moments.
            </h2>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">
              Keep the little things close. Find inspiration in the moments
              everyone else is sharing.
            </p>
          </div>
        </div>

        <div aria-hidden="true" className="auth-collage relative z-10">
          <div className="auth-tile auth-tile-one">
            <span className="auth-tile-art auth-tile-art-violet">
              <Camera className="size-8" />
            </span>
          </div>
          <div className="auth-tile auth-tile-two">
            <span className="auth-tile-art auth-tile-art-pink">
              <Image className="size-9" />
            </span>
          </div>
          <div className="auth-tile auth-tile-three">
            <span className="auth-tile-art auth-tile-art-muted">
              <Clapperboard className="size-8" />
            </span>
          </div>
        </div>
      </aside>

      <section className="auth-form-panel auth-wash relative flex min-h-[100svh] items-center justify-center px-4 py-10 sm:px-8 lg:px-10">
        <div className="absolute right-4 top-4 z-20 sm:right-6 sm:top-6 lg:right-8">
          <ThemeToggle />
        </div>
        <div
          aria-hidden="true"
          className="auth-mobile-orbs pointer-events-none lg:hidden"
        >
          <span className="auth-orb auth-orb-violet" />
          <span className="auth-orb auth-orb-pink" />
        </div>
        <div className="relative z-10 w-full max-w-md">
          <Logo className="mx-auto mb-6 block text-xl lg:hidden" />
          <Card aria-labelledby="auth-title" className="w-full p-6 sm:p-9">
            <div className="mb-8 text-center">
              <h1 className="text-3xl" id="auth-title">
                {title}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {description}
              </p>
            </div>
            {children}
            <div className="mt-6 border-t border-border pt-5 text-center text-sm text-muted-foreground">
              {footer}
            </div>
          </Card>
        </div>
      </section>
    </main>
  );
}
