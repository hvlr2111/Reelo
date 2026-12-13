import assert from "node:assert/strict";
import { test } from "node:test";
import { loginSchema, registerSchema } from "./auth";

test("registration normalizes username and email", () => {
  const result = registerSchema.parse({
    username: " Reelo_User ",
    email: " HELLO@EXAMPLE.COM ",
    password: "Asecurepassword1",
  });

  assert.equal(result.username, "reelo_user");
  assert.equal(result.email, "hello@example.com");
});

test("registration rejects passwords over bcrypt's byte limit", () => {
  const result = registerSchema.safeParse({
    username: "reelo_user",
    email: "hello@example.com",
    password: "🔐".repeat(19),
  });

  assert.equal(result.success, false);
});

test("login rejects unexpected fields", () => {
  const result = loginSchema.safeParse({
    email: "hello@example.com",
    password: "Asecurepassword1",
    isAdmin: true,
  });

  assert.equal(result.success, false);
});
