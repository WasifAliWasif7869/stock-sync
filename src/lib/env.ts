const required = (key: string, fallback?: string): string => {
  const value = process.env[key] ?? fallback;
  if (value === undefined || value === "") {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
};

const DEFAULT_APP_URL = "http://localhost:3000";

let warnedAboutAppUrl = false;

/**
 * Hosting platforms frequently supply a variable as an empty string rather than
 * leaving it unset, and `??` does not treat "" as missing. Everything here goes
 * through this helper so a blank value behaves the same as an absent one.
 */
const optional = (...keys: string[]): string | undefined => {
  for (const key of keys) {
    const value = process.env[key]?.trim();
    if (value) return value;
  }
  return undefined;
};

/**
 * `<account>.r2.cloudflarestorage.com` is the authenticated S3 API, not a public
 * origin — anonymous reads there fail. Treating it as a public base URL would
 * produce image links that 400 for every visitor, so it is ignored and files are
 * streamed through the app instead.
 */
const isS3ApiEndpoint = (url: string): boolean =>
  /\.r2\.cloudflarestorage\.com/i.test(url);

let warnedAboutEndpoint = false;

export const env = {
  get databaseUrl() {
    return required("DATABASE_URL");
  },
  get sessionSecret() {
    return required("SESSION_SECRET");
  },
  /**
   * Always a valid absolute URL. A malformed value must never throw here — it is
   * read while collecting page metadata, where an exception fails the build.
   */
  get appUrl() {
    const raw = optional("NEXT_PUBLIC_APP_URL");
    if (!raw) return DEFAULT_APP_URL;
    try {
      return new URL(raw).origin + new URL(raw).pathname.replace(/\/$/, "");
    } catch {
      if (!warnedAboutAppUrl) {
        warnedAboutAppUrl = true;
        console.warn(
          `[env] NEXT_PUBLIC_APP_URL is not a valid URL ("${raw}"); ` +
            `falling back to ${DEFAULT_APP_URL}. Set it to your public origin, ` +
            `e.g. https://stocksync.example.com`,
        );
      }
      return DEFAULT_APP_URL;
    }
  },
  get isProduction() {
    return process.env.NODE_ENV === "production";
  },
  /** Shared secret other StockSync services present as a bearer token. */
  get integrationToken() {
    return optional("INTEGRATION_TOKEN");
  },
  storage: {
    get driver() {
      return (optional("STORAGE_DRIVER") ?? "r2") as "r2" | "local";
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
      // R2_BUCKET is accepted too — it is what the Cloudflare dashboard calls it.
      return optional("R2_BUCKET_NAME", "R2_BUCKET");
    },
    get publicUrl() {
      const raw = (optional("R2_PUBLIC_URL", "R2_PUBLIC_BASE_URL") ?? "").replace(
        /\/$/,
        "",
      );
      if (!raw) return "";
      if (isS3ApiEndpoint(raw)) {
        if (!warnedAboutEndpoint) {
          warnedAboutEndpoint = true;
          console.warn(
            "[storage] R2 public URL points at the S3 API endpoint, which is not " +
              "publicly readable. Falling back to serving files through /api/files. " +
              "Set it to your r2.dev subdomain or custom domain to serve from the CDN.",
          );
        }
        return "";
      }
      return raw;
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
