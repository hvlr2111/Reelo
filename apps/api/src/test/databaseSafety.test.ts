import { describe, expect, it } from "vitest";
import { assertTestDatabaseUrl } from "./databaseSafety";

describe("test database safety", () => {
  it("accepts a database name containing test", () => {
    expect(() =>
      assertTestDatabaseUrl(
        "postgresql://user:pass@localhost:5432/reelo_test?schema=public",
      ),
    ).not.toThrow();
  });

  it("refuses database names that do not identify a test database", () => {
    expect(() =>
      assertTestDatabaseUrl(
        "postgresql://user:pass@localhost:5432/reelo?schema=public",
      ),
    ).toThrow(/database name must contain "test"/i);
  });

  it("requires an explicit database URL", () => {
    expect(() => assertTestDatabaseUrl(undefined)).toThrow(
      /DATABASE_URL is required/,
    );
  });
});
