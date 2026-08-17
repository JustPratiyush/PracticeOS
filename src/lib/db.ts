import { PrismaClient } from "@prisma/client";
import { PrismaLibSQL } from "@prisma/adapter-libsql";
import { createClient } from "@libsql/client";
import { assertRequiredEnv, getRequiredEnv } from "@/lib/env";

function createPrismaClient(): PrismaClient {
  assertRequiredEnv();
  const databaseUrl = getRequiredEnv("DATABASE_URL");

  const log =
    process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"];

  if (databaseUrl.startsWith("libsql:")) {
    const libsql = createClient({
      url: databaseUrl,
      authToken: getRequiredEnv("DATABASE_AUTH_TOKEN"),
    });
    return new PrismaClient({
      adapter: new PrismaLibSQL(libsql),
      log,
    });
  }

  return new PrismaClient({ log });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
