type RequiredEnv = "DATABASE_URL" | "SESSION_SECRET" | "DATABASE_AUTH_TOKEN";

const REQUIRED: RequiredEnv[] = ["DATABASE_URL", "SESSION_SECRET"];

export function getRequiredEnv(name: RequiredEnv): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `${name} is not set. Copy .env.example to .env for local dev, or add ${name} in your host's environment settings (e.g. Vercel → Settings → Environment Variables).`,
    );
  }
  return value;
}

export function assertRequiredEnv(): void {
  for (const name of REQUIRED) {
    getRequiredEnv(name);
  }

  const databaseUrl = getRequiredEnv("DATABASE_URL");
  if (databaseUrl.startsWith("libsql:")) {
    getRequiredEnv("DATABASE_AUTH_TOKEN");
  }
}
