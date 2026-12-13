import { dealTiles } from "@/config/banners";
import { cn } from "@/lib/utils";

/**
 * "All your essentials, find them here!" — category tiles on soft pastel
 * backgrounds with a curved white base holding the label.
 * Edit the list in config/banners.ts (dealTiles).
 */

// Soft pastel backgrounds, cycled across the tiles
const TINTS = [
  "bg-[#EEF4E6]", // sage
  "bg-[#F6F1E1]", // cream
  "bg-[#F5E9EC]", // blush
  "bg-[#F3EEE6]", // sand
  "bg-[#E8F0F5]", // mist blue
  "bg-[#EFEAF4]", // lavender
];

export function DealTiles({ className }: { className?: string }) {
  return (
    <section
      aria-labelledby="deal-tiles-title"
      className={cn("rounded-2xl bg-white px-3 py-8 md:px-6 md:py-12", className)}
    >
      <h2 id="deal-tiles-title" className="px-1 text-left leading-[1.15] text-[#111] md:px-0">
        <span className="block text-base font-light tracking-tight sm:text-lg md:text-xl">
          All your essentials,
        </span>
        <span className="mt-0.5 block text-xl font-extrabold tracking-tight sm:text-2xl md:text-3xl">
          find them here!
        </span>
      </h2>

      <ul className="mx-auto mt-8 grid max-w-6xl grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3 md:mt-10 md:gap-5 lg:grid-cols-4 xl:grid-cols-6">
        {dealTiles.map((t, i) => (
          <li key={t.label}>
            <a
              href={t.href}
              className={cn(
                "group relative flex aspect-[4/5] flex-col overflow-hidden rounded-2xl md:rounded-[22px] transition-shadow duration-300 hover:shadow-[0_10px_30px_-12px_rgba(0,0,0,0.25)]",
                TINTS[i % TINTS.length],
              )}
            >
              {/* product photo */}
              <span className="flex flex-1 items-center justify-center px-[14%] pt-[12%] pb-[22%]">
                <img
                  src={t.image}
                  alt=""
                  loading="lazy"
                  className="aspect-square w-full rounded-full object-cover shadow-[0_8px_18px_-6px_rgba(0,0,0,0.35)] ring-4 ring-white transition-transform duration-300 group-hover:scale-[1.05]"
                />
              </span>

              {/* curved white base + label */}
              <span
                aria-hidden
                className="absolute inset-x-[-12%] bottom-0 h-[34%] rounded-t-[50%] bg-white"
              />
              <span className="absolute inset-x-0 bottom-0 flex h-[26%] items-center justify-center px-1 text-center text-sm font-medium leading-tight text-[#111] sm:text-[15px] md:text-base">
                {t.label}
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
