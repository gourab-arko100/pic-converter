export const siteURL = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL
  : process.env.VERCEL_URL
    ? "https://" + process.env.VERCEL_URL
    : undefined;
