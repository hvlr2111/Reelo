import type { PrismaClient } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { assertTestDatabaseUrl } from "./databaseSafety";

export async function resetTestDatabase(
  client: PrismaClient = prisma,
): Promise<void> {
  assertTestDatabaseUrl(process.env.DATABASE_URL);
  assertTestDatabaseUrl(process.env.DATABASE_URL_UNPOOLED);
  const tables = await client.$queryRaw<Array<{ tablename: string }>>`
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = current_schema()
      AND tablename <> '_prisma_migrations'
  `;
  if (tables.length === 0) return;

  const quotedTables = tables
    .map(({ tablename }) => `"${tablename.replace(/"/g, '""')}"`)
    .join(", ");
  await client.$executeRawUnsafe(
    `TRUNCATE TABLE ${quotedTables} RESTART IDENTITY CASCADE`,
  );
}

export async function disconnectTestDatabase(): Promise<void> {
  await prisma.$disconnect();
}
