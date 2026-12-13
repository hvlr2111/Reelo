import { Component } from "react";
import type { ErrorInfo, PropsWithChildren } from "react";
import { CircleAlert, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/Logo";

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  PropsWithChildren,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Reelo encountered a rendering error.", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-svh items-center justify-center bg-background px-5 py-12 text-foreground">
          <section
            aria-labelledby="app-error-title"
            className="surface-card w-full max-w-md p-8 text-center"
            role="alert"
          >
            <Logo className="text-2xl" />
            <span className="mx-auto mt-8 flex size-14 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <CircleAlert aria-hidden="true" className="size-6" />
            </span>
            <h1 className="mt-5 text-2xl" id="app-error-title">
              That didn’t go as planned.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              Reelo hit an unexpected error. Reload the page to try again.
            </p>
            <Button className="mt-6" onClick={() => window.location.reload()}>
              <RotateCw aria-hidden="true" />
              Reload
            </Button>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
