const required = (key: string, fallback?: string): string => {
  const value = process.env[key] ?? fallback;
  if (value === undefined || value === "") {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

const optional = (key: string): string | undefined => {
  const value = process.env[key];
  return value === "" ? undefined : value;
};

export const env = {
  get databaseUrl() {
    return required("DATABASE_URL");
  },
  get sessionSecret() {
    return required("SESSION_SECRET");
  },
  get appUrl() {
    return process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
  storage: {
    get driver() {
      return (process.env.STORAGE_DRIVER ?? "r2") as "r2" | "local";
    },
    get accountId() {
      return optional("R2_ACCOUNT_ID");
    },
    get accessKeyId() {
      return optional("R2_ACCESS_KEY_ID");
    },
    get secretAccessKey() {
      return optional("R2_SECRET_ACCESS_KEY");
    },
    get bucket() {
      return optional("R2_BUCKET_NAME");
    },
    get publicUrl() {
      return (process.env.R2_PUBLIC_URL ?? "").replace(/\/$/, "");
    },
    get endpoint() {
      return optional("R2_ENDPOINT");
    },
  },
} as const;

export const isStorageConfigured = (): boolean =>
  Boolean(
    env.storage.accountId &&
    env.storage.accessKeyId &&
    env.storage.secretAccessKey &&
    env.storage.bucket,
  );
