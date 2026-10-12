/**
 * ALL CATEGORIES — Battery Mandu (/categories)
 * The "Category" tab of the mobile bottom nav: searchable grid of round
 * category tiles (photo, or the category icon). Tapping one opens its products.
 */

import * as React from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { ChevronLeft, Mic, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { imgUrl } from "@/lib/image-url";
import { storeConfig } from "@/config/store";
import { useCatalog } from "@/providers/StoreProvider";
import { CategoryIcon, resolveCategoryIcon } from "@/components/category/CategoryIcon";

export const Route = createFileRoute("/categories")({
  head: () => ({
    meta: [
      { title: `All Categories — ${storeConfig.name}` },
      { name: "description", content: `Browse every category at ${storeConfig.name}.` },
    ],
  }),
  component: CategoriesPage,
});

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function getSpeech(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function CategoriesPage() {
  const { categories } = useCatalog();
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [listening, setListening] = React.useState(false);
  const [canSpeak, setCanSpeak] = React.useState(false);
  const recRef = React.useRef<SpeechRecognitionLike | null>(null);
  React.useEffect(() => setCanSpeak(!!getSpeech()), []);

  const needle = q.trim().toLowerCase();
  const shown = needle
    ? categories.filter(
        (c) =>
          c.label.toLowerCase().includes(needle) ||
          c.subcategories.some((s) => s.label.toLowerCase().includes(needle)),
      )
    : categories;

  const speak = () => {
    const Speech = getSpeech();
    if (!Speech) return;
    if (listening) {
      recRef.current?.stop();
      return;
    }
    const rec = new Speech();
    rec.lang = "en-IN";
    rec.interimResults = false;
    rec.onresult = (e) => setQ(e.results[0]?.[0]?.transcript ?? "");
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  };

  return (
    <div className="mx-auto max-w-3xl px-4 pb-28 pt-4 md:pb-16 md:pt-8">
      {/* Header */}
      <div className="relative mb-5 flex items-center justify-center">
        <button
          type="button"
          onClick={() => router.history.back()}
          aria-label="Go back"
          className="absolute left-0 grid size-11 place-items-center rounded-full bg-primary/10 text-primary transition hover:bg-primary/15"
        >
          <ChevronLeft className="size-5" />
        </button>
        <h1 className="text-xl font-bold text-foreground md:text-2xl">All Categories</h1>
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={listening ? "Listening…" : "Search categories…"}
          aria-label="Search categories"
          className="w-full rounded-full border border-transparent bg-primary/[0.07] py-3.5 pl-12 pr-12 text-sm outline-none transition placeholder:text-muted-foreground focus:border-primary/30 focus:bg-background focus:ring-2 focus:ring-primary/20 [&::-webkit-search-cancel-button]:hidden"
        />
        {q ? (
          <button
            type="button"
            onClick={() => setQ("")}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted-foreground hover:bg-muted"
          >
            <X className="size-4" />
          </button>
        ) : (
          canSpeak && (
            <button
              type="button"
              onClick={speak}
              aria-label={listening ? "Stop voice search" : "Search by voice"}
              className={cn(
                "absolute right-3 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full transition",
                listening
                  ? "animate-pulse bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              <Mic className="size-4" />
            </button>
          )
        )}
      </div>

      {/* Grid */}
      {shown.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          {categories.length === 0 ? "No categories yet." : `No category matches “${q}”.`}
        </p>
      ) : (
        <ul className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 md:grid-cols-5">
          {shown.map((c) => (
            <li key={c.id}>
              <Link
                to="/shop"
                search={{ cat: c.slug }}
                className="group flex flex-col items-center gap-2 text-center"
              >
                <span className="grid aspect-square w-[86%] max-w-28 place-items-center overflow-hidden rounded-full bg-[#F1F2F4] transition duration-200 group-hover:scale-105 group-hover:shadow-md group-active:scale-95">
                  {c.image ? (
                    <img
                      src={imgUrl(c.image, 220)}
                      alt=""
                      loading="lazy"
                      className="size-[78%] object-contain mix-blend-multiply"
                    />
                  ) : (
                    <CategoryIcon
                      icon={resolveCategoryIcon(c)}
                      className="size-[52%] text-primary"
                    />
                  )}
                </span>
                <span className="line-clamp-2 text-[13px] font-semibold leading-tight text-foreground group-hover:text-primary sm:text-sm">
                  {c.label}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
