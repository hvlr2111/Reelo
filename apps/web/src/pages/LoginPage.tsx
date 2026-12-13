import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { AuthCard } from "../components/AuthCard";
import { useAuth } from "../context/useAuth";
import { getReturnPath } from "../lib/navigation";
import { loginFormSchema } from "../schemas/auth";
import type { LoginFormValues } from "../schemas/auth";

const inputClassName =
  "mt-2 w-full rounded-lg border border-gray-700 bg-gray-950 px-4 py-3 text-white outline-none transition placeholder:text-gray-600 focus:border-fuchsia-400 focus:ring-2 focus:ring-fuchsia-400/20";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitError(null);

    try {
      await login(values);
      navigate(getReturnPath(location.state), { replace: true });
    } catch (error) {
      setSubmitError(
        error instanceof Error ? error.message : "Unable to log in.",
      );
    }
  };

  return (
    <AuthCard
      title="Welcome back"
      description="Log in to continue to your Reelo account."
      footer={
        <>
          Don’t have an account?{" "}
          <Link
            className="font-semibold text-fuchsia-400 hover:text-fuchsia-300"
            to="/register"
          >
            Create one
          </Link>
        </>
      }
    >
      <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div>
          <label className="text-sm font-medium text-gray-200" htmlFor="email">
            Email
          </label>
          <input
            {...register("email")}
            autoComplete="email"
            className={inputClassName}
            id="email"
            placeholder="you@example.com"
            type="email"
          />
          {errors.email && (
            <p className="mt-1 text-sm text-rose-400">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label
            className="text-sm font-medium text-gray-200"
            htmlFor="password"
          >
            Password
          </label>
          <input
            {...register("password")}
            autoComplete="current-password"
            className={inputClassName}
            id="password"
            type="password"
          />
          {errors.password && (
            <p className="mt-1 text-sm text-rose-400">
              {errors.password.message}
            </p>
          )}
        </div>

        {submitError && (
          <p
            className="rounded-lg bg-rose-500/10 p-3 text-sm text-rose-300"
            role="alert"
          >
            {submitError}
          </p>
        )}

        <button
          className="w-full rounded-lg bg-fuchsia-500 px-4 py-3 font-semibold text-white transition hover:bg-fuchsia-400 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isSubmitting}
          type="submit"
        >
          {isSubmitting ? "Logging in…" : "Log in"}
        </button>
      </form>
    </AuthCard>
  );
}
