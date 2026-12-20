export function assertTestDatabaseUrl(databaseUrl: string | undefined): void {
  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL is required for API tests. Copy .env.test.example to .env.test.",
    );
  }

  let databaseName: string;
  try {
    databaseName =
      decodeURIComponent(new URL(databaseUrl).pathname)
        .split("/")
        .filter(Boolean)[0] ?? "";
  } catch {
    throw new Error("DATABASE_URL is not a valid PostgreSQL connection URL.");
  }

  if (!databaseName.toLowerCase().includes("test")) {
    throw new Error(
      `Refusing to run API tests against database "${databaseName}". The database name must contain "test".`,
    );
  }
}
