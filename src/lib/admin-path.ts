/**
 * ADMIN PANEL ADDRESS
 * ─────────────────────────────────────────────────────────────────────────────
 * The admin routes live under /admin in the code, but the browser address is
 * ADMIN_PUBLIC_PATH (the router rewrites between the two — see router.tsx).
 * Typing /admin directly shows "page not found", so the panel isn't easy to
 * guess. Change ADMIN_PUBLIC_PATH to move the admin panel to another address.
 */

export const ADMIN_PUBLIC_PATH = "/A1S2D3";
const INTERNAL = "/admin";

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/** "/admin/orders?x=1" → "/A1S2D3/orders?x=1" (anything else is returned unchanged). */
export function toPublicAdminPath(path: string): string {
  return under(path.split(/[?#]/)[0]!, INTERNAL)
    ? ADMIN_PUBLIC_PATH + path.slice(INTERNAL.length)
    : path;
}

/** True when the browser is on an admin page (checks the real address bar). */
export function isAdminBrowserPath(pathname: string): boolean {
  return under(pathname, ADMIN_PUBLIC_PATH);
}

/** Router rewrite: public /A1S2D3/… ⇄ internal /admin/…; a typed-in /admin/… is hidden. */
export const adminPathRewrite = {
  input: ({ url }: { url: URL }) => {
    const p = url.pathname;
    if (under(p, ADMIN_PUBLIC_PATH)) {
      url.pathname = INTERNAL + p.slice(ADMIN_PUBLIC_PATH.length);
    } else if (under(p, INTERNAL)) {
      // The old address no longer opens the admin panel
      url.pathname = `/__not-found${p}`;
    }
    return url;
  },
  output: ({ url }: { url: URL }) => {
    // Keep the typed-in address on the "page not found" screen
    if (url.pathname.startsWith("/__not-found/")) {
      url.pathname = url.pathname.slice("/__not-found".length);
      return url;
    }
    if (under(url.pathname, INTERNAL)) {
      url.pathname = ADMIN_PUBLIC_PATH + url.pathname.slice(INTERNAL.length);
    }
    return url;
  },
};
