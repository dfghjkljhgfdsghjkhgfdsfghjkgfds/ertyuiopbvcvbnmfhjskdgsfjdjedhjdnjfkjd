/**
 * IMAGE URLS — ADS Wholesaler (client-safe)
 * Cloudinary serves any size on the fly. Uploads are stored with large
 * transformations (e.g. w_2000), so ask for the size actually displayed:
 * a 40px logo no longer downloads a 300 KB, 2000px image.
 */

const CLOUDINARY = /^(https?:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/;
/** A path segment that is a transformation, e.g. "w_2000,h_2000,c_fill,q_85,f_auto" */
const TRANSFORM = /^([a-z]{1,3}_[^/]+)$/;

export function imgUrl(url: string | null | undefined, width: number): string {
  if (!url) return "";
  const m = CLOUDINARY.exec(url);
  if (!m) return url;
  const parts = m[2]!.split("/");
  while (parts.length > 1 && TRANSFORM.test(parts[0]!) && !/^v\d+$/.test(parts[0]!)) parts.shift();
  // 2× for sharp images on high-density screens, rounded to limit cache variants
  const w = Math.min(2000, Math.ceil((width * 2) / 100) * 100);
  return `${m[1]}w_${w},c_limit,q_auto,f_auto/${parts.join("/")}`;
}
