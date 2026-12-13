import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AuthCard } from "@/components/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/useAuth";
import { getReturnPath } from "@/lib/navigation";
import { loginFormSchema } from "@/schemas/auth";
import type { LoginFormValues } from "@/schemas/auth";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [passwordVisible, setPasswordVisible] = useState(false);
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
      toast.success("Welcome back.");
      navigate(getReturnPath(location.state), { replace: true });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Unable to log in.";
      setSubmitError(message);
      toast.error(message);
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
            className="font-semibold text-primary hover:underline"
            to="/register"
          >
            Create one
          </Link>
        </>
      }
    >
      <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            {...register("email")}
            aria-describedby={errors.email ? "login-email-error" : undefined}
            aria-invalid={Boolean(errors.email)}
            autoComplete="email"
            id="email"
            placeholder="you@example.com"
            type="email"
          />
          {errors.email && (
            <p className="text-sm text-destructive" id="login-email-error">
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="password">Password</Label>
            <Link
              className="text-xs font-semibold text-primary hover:underline"
              onClick={(event) => {
                event.preventDefault();
                toast.info("Password recovery is coming soon.");
              }}
              to="/login#forgot-password"
            >
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Input
              {...register("password")}
              aria-describedby={
                errors.password ? "login-password-error" : undefined
              }
              aria-invalid={Boolean(errors.password)}
              autoComplete="current-password"
              className="pr-12"
              id="password"
              type={passwordVisible ? "text" : "password"}
            />
            <Button
              aria-label={passwordVisible ? "Hide password" : "Show password"}
              className="absolute right-1 top-1/2 size-9 -translate-y-1/2 text-muted-foreground"
              onClick={() => setPasswordVisible((visible) => !visible)}
              size="icon"
              type="button"
              variant="ghost"
            >
              {passwordVisible ? (
                <EyeOff aria-hidden="true" />
              ) : (
                <Eye aria-hidden="true" />
              )}
            </Button>
          </div>
          {errors.password && (
            <p className="text-sm text-destructive" id="login-password-error">
              {errors.password.message}
            </p>
          )}
        </div>

        {submitError && (
          <p
            className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive"
            role="alert"
          >
            {submitError}
          </p>
        )}

        <Button className="w-full" disabled={isSubmitting} type="submit">
          {isSubmitting && (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          )}
          {isSubmitting ? "Logging in…" : "Log in"}
        </Button>
      </form>
    </AuthCard>
  );
}
