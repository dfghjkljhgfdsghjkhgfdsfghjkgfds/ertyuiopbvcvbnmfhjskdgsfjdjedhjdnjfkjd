/**
 * RICH TEXT — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Renders the simple formatting admins use for policy pages into React
 * elements (never raw HTML, so pasted text can't inject scripts):
 *
 *   ## Heading   ### Sub-heading   - bullet   1. numbered   > note
 *   **bold**     [link text](/path or https://…)
 *
 * Placeholders like {store} are replaced from `vars`.
 */

import React from "react";
import { Link } from "@tanstack/react-router";
import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

type Block =
  { kind: "h2" | "h3" | "p" | "note"; text: string } | { kind: "ul" | "ol"; items: string[] };

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-");
}

function parse(source: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ kind: "p", text: para.join(" ") });
    para = [];
  };

  for (const raw of source.replace(/\r\n/g, "\n").split("\n")) {
    const line = raw.trim();
    const last = blocks[blocks.length - 1];
    let m: RegExpMatchArray | null;

    if (!line) {
      flush();
    } else if ((m = line.match(/^###\s+(.*)$/))) {
      flush();
      blocks.push({ kind: "h3", text: m[1] ?? "" });
    } else if ((m = line.match(/^##?\s+(.*)$/))) {
      flush();
      blocks.push({ kind: "h2", text: m[1] ?? "" });
    } else if ((m = line.match(/^[-*•]\s+(.*)$/))) {
      flush();
      if (last?.kind === "ul") last.items.push(m[1] ?? "");
      else blocks.push({ kind: "ul", items: [m[1] ?? ""] });
    } else if ((m = line.match(/^\d+[.)]\s+(.*)$/))) {
      flush();
      if (last?.kind === "ol") last.items.push(m[1] ?? "");
      else blocks.push({ kind: "ol", items: [m[1] ?? ""] });
    } else if ((m = line.match(/^>\s?(.*)$/))) {
      flush();
      if (last?.kind === "note") last.text += ` ${m[1] ?? ""}`;
      else blocks.push({ kind: "note", text: m[1] ?? "" });
    } else {
      para.push(line);
    }
  }
  flush();
  return blocks;
}

/** **bold** and [text](href) inside a line */
function inline(text: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] !== undefined) {
      out.push(
        <strong key={i++} className="font-semibold text-foreground">
          {m[1]}
        </strong>,
      );
    } else {
      const href = m[3] ?? "";
      const label = m[2];
      const cls = "font-medium text-primary underline-offset-2 hover:underline";
      if (href.startsWith("/")) {
        out.push(
          <Link key={i++} to={href} className={cls}>
            {label}
          </Link>,
        );
      } else if (/^(https?:|mailto:|tel:)/.test(href)) {
        out.push(
          <a
            key={i++}
            href={href}
            className={cls}
            {...(href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            {label}
          </a>,
        );
      } else {
        out.push(label);
      }
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function fillPlaceholders(text: string, vars: Record<string, string | null | undefined>) {
  return text.replace(/\{(\w+)\}/g, (all, key: string) => vars[key] || (key in vars ? "" : all));
}

/** Headings in the text, for a table of contents */
export function richTextHeadings(source: string): { id: string; text: string }[] {
  return parse(source)
    .filter((b): b is { kind: "h2"; text: string } => b.kind === "h2")
    .map((b) => ({ id: slugify(b.text), text: b.text }));
}

export function RichText({ source, className }: { source: string; className?: string }) {
  const blocks = React.useMemo(() => parse(source), [source]);

  return (
    <div className={cn("space-y-4 text-[15px] leading-7 text-slate-700", className)}>
      {blocks.map((b, i) => {
        switch (b.kind) {
          case "h2":
            return (
              <h2
                key={i}
                id={slugify(b.text)}
                className="scroll-mt-24 pt-4 text-xl font-bold tracking-tight text-foreground first:pt-0 md:text-2xl"
              >
                {inline(b.text)}
              </h2>
            );
          case "h3":
            return (
              <h3 key={i} className="pt-2 text-lg font-semibold text-foreground">
                {inline(b.text)}
              </h3>
            );
          case "ul":
            return (
              <ul key={i} className="list-disc space-y-1.5 pl-6 marker:text-primary">
                {b.items.map((item, j) => (
                  <li key={j}>{inline(item)}</li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol
                key={i}
                className="list-decimal space-y-1.5 pl-6 marker:font-semibold marker:text-primary"
              >
                {b.items.map((item, j) => (
                  <li key={j}>{inline(item)}</li>
                ))}
              </ol>
            );
          case "note":
            return (
              <div
                key={i}
                className="flex gap-3 rounded-xl border border-primary/20 bg-primary/5 p-4 text-slate-700"
              >
                <Info className="mt-1 size-4 shrink-0 text-primary" />
                <p>{inline(b.text)}</p>
              </div>
            );
          default:
            return <p key={i}>{inline(b.text)}</p>;
        }
      })}
    </div>
  );
}
