/** A path inside the app, or null. `next` comes from the address bar, so "//other.site" and full URLs are refused. */
export const safePath = (path: string | null | undefined): string | null => (path && /^\/(?![\/\\])/.test(path) ? path : null);
