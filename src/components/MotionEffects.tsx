/**
 * MotionEffects — scroll-reveal animations for the storefront.
 * After each page change it finds the page's sections (and the cards inside
 * grids) that are below the fold, fades them in as they scroll into view, and
 * staggers cards one after another. Pure DOM — no markup changes — and it does
 * nothing for visitors who prefer reduced motion.
 */
import * as React from "react";
import { useLocation } from "@tanstack/react-router";

const SKIP = "header, footer, nav, [role='dialog'], [data-no-reveal], .brands-marquee, [aria-hidden='true']";

export function MotionEffects() {
  const { pathname } = useLocation();

  React.useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!("IntersectionObserver" in window)) return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          e.target.classList.add("reveal-in");
          io.unobserve(e.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    const tracked: Element[] = [];

    const hide = (el: Element, cls: string, delay = 0) => {
      const r = el.getBoundingClientRect();
      // Already on screen (or above it): leave visible, no flash on load
      if (r.top < window.innerHeight * 0.92 || r.height < 24) return;
      (el as HTMLElement).style.setProperty("--reveal-delay", `${delay}ms`);
      el.classList.add(cls);
      tracked.push(el);
      io.observe(el);
    };

    // Wait a beat so lazy page content has mounted
    const t = window.setTimeout(() => {
      const sections = Array.from(document.querySelectorAll("section")).filter((s) => !s.closest(SKIP));
      for (const s of sections) {
        hide(s, "reveal");
        // Cards inside a grid get a left-to-right stagger
        const grid = s.querySelector(":scope .grid");
        if (grid && !s.classList.contains("reveal")) {
          Array.from(grid.children)
            .slice(0, 12)
            .forEach((c, i) => hide(c, "reveal-child", i * 70));
        }
      }
    }, 120);

    return () => {
      window.clearTimeout(t);
      io.disconnect();
      // Leave nothing hidden if we get torn down mid-way
      for (const el of tracked) el.classList.remove("reveal", "reveal-child");
    };
  }, [pathname]);

  return null;
}
