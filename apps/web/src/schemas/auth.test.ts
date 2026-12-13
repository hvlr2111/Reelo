import assert from "node:assert/strict";
import { test } from "node:test";
import { loginFormSchema, registerFormSchema } from "./auth";

test("registration accepts valid user details", () => {
  const result = registerFormSchema.safeParse({
    username: "reelo_creator",
    email: "hello@example.com",
    password: "Asecurepassword1",
    confirmPassword: "Asecurepassword1",
  });

  assert.equal(result.success, true);
});

test("registration rejects invalid usernames and oversized UTF-8 passwords", () => {
  const invalidUsername = registerFormSchema.safeParse({
    username: "reelo creator",
    email: "hello@example.com",
    password: "Asecurepassword1",
    confirmPassword: "Asecurepassword1",
  });
  const oversizedPassword = loginFormSchema.safeParse({
    email: "hello@example.com",
    password: "🔐".repeat(19),
  });

  assert.equal(invalidUsername.success, false);
  assert.equal(oversizedPassword.success, false);
});

test("registration requires a matching confirmation password", () => {
  const result = registerFormSchema.safeParse({
    username: "reelo_creator",
    email: "hello@example.com",
    password: "Asecurepassword1",
    confirmPassword: "Anothersecurepassword1",
  });

  assert.equal(result.success, false);
});
