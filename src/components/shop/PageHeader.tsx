import { Link } from "@tanstack/react-router";
import { ArrowLeft, Menu } from "lucide-react";

export function PageHeader({ title }: { title: string }) {
  return (
    <header className="sticky top-0 z-30 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 bg-card px-4 py-3.5">
      <Link to="/" className="text-foreground" aria-label="Back">
        <ArrowLeft className="size-6" />
      </Link>
      <h1 className="truncate text-center text-lg font-extrabold">{title}</h1>
      <button
        type="button"
        aria-label="Menu"
        className="grid size-9 place-items-center rounded-full border border-border"
      >
        <Menu className="size-4" />
      </button>
    </header>
  );
}
