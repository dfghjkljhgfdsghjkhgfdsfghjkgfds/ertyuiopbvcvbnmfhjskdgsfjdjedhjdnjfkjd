/**
 * YOUTUBE HELPERS — product videos
 * Accepts every common YouTube link shape and reduces it to the 11-char id:
 *   youtube.com/watch?v=ID · youtu.be/ID · youtube.com/shorts/ID
 *   youtube.com/live/ID · youtube.com/embed/ID · m.youtube.com/… · music.youtube.com/…
 */

const ID = /^[A-Za-z0-9_-]{11}$/;

export function youtubeId(input: string | null | undefined): string | null {
  const raw = (input ?? "").trim();
  if (!raw) return null;
  if (ID.test(raw)) return raw;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www\.|m\.|music\.)/, "");
  if (host === "youtu.be") {
    const id = url.pathname.split("/")[1] ?? "";
    return ID.test(id) ? id : null;
  }
  if (host !== "youtube.com" && host !== "youtube-nocookie.com") return null;
  const v = url.searchParams.get("v");
  if (v && ID.test(v)) return v;
  const [, kind, id] = url.pathname.split("/");
  if (kind && ["shorts", "live", "embed", "v"].includes(kind) && id && ID.test(id)) return id;
  return null;
}

/** Canonical link stored in the database. */
export function youtubeWatchUrl(id: string): string {
  return `https://www.youtube.com/watch?v=${id}`;
}

export function youtubeThumb(id: string, quality: "hq" | "mq" = "hq"): string {
  return `https://i.ytimg.com/vi/${id}/${quality}default.jpg`;
}

/** Privacy-friendly embed that starts playing as soon as it loads (after a tap). */
export function youtubeEmbedUrl(id: string): string {
  return `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0&modestbranding=1`;
}

/** "One link per line" text box → ids (invalid lines are reported separately). */
export function parseVideoLines(text: string): { ids: string[]; invalid: string[] } {
  const ids: string[] = [];
  const invalid: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    const id = youtubeId(t);
    if (id) {
      if (!ids.includes(id)) ids.push(id);
    } else invalid.push(t);
  }
  return { ids, invalid };
}
