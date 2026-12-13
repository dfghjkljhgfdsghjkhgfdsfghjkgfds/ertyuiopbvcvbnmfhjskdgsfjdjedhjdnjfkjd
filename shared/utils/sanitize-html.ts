/**
 * RICH TEXT SANITIZER — ADS Wholesaler (client + server, no dependencies)
 * ─────────────────────────────────────────────────────────────────────────────
 * Product descriptions are written in the admin rich-text editor or pasted
 * from Google Docs / Word. Only an allowlist of tags, attributes and inline
 * styles survives, so formatting (bold, colours, highlight, headings, lists,
 * tables, images, links) is kept while scripts, event handlers, iframes,
 * javascript: URLs and Docs' internal markup are removed.
 */

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "hr",
  "div",
  "span",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "strike",
  "del",
  "ins",
  "sub",
  "sup",
  "mark",
  "small",
  "blockquote",
  "pre",
  "code",
  "ul",
  "ol",
  "li",
  "a",
  "img",
  "figure",
  "figcaption",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "th",
  "td",
  "caption",
  "colgroup",
  "col",
]);

const VOID_TAGS = new Set(["br", "hr", "img", "col"]);

/** Tags whose whole content is dropped */
const DROP_WITH_CONTENT = new Set([
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "noscript",
  "template",
  "head",
  "title",
  "meta",
  "link",
  "svg",
  "math",
  "form",
  "input",
  "button",
  "select",
  "textarea",
]);

const ALLOWED_ATTRS: Record<string, Set<string>> = {
  "*": new Set(["style", "align", "dir"]),
  a: new Set(["href", "title", "target", "rel"]),
  img: new Set(["src", "alt", "title", "width", "height"]),
  td: new Set(["colspan", "rowspan", "width"]),
  th: new Set(["colspan", "rowspan", "width", "scope"]),
  col: new Set(["span", "width"]),
  ol: new Set(["start", "type"]),
  li: new Set(["value"]),
  table: new Set(["border", "cellpadding", "cellspacing", "width"]),
};

const ALLOWED_STYLES = new Set([
  "color",
  "background-color",
  "background",
  "font-weight",
  "font-style",
  "font-size",
  "font-family",
  "text-decoration",
  "text-decoration-line",
  "text-align",
  "text-indent",
  "line-height",
  "letter-spacing",
  "vertical-align",
  "margin-left",
  "margin-right",
  "margin-top",
  "margin-bottom",
  "padding-left",
  "padding-right",
  "padding-top",
  "padding-bottom",
  "width",
  "height",
  "max-width",
  "border",
  "border-collapse",
  "border-color",
  "border-style",
  "border-width",
  "border-top",
  "border-bottom",
  "border-left",
  "border-right",
  "list-style-type",
  // Photo placement & layout (blog / description image tools)
  "margin",
  "padding",
  "float",
  "clear",
  "display",
  "gap",
  "flex",
  "flex-wrap",
  "flex-basis",
  "min-width",
  "object-fit",
  "border-radius",
]);

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escapeAttr = (v: string) => v.replace(/[&<>"]/g, (c) => ESC[c]!);

function decodeEntities(v: string): string {
  return v
    .replace(/&#(\d+);?/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);?/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function safeUrl(raw: string, forImage: boolean): string | null {
  const v = decodeEntities(raw).trim();
  // eslint-disable-next-line no-control-regex
  const compact = v.replace(/[\u0000- ]/g, "").toLowerCase();
  if (forImage && /^data:image\/(png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i.test(v))
    return v;
  if (
    compact.startsWith("javascript:") ||
    compact.startsWith("vbscript:") ||
    compact.startsWith("data:")
  )
    return null;
  if (/^(https?:|mailto:|tel:|\/|#)/i.test(v) || !/^[a-z][a-z0-9+.-]*:/i.test(v)) return v;
  return null;
}

function cleanStyle(raw: string): string {
  const out: string[] = [];
  for (const decl of decodeEntities(raw).split(";")) {
    const i = decl.indexOf(":");
    if (i < 0) continue;
    const prop = decl.slice(0, i).trim().toLowerCase();
    const value = decl.slice(i + 1).trim();
    if (!ALLOWED_STYLES.has(prop) || !value) continue;
    if (/url\s*\(|expression\s*\(|javascript:|@import|[<>]/i.test(value)) continue;
    // Google Docs marks *every* run with these — they add nothing
    if (prop === "font-weight" && (value === "400" || value === "normal")) continue;
    if (prop === "font-style" && value === "normal") continue;
    if (prop === "text-decoration" && value === "none") continue;
    if ((prop === "background-color" || prop === "background") && value === "transparent") continue;
    if (prop === "vertical-align" && value === "baseline") continue;
    out.push(`${prop}: ${value}`);
  }
  return out.join("; ");
}

const ATTR_RE = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+)))?/g;

function cleanAttributes(tag: string, raw: string): string {
  const allowed = ALLOWED_ATTRS[tag];
  const out: string[] = [];
  let hasTarget = false;
  for (const m of raw.matchAll(ATTR_RE)) {
    const name = m[1]!.toLowerCase();
    const value = m[2] ?? m[3] ?? m[4] ?? "";
    if (!(ALLOWED_ATTRS["*"]!.has(name) || allowed?.has(name))) continue;
    if (name === "style") {
      const style = cleanStyle(value);
      if (style) out.push(`style="${escapeAttr(style)}"`);
      continue;
    }
    if (name === "href" || name === "src") {
      const url = safeUrl(value, name === "src" && tag === "img");
      if (url) out.push(`${name}="${escapeAttr(url)}"`);
      continue;
    }
    if (name === "target") {
      hasTarget = true;
      out.push(`target="_blank"`);
      continue;
    }
    if (name === "rel") continue; // set below
    out.push(`${name}="${escapeAttr(decodeEntities(value))}"`);
  }
  if (tag === "a") out.push(hasTarget ? `rel="noopener noreferrer nofollow"` : `rel="nofollow"`);
  if (tag === "img") out.push(`loading="lazy"`);
  return out.length ? " " + out.join(" ") : "";
}

/** Clean untrusted HTML down to safe, formatting-preserving markup. */
export function sanitizeHtml(input: string): string {
  let html = input
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "")
    .replace(/<\?[\s\S]*?\?>/g, "")
    .replace(/<!doctype[^>]*>/gi, "");

  // Drop dangerous elements together with their content
  for (const tag of DROP_WITH_CONTENT) {
    html = html.replace(new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}\\s*>`, "gi"), "");
    html = html.replace(new RegExp(`<${tag}\\b[^>]*\\/?>`, "gi"), "");
  }

  const out: string[] = [];
  /** Open elements; `emit: false` = wrapper we dropped (its close tag is dropped too) */
  const open: { tag: string; emit: boolean }[] = [];
  const TAG_RE = /<\/?([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  let last = 0;
  for (const m of html.matchAll(TAG_RE)) {
    out.push(html.slice(last, m.index).replace(/</g, "&lt;").replace(/>/g, "&gt;"));
    last = m.index! + m[0].length;
    const closing = m[0][1] === "/";
    const tag = m[1]!.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) continue; // unknown tag: keep its text, drop the tag
    if (closing) {
      let idx = -1;
      for (let i = open.length - 1; i >= 0; i--)
        if (open[i]!.tag === tag) {
          idx = i;
          break;
        }
      if (idx < 0) continue;
      while (open.length > idx) {
        const el = open.pop()!;
        if (el.emit) out.push(`</${el.tag}>`);
      }
      continue;
    }
    const attrs = m[2] ?? "";
    // Google Docs wraps a whole paste in <b style="font-weight:normal" id="docs-internal-guid-…">
    if (/docs-internal-guid/i.test(attrs) || (tag === "span" && !cleanAttributes(tag, attrs))) {
      if (!VOID_TAGS.has(tag)) open.push({ tag, emit: false });
      continue;
    }
    out.push(`<${tag}${cleanAttributes(tag, attrs)}>`);
    if (!VOID_TAGS.has(tag)) open.push({ tag, emit: true });
  }
  out.push(html.slice(last).replace(/</g, "&lt;").replace(/>/g, "&gt;"));
  while (open.length) {
    const el = open.pop()!;
    if (el.emit) out.push(`</${el.tag}>`);
  }

  return out.join("").trim();
}

/** True when the stored description is HTML (older ones are plain text). */
export function isHtml(text: string): boolean {
  return /<\/?(p|br|div|h[1-6]|ul|ol|li|strong|b|em|i|u|span|img|table|a)\b/i.test(text);
}

/** Plain text → HTML paragraphs (for old plain-text descriptions). */
export function textToHtml(text: string): string {
  return text
    .split(/\n{2,}|\r\n\r\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${p.replace(/[&<>"]/g, (c) => ESC[c]!).replace(/\n/g, "<br>")}</p>`)
    .join("");
}
