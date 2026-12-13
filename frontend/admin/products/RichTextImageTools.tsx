/**
 * RICH TEXT — IMAGE TOOLS (admin editor)
 * ─────────────────────────────────────────────────────────────────────────────
 * Click any photo in the editor to get a small toolbar:
 *   • Placement: left (text wraps on the right) · centre · right · full width
 *   • Size: S · M · L · Full
 *   • Caption (wraps the photo in <figure> + <figcaption>), alt text, remove
 * Everything is stored as inline styles that the sanitizer allows (float,
 * width, margins, display), so the published article looks exactly the same.
 * On phones the article CSS turns floats into full-width photos.
 *
 * Also: uploadDataImagesInHtml() — replaces embedded (base64) photos with
 * uploaded links so a post never gets too big to save.
 */

import * as React from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Captions,
  MoveHorizontal,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type ImagePlacement = "left" | "center" | "right" | "full";

const SIZE_OPTIONS = [
  { id: "s", label: "S", width: "33%" },
  { id: "m", label: "M", width: "50%" },
  { id: "l", label: "L", width: "75%" },
  { id: "xl", label: "Full", width: "100%" },
] as const;

/** The element that carries placement: the <figure> when captioned, else the <img>. */
function boxOf(img: HTMLImageElement): HTMLElement {
  const p = img.parentElement;
  return p && p.tagName === "FIGURE" ? p : img;
}

export function readPlacement(img: HTMLImageElement): { placement: ImagePlacement; width: string } {
  const box = boxOf(img);
  const float = box.style.float;
  const width = box.style.width || "100%";
  if (float === "left") return { placement: "left", width };
  if (float === "right") return { placement: "right", width };
  if (width === "100%") return { placement: "full", width };
  return { placement: "center", width };
}

/** Apply placement + width to a photo (or its figure). */
export function applyPlacement(img: HTMLImageElement, placement: ImagePlacement, width?: string) {
  const box = boxOf(img);
  const current = readPlacement(img);
  const w =
    placement === "full"
      ? "100%"
      : (width ??
        (current.width === "100%" ? (placement === "center" ? "75%" : "45%") : current.width));
  const s = box.style;
  s.float = "";
  s.display = "";
  s.marginTop = s.marginBottom = s.marginLeft = s.marginRight = "";
  s.maxWidth = "100%";
  s.width = w;
  if (placement === "left") {
    s.float = "left";
    s.marginTop = "4px";
    s.marginRight = "22px";
    s.marginBottom = "12px";
    s.marginLeft = "0px";
  } else if (placement === "right") {
    s.float = "right";
    s.marginTop = "4px";
    s.marginLeft = "22px";
    s.marginBottom = "12px";
    s.marginRight = "0px";
  } else {
    s.display = "block";
    s.marginLeft = "auto";
    s.marginRight = "auto";
    s.marginTop = "16px";
    s.marginBottom = "16px";
  }
  if (box !== img) {
    // Photo fills its figure
    img.style.cssText = "";
    img.style.width = "100%";
    img.style.height = "auto";
    img.style.display = "block";
  } else {
    img.style.height = "auto";
  }
}

/** Add, change or remove the caption under a photo. */
export function setCaption(img: HTMLImageElement, text: string) {
  const box = boxOf(img);
  const { placement, width } = readPlacement(img);
  if (text.trim()) {
    let fig = box.tagName === "FIGURE" ? box : null;
    if (!fig) {
      fig = document.createElement("figure");
      img.replaceWith(fig);
      fig.append(img);
    }
    let cap = fig.querySelector("figcaption");
    if (!cap) {
      cap = document.createElement("figcaption");
      fig.append(cap);
    }
    cap.textContent = text.trim();
    applyPlacement(img, placement, width);
  } else if (box.tagName === "FIGURE") {
    box.querySelector("figcaption")?.remove();
    box.replaceWith(img);
    applyPlacement(img, placement, width);
  }
}

export function removeImage(img: HTMLImageElement) {
  const box = boxOf(img);
  box.remove();
}

/** HTML for two-or-more photos side by side (stacks on phones). */
export function galleryHtml(urls: string[]): string {
  const imgs = urls
    .map(
      (u) =>
        `<img src="${u}" alt="" style="flex: 1 1 220px; min-width: 0; width: 100%; height: auto; border-radius: 12px; object-fit: cover">`,
    )
    .join("");
  return `<div style="display: flex; flex-wrap: wrap; gap: 12px; margin-top: 16px; margin-bottom: 16px">${imgs}</div><p><br></p>`;
}

/**
 * Upload every embedded (data:) photo in an HTML string and swap in the link.
 * Photos that fail to upload are left as they are (the server tries again).
 */
export async function uploadDataImagesInHtml(
  html: string,
  upload: (dataUrl: string, filename: string) => Promise<string | null>,
  onProgress?: (done: number, total: number) => void,
): Promise<{ html: string; failed: number }> {
  if (!html.includes("data:image")) return { html, failed: 0 };
  const tpl = document.createElement("template");
  tpl.innerHTML = html;
  const imgs = [...tpl.content.querySelectorAll("img")].filter((i) =>
    (i.getAttribute("src") ?? "").startsWith("data:image"),
  );
  let failed = 0;
  for (let k = 0; k < imgs.length; k++) {
    onProgress?.(k, imgs.length);
    const img = imgs[k]!;
    const url = await upload(img.getAttribute("src")!, `blog-photo-${Date.now()}-${k + 1}`).catch(
      () => null,
    );
    if (url) img.setAttribute("src", url);
    else failed++;
  }
  onProgress?.(imgs.length, imgs.length);
  return { html: tpl.innerHTML, failed };
}

// ─── Floating toolbar ───────────────────────────────────────────────────────

export function ImageToolbar({
  img,
  container,
  onChange,
  onClose,
}: {
  img: HTMLImageElement;
  /** Positioned (relative) element the toolbar is placed in */
  container: HTMLElement;
  onChange: () => void;
  onClose: () => void;
}) {
  const [, rerender] = React.useReducer((x: number) => x + 1, 0);
  const [rect, setRect] = React.useState<{
    top: number;
    left: number;
    width: number;
    height: number;
  } | null>(null);

  const measure = React.useCallback(() => {
    if (!img.isConnected) {
      onClose();
      return;
    }
    const c = container.getBoundingClientRect();
    const r = img.getBoundingClientRect();
    setRect({ top: r.top - c.top, left: r.left - c.left, width: r.width, height: r.height });
  }, [img, container, onClose]);

  React.useLayoutEffect(() => {
    measure();
    const on = () => measure();
    window.addEventListener("scroll", on, true);
    window.addEventListener("resize", on);
    const ro = new ResizeObserver(on);
    ro.observe(img);
    return () => {
      window.removeEventListener("scroll", on, true);
      window.removeEventListener("resize", on);
      ro.disconnect();
    };
  }, [measure, img]);

  if (!rect) return null;
  const { placement, width } = readPlacement(img);
  const caption = boxOf(img).querySelector?.("figcaption")?.textContent ?? "";
  const after = () => {
    onChange();
    rerender();
    requestAnimationFrame(measure);
  };
  const above = rect.top > 56;

  const Btn = ({
    title,
    on,
    onClick,
    children,
  }: {
    title: string;
    on?: boolean;
    onClick: () => void;
    children: React.ReactNode;
  }) => (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={on}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "grid h-8 min-w-8 place-items-center rounded-md px-1.5 text-xs font-semibold transition-colors",
        on ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent",
      )}
    >
      {children}
    </button>
  );

  return (
    <>
      {/* Selection outline */}
      <div
        aria-hidden
        className="pointer-events-none absolute z-20 rounded-md ring-2 ring-primary ring-offset-2"
        style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }}
      />
      {/* Toolbar */}
      <div
        role="toolbar"
        aria-label="Photo options"
        className="absolute z-30 flex flex-wrap items-center gap-0.5 rounded-xl border border-border bg-popover p-1 shadow-xl"
        style={{
          top: above ? rect.top - 48 : rect.top + rect.height + 8,
          left: Math.max(4, Math.min(rect.left, container.clientWidth - 470)),
        }}
      >
        <Btn
          title="Left — text wraps on the right"
          on={placement === "left"}
          onClick={() => {
            applyPlacement(img, "left");
            after();
          }}
        >
          <AlignLeft className="size-4" />
        </Btn>
        <Btn
          title="Centre"
          on={placement === "center"}
          onClick={() => {
            applyPlacement(img, "center");
            after();
          }}
        >
          <AlignCenter className="size-4" />
        </Btn>
        <Btn
          title="Right — text wraps on the left"
          on={placement === "right"}
          onClick={() => {
            applyPlacement(img, "right");
            after();
          }}
        >
          <AlignRight className="size-4" />
        </Btn>
        <Btn
          title="Full width"
          on={placement === "full"}
          onClick={() => {
            applyPlacement(img, "full");
            after();
          }}
        >
          <MoveHorizontal className="size-4" />
        </Btn>
        <span className="mx-1 h-5 w-px bg-border" />
        {SIZE_OPTIONS.map((o) => (
          <Btn
            key={o.id}
            title={`Size ${o.label} (${o.width})`}
            on={width === o.width}
            onClick={() => {
              applyPlacement(
                img,
                o.width === "100%" ? "full" : placement === "full" ? "center" : placement,
                o.width,
              );
              after();
            }}
          >
            {o.label}
          </Btn>
        ))}
        <span className="mx-1 h-5 w-px bg-border" />
        <Btn
          title={caption ? "Edit caption" : "Add caption"}
          on={!!caption}
          onClick={() => {
            const t = window.prompt("Caption shown under the photo (empty = remove)", caption);
            if (t === null) return;
            setCaption(img, t);
            after();
          }}
        >
          <Captions className="size-4" />
        </Btn>
        <Btn
          title={img.alt ? `Alt text: ${img.alt}` : "Add alt text (for Google & screen readers)"}
          on={!!img.alt}
          onClick={() => {
            const t = window.prompt("Describe the photo (alt text, helps Google Images)", img.alt);
            if (t === null) return;
            img.alt = t.trim();
            after();
          }}
        >
          <Tag className="size-4" />
        </Btn>
        <Btn
          title="Remove photo"
          onClick={() => {
            removeImage(img);
            onChange();
            onClose();
          }}
        >
          <Trash2 className="size-4 text-red-600" />
        </Btn>
        <Btn title="Close" onClick={onClose}>
          <X className="size-4" />
        </Btn>
      </div>
    </>
  );
}
