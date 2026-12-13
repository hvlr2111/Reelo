import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AuthCard } from "@/components/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/useAuth";
import { cn } from "@/lib/utils";
import { registerFormSchema } from "@/schemas/auth";
import type { RegisterFormValues } from "@/schemas/auth";

function passwordStrength(password: string): number {
  if (!password) {
    return 0;
  }

  return [
    password.length >= 8,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d/.test(password),
    /[^a-zA-Z0-9]/.test(password),
    password.length >= 12,
  ].filter(Boolean).length;
}

const strengthNames = [
  "Enter a password",
  "Weak",
  "Fair",
  "Good",
  "Strong",
  "Strong",
];
const strengthColors = [
  "bg-muted",
  "bg-destructive",
  "bg-orange-500",
  "bg-amber-500",
  "bg-emerald-500",
  "bg-primary",
];

export function RegisterPage() {
  const { register: createAccount } = useAuth();
  const navigate = useNavigate();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerFormSchema),
  });
  const password = useWatch({ control, name: "password", defaultValue: "" });
  const strength = passwordStrength(password);

  const onSubmit = async (values: RegisterFormValues) => {
    setSubmitError(null);

    try {
      await createAccount(values);
      toast.success("Welcome to Reelo.");
      navigate("/", { replace: true });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to create your account.";
      setSubmitError(message);
      toast.error(message);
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
            className="font-semibold text-primary hover:underline"
            to="/login"
          >
            Log in
          </Link>
        </>
      }
    >
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="space-y-2">
          <Label htmlFor="username">Username</Label>
          <Input
            {...register("username")}
            aria-describedby={
              errors.username ? "register-username-error" : undefined
            }
            aria-invalid={Boolean(errors.username)}
            autoComplete="username"
            id="username"
            maxLength={30}
            placeholder="reelo_creator"
          />
          {errors.username && (
            <p
              className="text-sm text-destructive"
              id="register-username-error"
            >
              {errors.username.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            {...register("email")}
            aria-describedby={errors.email ? "register-email-error" : undefined}
            aria-invalid={Boolean(errors.email)}
            autoComplete="email"
            id="email"
            placeholder="you@example.com"
            type="email"
          />
          {errors.email && (
            <p className="text-sm text-destructive" id="register-email-error">
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              {...register("password")}
              aria-describedby={
                errors.password
                  ? "register-password-hint register-password-error"
                  : "register-password-hint"
              }
              aria-invalid={Boolean(errors.password)}
              autoComplete="new-password"
              className="pr-12"
              id="password"
              maxLength={72}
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
          <div
            aria-label={`Password strength: ${strengthNames[strength]}`}
            aria-valuemax={5}
            aria-valuemin={0}
            aria-valuenow={strength}
            className="flex gap-1.5"
            role="meter"
          >
            {strengthColors.slice(1).map((_, index) => (
              <span
                aria-hidden="true"
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors",
                  strength > index ? strengthColors[strength] : "bg-muted",
                )}
                key={index}
              />
            ))}
          </div>
          <p
            className="text-xs text-muted-foreground"
            id="register-password-hint"
            role="status"
          >
            {password
              ? `Password strength: ${strengthNames[strength]}.`
              : "Use 8 or more characters with a mix of letters, numbers, and symbols."}
          </p>
          {errors.password && (
            <p
              className="text-sm text-destructive"
              id="register-password-error"
            >
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirm password</Label>
          <Input
            {...register("confirmPassword")}
            aria-describedby={
              errors.confirmPassword
                ? "register-confirm-password-error"
                : undefined
            }
            aria-invalid={Boolean(errors.confirmPassword)}
            autoComplete="new-password"
            id="confirmPassword"
            type={passwordVisible ? "text" : "password"}
          />
          {errors.confirmPassword && (
            <p
              className="text-sm text-destructive"
              id="register-confirm-password-error"
            >
              {errors.confirmPassword.message}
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
          {isSubmitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthCard>
  );
}
