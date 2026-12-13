import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { AuthCard } from "../components/AuthCard";
import { useAuth } from "../context/useAuth";
import { registerFormSchema } from "../schemas/auth";
import type { RegisterFormValues } from "../schemas/auth";

const inputClassName =
  "mt-2 w-full rounded-lg border border-gray-700 bg-gray-950 px-4 py-3 text-white outline-none transition placeholder:text-gray-600 focus:border-fuchsia-400 focus:ring-2 focus:ring-fuchsia-400/20";

export function RegisterPage() {
  const { register: createAccount } = useAuth();
  const navigate = useNavigate();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setSubmitError(null);

    try {
      await createAccount(values);
      navigate("/", { replace: true });
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Unable to create your account.",
      );
    }
  };

  return (
    <AuthCard
      title="Create your account"
      description="Join Reelo and share what inspires you."
      footer={
        <>
          Already have an account?{" "}
          <Link
            className="font-semibold text-fuchsia-400 hover:text-fuchsia-300"
            to="/login"
          >
            Log in
          </Link>
        </>
      }
    >
      <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div>
          <label
            className="text-sm font-medium text-gray-200"
            htmlFor="username"
          >
            Username
          </label>
          <input
            {...register("username")}
            autoComplete="username"
            className={inputClassName}
            id="username"
            maxLength={30}
            placeholder="reelo_creator"
          />
          {errors.username && (
            <p className="mt-1 text-sm text-rose-400">
              {errors.username.message}
            </p>
          )}
        </div>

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
            autoComplete="new-password"
            className={inputClassName}
            id="password"
            maxLength={72}
            type="password"
          />
          <p className="mt-1 text-xs text-gray-500">
            Use at least 8 characters.
          </p>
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
          {isSubmitting ? "Creating account…" : "Create account"}
        </button>
      </form>
    </AuthCard>
  );
}
