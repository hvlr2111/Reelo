import { z } from "zod";
import type { LoginFormValues, RegisterFormValues } from "../schemas/auth";

const authUserSchema = z.object({
  id: z.string(),
  username: z.string(),
  email: z.string().email(),
  avatarUrl: z.string().nullable(),
  bio: z.string().nullable(),
  createdAt: z.string().datetime(),
});

const authResponseSchema = z.object({
  user: authUserSchema,
});

const errorResponseSchema = z.object({
  error: z.string(),
});

export type AuthUser = z.infer<typeof authUserSchema>;

const authUrl = `${import.meta.env.VITE_API_URL ?? "http://localhost:3000"}/auth`;

async function getErrorMessage(response: Response): Promise<string> {
  const body: unknown = await response.json();
  const parsed = errorResponseSchema.safeParse(body);

  return parsed.success
    ? parsed.data.error
    : "The request could not be completed.";
}

async function readUserResponse(response: Response): Promise<AuthUser> {
  const body: unknown = await response.json();

  if (!response.ok) {
    throw new Error(await getErrorMessageFromBody(body));
  }

  const parsed = authResponseSchema.safeParse(body);

  if (!parsed.success) {
    throw new Error("The server returned an invalid authentication response.");
  }

  return parsed.data.user;
}

function getErrorMessageFromBody(body: unknown): string {
  const parsed = errorResponseSchema.safeParse(body);
  return parsed.success
    ? parsed.data.error
    : "The request could not be completed.";
}

async function postAuthRequest(
  path: string,
  values?:
    | LoginFormValues
    | Pick<RegisterFormValues, "username" | "email" | "password">,
): Promise<Response> {
  return fetch(`${authUrl}/${path}`, {
    method: "POST",
    credentials: "include",
    headers: values ? { "Content-Type": "application/json" } : undefined,
    body: values ? JSON.stringify(values) : undefined,
  });
}

export async function registerUser(
  values: RegisterFormValues,
): Promise<AuthUser> {
  const { username, email, password } = values;
  return readUserResponse(
    await postAuthRequest("register", { username, email, password }),
  );
}

export async function loginUser(values: LoginFormValues): Promise<AuthUser> {
  return readUserResponse(await postAuthRequest("login", values));
}

export async function logoutUser(): Promise<void> {
  const response = await postAuthRequest("logout");

  if (!response.ok) {
    throw new Error(await getErrorMessage(response));
  }
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const response = await fetch(`${authUrl}/me`, {
    credentials: "include",
  });

  if (response.status === 401) {
    return null;
  }

  return readUserResponse(response);
}
