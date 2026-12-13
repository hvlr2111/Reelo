import type { PropsWithChildren, ReactNode } from "react";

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
    <main className="flex min-h-screen items-center justify-center bg-gray-950 px-4 py-12 text-white">
      <section className="w-full max-w-md rounded-2xl border border-white/10 bg-gray-900 p-8 shadow-2xl shadow-fuchsia-950/20">
        <div className="mb-8 text-center">
          <p className="text-sm font-bold uppercase tracking-[0.3em] text-fuchsia-400">
            Reelo
          </p>
          <h1 className="mt-4 text-3xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-gray-400">{description}</p>
        </div>
        {children}
        <div className="mt-6 border-t border-white/10 pt-5 text-center text-sm text-gray-400">
          {footer}
        </div>
      </section>
    </main>
  );
}
