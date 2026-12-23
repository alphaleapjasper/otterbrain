/** Public address, for share pictures and the sitemap. Set NEXT_PUBLIC_SITE_URL, or Vercel fills it in. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");

/** Where Stripe should send people back to. Falls back to the address being used, for local runs. */
export const siteUrl = (req: Request): string => (process.env.NEXT_PUBLIC_SITE_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL ? SITE_URL : new URL(req.url).origin);

/** The licence asks a hosted copy to offer its source. Point this at your fork if you change the code. */
export const SOURCE_URL = process.env.NEXT_PUBLIC_SOURCE_URL || "https://github.com/alphaleapjasper/otterbrain";
