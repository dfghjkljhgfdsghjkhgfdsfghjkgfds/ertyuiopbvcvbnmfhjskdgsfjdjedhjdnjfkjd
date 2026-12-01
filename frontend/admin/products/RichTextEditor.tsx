/**
 * RICH TEXT EDITOR — LightMart Admin
 * ─────────────────────────────────────────────────────────────────────────────
 * Word / Google-Docs-like editor for product descriptions (no dependencies).
 *   • Toolbar: headings, bold / italic / underline / strike, text colour,
 *     highlight, font size, lists, indent, alignment, quote, link, image,
 *     table, divider, clear formatting, undo / redo, HTML source view.
 *   • Paste from Google Docs / Word / web pages keeps the formatting
 *     (colours, bold, highlight, headings, lists, tables, images).
 *   • Pasted / dropped / uploaded images are embedded as base64 right away
 *     (big ones are downscaled); on Save the server moves them to Cloudinary.
 * Output is sanitized HTML (shared/utils/sanitize-html.ts).
 */

import * as React from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code2,
  Eraser,
  Highlighter,
  ImagePlus,
  Indent,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Outdent,
  Quote,
  Redo2,
  Strikethrough,
  Table,
  Type,
  Underline,
  Undo2,
  Unlink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { isHtml, sanitizeHtml, textToHtml } from "@shared/utils/sanitize-html";

/** Lets a host page add its own toolbar buttons (e.g. the blog's "Insert product"). */
export type RichTextEditorApi = {
  /** Remember the caret — call on mousedown before opening a dialog. */
  saveSelection: () => void;
  /** Insert HTML at the remembered caret (or the end). */
  insertHtml: (html: string) => void;
};

type Props = {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  className?: string;
  toolbarExtra?: (api: RichTextEditorApi) => React.ReactNode;
  /** Min height of the writing area, e.g. "520px" (default 320px). */
  minHeight?: string;
};

const MAX_IMAGE_SIDE = 1600;
const FONT_SIZES: Record<string, string> = {
  "1": "10px",
  "2": "13px",
  "3": "16px",
  "4": "18px",
  "5": "24px",
  "6": "32px",
  "7": "48px",
};

/** File / Blob → base64 data URL, downscaled when larger than MAX_IMAGE_SIDE. */
async function imageToDataUrl(blob: Blob): Promise<string> {
  const raw = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
  if (blob.type === "image/gif" || blob.type === "image/svg+xml") return raw;
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = raw;
  }).catch(() => null);
  if (!img) return raw;
  const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.width, img.height));
  if (scale === 1 && blob.size < 400_000) return raw;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  const type = blob.type === "image/png" ? "image/png" : "image/jpeg";
  return canvas.toDataURL(type, 0.86);
}

/** Try to inline a remote image (Docs images expire) — fails quietly on CORS. */
async function remoteToDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { mode: "cors", credentials: "omit" });
    if (!res.ok) return null;
    const blob = await res.blob();
    return blob.type.startsWith("image/") ? imageToDataUrl(blob) : null;
  } catch {
    return null; // the server copies it on save instead
  }
}

function exec(cmd: string, value?: string) {
  document.execCommand(cmd, false, value);
}

export function RichTextEditor({
  value,
  onChange,
  placeholder,
  className,
  toolbarExtra,
  minHeight,
}: Props) {
  const ref = React.useRef<HTMLDivElement>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const savedRange = React.useRef<Range | null>(null);
  const [source, setSource] = React.useState(false);
  const [sourceText, setSourceText] = React.useState("");
  const [, force] = React.useReducer((x: number) => x + 1, 0);
  const lastEmitted = React.useRef<string | null>(null);

  // Load external value (initial / form reset) without fighting the caret
  React.useEffect(() => {
    const el = ref.current;
    if (!el || value === lastEmitted.current) return;
    el.innerHTML = value ? (isHtml(value) ? sanitizeHtml(value) : textToHtml(value)) : "";
    lastEmitted.current = value;
  }, [value, source]);

  React.useEffect(() => {
    exec("styleWithCSS", "true");
    exec("defaultParagraphSeparator", "p");
  }, []);

  const emit = React.useCallback(() => {
    const el = ref.current;
    if (!el) return;
    // execCommand("fontSize"/"foreColor") can create legacy <font> tags — turn them into spans
    el.querySelectorAll("font").forEach((font) => {
      const span = document.createElement("span");
      const size = font.getAttribute("size");
      const color = font.getAttribute("color");
      if (size) span.style.fontSize = FONT_SIZES[size] ?? "";
      if (color) span.style.color = color;
      span.append(...font.childNodes);
      font.replaceWith(span);
    });
    const html = el.innerHTML === "<br>" || el.innerHTML === "<p><br></p>" ? "" : el.innerHTML;
    lastEmitted.current = html;
    onChange(html);
  }, [onChange]);

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && ref.current?.contains(sel.anchorNode)) {
      savedRange.current = sel.getRangeAt(0).cloneRange();
    }
  };
  const restoreSelection = () => {
    ref.current?.focus();
    const r = savedRange.current;
    if (!r) return;
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(r);
  };

  const run = (cmd: string, val?: string) => {
    restoreSelection();
    exec(cmd, val);
    emit();
    force();
  };

  const insertHtml = (html: string) => {
    restoreSelection();
    exec("insertHTML", html);
    emit();
  };

  async function insertImages(files: File[]) {
    for (const f of files.filter((f) => f.type.startsWith("image/"))) {
      const src = await imageToDataUrl(f);
      insertHtml(`<img src="${src}" alt="" style="max-width: 100%">`);
    }
  }

  /** Inline remote <img> sources (Google Docs) after a paste */
  async function inlineRemoteImages() {
    const imgs = [...(ref.current?.querySelectorAll("img") ?? [])].filter((i) =>
      /^https?:/i.test(i.getAttribute("src") ?? ""),
    );
    let changed = false;
    await Promise.all(
      imgs.map(async (img) => {
        const src = img.getAttribute("src")!;
        if (/res\.cloudinary\.com/.test(src)) return;
        const data = await remoteToDataUrl(src);
        if (data) {
          img.setAttribute("src", data);
          changed = true;
        }
      }),
    );
    if (changed) emit();
  }

  function onPaste(e: React.ClipboardEvent<HTMLDivElement>) {
    const cd = e.clipboardData;
    const files = [...cd.files];
    const html = cd.getData("text/html");
    if (!html && files.length > 0) {
      e.preventDefault();
      saveSelection();
      void insertImages(files);
      return;
    }
    if (html) {
      e.preventDefault();
      saveSelection();
      // Keep only the fragment (Word/Docs add <html><body>… and StartFragment markers)
      const body =
        /<!--StartFragment-->([\s\S]*?)<!--EndFragment-->/i.exec(html)?.[1] ??
        /<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ??
        html;
      insertHtml(sanitizeHtml(body));
      void inlineRemoteImages();
      return;
    }
    // Plain text: let the browser insert it, then sync
    setTimeout(emit, 0);
  }

  function onDrop(e: React.DragEvent<HTMLDivElement>) {
    const files = [...e.dataTransfer.files];
    if (files.some((f) => f.type.startsWith("image/"))) {
      e.preventDefault();
      saveSelection();
      void insertImages(files);
    }
  }

  function addLink() {
    saveSelection();
    const url = window.prompt("Link URL (https://…)");
    if (!url) return;
    run("createLink", /^(https?:|mailto:|tel:|\/)/i.test(url) ? url : `https://${url}`);
    // open links in a new tab
    ref.current
      ?.querySelectorAll("a:not([target])")
      .forEach((a) => a.setAttribute("target", "_blank"));
    emit();
  }

  function addImageUrl() {
    saveSelection();
    const url = window.prompt("Image URL (or use the upload button)");
    if (url && /^https?:\/\//i.test(url))
      insertHtml(`<img src="${url}" alt="" style="max-width: 100%">`);
  }

  function addTable() {
    saveSelection();
    const rows = Math.max(1, Math.min(20, Number(window.prompt("Rows?", "3")) || 3));
    const cols = Math.max(1, Math.min(10, Number(window.prompt("Columns?", "2")) || 2));
    const cell = (tag: string) =>
      `<${tag} style="border: 1px solid #d4d4d8; padding-left: 8px; padding-right: 8px; padding-top: 4px; padding-bottom: 4px">&nbsp;</${tag}>`;
    const head = `<tr>${Array.from({ length: cols }, () => cell("th")).join("")}</tr>`;
    const body = Array.from(
      { length: rows - 1 },
      () => `<tr>${Array.from({ length: cols }, () => cell("td")).join("")}</tr>`,
    ).join("");
    insertHtml(
      `<table style="border-collapse: collapse; width: 100%"><tbody>${head}${body}</tbody></table><p><br></p>`,
    );
  }

  const toggleSource = () => {
    if (!source) {
      setSourceText(ref.current?.innerHTML ?? "");
      setSource(true);
    } else {
      const html = sanitizeHtml(sourceText);
      lastEmitted.current = null; // force reload into the editor
      onChange(html);
      setSource(false);
    }
  };

  const active = (cmd: string) => {
    try {
      return typeof document !== "undefined" && document.queryCommandState(cmd);
    } catch {
      return false;
    }
  };

  const Btn = ({
    title,
    onClick,
    children,
    on,
  }: {
    title: string;
    onClick: () => void;
    children: React.ReactNode;
    on?: boolean;
  }) => (
    <button
      type="button"
      title={title}
      aria-label={title}
      onMouseDown={(e) => {
        e.preventDefault(); // keep the selection in the editor
        saveSelection();
      }}
      onClick={onClick}
      disabled={source && title !== "HTML source"}
      className={cn(
        "grid size-8 place-items-center rounded-md text-foreground/80 hover:bg-accent hover:text-foreground disabled:opacity-30",
        on && "bg-primary/10 text-primary",
      )}
    >
      {children}
    </button>
  );
  const Sep = () => <span className="mx-0.5 h-6 w-px bg-border" />;

  return (
    <div className={cn("overflow-hidden rounded-lg border border-input bg-background", className)}>
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b border-border bg-muted/50 p-1.5">
        <Btn title="Undo" onClick={() => run("undo")}>
          <Undo2 className="size-4" />
        </Btn>
        <Btn title="Redo" onClick={() => run("redo")}>
          <Redo2 className="size-4" />
        </Btn>
        <Sep />
        <select
          aria-label="Text style"
          disabled={source}
          onMouseDown={saveSelection}
          onChange={(e) => {
            run("formatBlock", e.target.value);
            e.target.value = "";
          }}
          defaultValue=""
          className="h-8 rounded-md border border-border bg-background px-1.5 text-xs"
        >
          <option value="" disabled>
            Style
          </option>
          <option value="p">Normal text</option>
          <option value="h2">Heading 1</option>
          <option value="h3">Heading 2</option>
          <option value="h4">Heading 3</option>
          <option value="pre">Code block</option>
        </select>
        <select
          aria-label="Font size"
          disabled={source}
          onMouseDown={saveSelection}
          onChange={(e) => {
            run("fontSize", e.target.value);
            e.target.value = "";
          }}
          defaultValue=""
          className="h-8 rounded-md border border-border bg-background px-1.5 text-xs"
        >
          <option value="" disabled>
            Size
          </option>
          <option value="2">Small</option>
          <option value="3">Normal</option>
          <option value="4">Large</option>
          <option value="5">Larger</option>
          <option value="6">Huge</option>
        </select>
        <Sep />
        <Btn title="Bold (Ctrl+B)" on={active("bold")} onClick={() => run("bold")}>
          <Bold className="size-4" />
        </Btn>
        <Btn title="Italic (Ctrl+I)" on={active("italic")} onClick={() => run("italic")}>
          <Italic className="size-4" />
        </Btn>
        <Btn title="Underline (Ctrl+U)" on={active("underline")} onClick={() => run("underline")}>
          <Underline className="size-4" />
        </Btn>
        <Btn
          title="Strikethrough"
          on={active("strikeThrough")}
          onClick={() => run("strikeThrough")}
        >
          <Strikethrough className="size-4" />
        </Btn>
        <label
          title="Text colour"
          className="relative grid size-8 cursor-pointer place-items-center rounded-md hover:bg-accent"
          onMouseDown={saveSelection}
        >
          <Type className="size-4" />
          <span className="absolute bottom-1 h-0.5 w-4 rounded bg-red-500" />
          <input
            type="color"
            disabled={source}
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={(e) => run("foreColor", e.target.value)}
            aria-label="Text colour"
          />
        </label>
        <label
          title="Highlight"
          className="relative grid size-8 cursor-pointer place-items-center rounded-md hover:bg-accent"
          onMouseDown={saveSelection}
        >
          <Highlighter className="size-4" />
          <span className="absolute bottom-1 h-0.5 w-4 rounded bg-yellow-400" />
          <input
            type="color"
            defaultValue="#fff59d"
            disabled={source}
            className="absolute inset-0 cursor-pointer opacity-0"
            onChange={(e) => run("hiliteColor", e.target.value)}
            aria-label="Highlight colour"
          />
        </label>
        <Sep />
        <Btn
          title="Bulleted list"
          on={active("insertUnorderedList")}
          onClick={() => run("insertUnorderedList")}
        >
          <List className="size-4" />
        </Btn>
        <Btn
          title="Numbered list"
          on={active("insertOrderedList")}
          onClick={() => run("insertOrderedList")}
        >
          <ListOrdered className="size-4" />
        </Btn>
        <Btn title="Decrease indent" onClick={() => run("outdent")}>
          <Outdent className="size-4" />
        </Btn>
        <Btn title="Increase indent" onClick={() => run("indent")}>
          <Indent className="size-4" />
        </Btn>
        <Sep />
        <Btn title="Align left" onClick={() => run("justifyLeft")}>
          <AlignLeft className="size-4" />
        </Btn>
        <Btn title="Align centre" onClick={() => run("justifyCenter")}>
          <AlignCenter className="size-4" />
        </Btn>
        <Btn title="Align right" onClick={() => run("justifyRight")}>
          <AlignRight className="size-4" />
        </Btn>
        <Btn title="Justify" onClick={() => run("justifyFull")}>
          <AlignJustify className="size-4" />
        </Btn>
        <Sep />
        <Btn title="Quote" onClick={() => run("formatBlock", "blockquote")}>
          <Quote className="size-4" />
        </Btn>
        <Btn title="Link" onClick={addLink}>
          <Link2 className="size-4" />
        </Btn>
        <Btn title="Remove link" onClick={() => run("unlink")}>
          <Unlink className="size-4" />
        </Btn>
        <Btn title="Upload image" onClick={() => fileRef.current?.click()}>
          <ImagePlus className="size-4" />
        </Btn>
        <Btn title="Image from URL" onClick={addImageUrl}>
          <span className="text-[10px] font-bold">URL</span>
        </Btn>
        <Btn title="Insert table" onClick={addTable}>
          <Table className="size-4" />
        </Btn>
        <Btn title="Divider" onClick={() => run("insertHorizontalRule")}>
          <Minus className="size-4" />
        </Btn>
        <Btn title="Clear formatting" onClick={() => run("removeFormat")}>
          <Eraser className="size-4" />
        </Btn>
        <Sep />
        <Btn title="HTML source" on={source} onClick={toggleSource}>
          <Code2 className="size-4" />
        </Btn>
        {toolbarExtra && (
          <>
            <Sep />
            {toolbarExtra({ saveSelection, insertHtml })}
          </>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            void insertImages([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
      </div>

      {source ? (
        <textarea
          value={sourceText}
          onChange={(e) => setSourceText(e.target.value)}
          spellCheck={false}
          className="block min-h-[320px] w-full resize-y bg-background p-3 font-mono text-xs outline-none"
        />
      ) : (
        <div
          ref={ref}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Product description"
          data-placeholder={
            placeholder ?? "Write the description, or paste it from Google Docs / Word…"
          }
          onInput={emit}
          onBlur={() => {
            saveSelection();
            emit();
          }}
          onKeyUp={() => {
            saveSelection();
            force();
          }}
          onMouseUp={() => {
            saveSelection();
            force();
          }}
          onPaste={onPaste}
          onDrop={onDrop}
          style={minHeight ? { minHeight } : undefined}
          className="rich-text min-h-[320px] max-h-[70vh] overflow-y-auto px-4 py-3 text-sm outline-none empty:before:pointer-events-none empty:before:text-muted-foreground empty:before:content-[attr(data-placeholder)]"
        />
      )}
      <p className="border-t border-border bg-muted/30 px-3 py-1.5 text-[11px] text-muted-foreground">
        Tip: copy from Google Docs / Word and paste — formatting and images are kept. Images are
        uploaded to the media library when you save.
      </p>
    </div>
  );
}
