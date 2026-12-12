const CONFIGURED_IMAGE_HOSTS = new Set([
  "res.cloudinary.com",
  "images.unsplash.com",
  "ceramicmatrix-media.nyc3.cdn.digitaloceanspaces.com",
]);

/**
 * Returns true when an image URL is a data/blob URL or points to a third-party
 * hostname outside `next.config.ts` `images.remotePatterns`, so `<Image />`
 * renders it with `unoptimized` instead of throwing an unconfigured-host error.
 */
export function shouldBypassNextImageOptimizer(src?: string | null): boolean {
  if (!src) return false;
  const trimmed = src.trim();
  if (!trimmed || trimmed.startsWith("/")) return false;
  if (trimmed.startsWith("data:") || trimmed.startsWith("blob:")) return true;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (CONFIGURED_IMAGE_HOSTS.has(host) || host.endsWith(".digitaloceanspaces.com")) {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}
