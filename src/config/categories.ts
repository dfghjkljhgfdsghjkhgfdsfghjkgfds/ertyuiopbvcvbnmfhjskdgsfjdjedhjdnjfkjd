/**
 * CATEGORY CONFIGURATION — LightMart (Lighting & Electrical)
 * ─────────────────────────────────────────────────────────────────────────────
 * To reuse this template for a different store, replace this file with your
 * own category tree. Components only depend on the exported types and the
 * `categories` array — nothing is hard-coded in UI files.
 *
 * STRUCTURE
 * ─────────────────────────────────────────────────────────────────────────────
 *   Category  (top-level nav item)
 *     └── SubCategory[]  (shown in hover dropdown / mobile expand)
 *
 * FIELDS
 * ─────────────────────────────────────────────────────────────────────────────
 *   slug        URL-safe identifier → /shop?cat=<slug>
 *   label       Display name
 *   icon        Key into the icon registry (CategoryIconKey)
 *   image       Optional image URL for visual category tiles (homepage grid)
 *   highlight   Flag for special treatment (e.g. sale/clearance — shown in red)
 *   navOrder    Sort order in the horizontal nav bar (lower = further left)
 *   subcategories  Child items → /shop?cat=<parent>&sub=<slug>
 *
 * ADDING A NEW CATEGORY
 * ─────────────────────────────────────────────────────────────────────────────
 *   1. Add an entry to the `categories` array below.
 *   2. Add the icon key to CategoryIconKey if using a new icon.
 *   3. Register the Lucide icon in the component that renders the icon registry
 *      (CategoryNavigation.tsx uses the iconRegistry map).
 *   4. No component files need to change for data-only additions.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

export type SubCategory = {
  /** URL-safe slug: /shop?cat=<parent>&sub=<slug> */
  slug: string;
  /** Display name */
  label: string;
  /** Optional image URL (used in mega-menu image tiles) */
  image?: string;
};

export type Category = {
  /** URL-safe slug: /shop?cat=<slug> */
  slug: string;
  /** Display name shown in nav and category tiles */
  label: string;
  /**
   * Icon key — maps to the iconRegistry in CategoryNavigation.tsx.
   * String type keeps data framework-agnostic.
   */
  icon: CategoryIconKey;
  /**
   * Optional category image URL.
   * Used in homepage category grid tiles and mega-menu headers.
   * When absent, the icon is used as the visual instead.
   */
  image?: string;
  /**
   * Highlight this category with a special colour/badge.
   * Use for sale, clearance, or featured categories.
   */
  highlight?: boolean;
  /**
   * Position in the horizontal nav bar (ascending order, left to right).
   * Categories without navOrder are appended at the end alphabetically.
   */
  navOrder?: number;
  subcategories: SubCategory[];
};

/**
 * All valid icon keys for LightMart categories.
 * Each key must be mapped to a Lucide icon in the iconRegistry inside
 * CategoryNavigation.tsx. TypeScript will error if an unmapped key is used.
 */
export type CategoryIconKey =
  | "lightbulb"         // LED bulbs
  | "lamp"              // floor lamps
  | "lamp-ceiling"      // ceiling lights, downlights, panels
  | "lamp-desk"         // pendant lights, table lamps
  | "lamp-wall-up"      // wall lights
  | "lamp-floor"        // floor lamps (alias)
  | "zap"               // electrical power
  | "sun"               // outdoor / solar / garden / street
  | "battery"           // batteries
  | "fan"               // fans
  | "cable"             // wiring / cable
  | "plug"              // electrical accessories / sockets
  | "shield"            // MCB, protection
  | "wrench"            // tools
  | "sparkles"          // chandeliers
  | "wifi"              // smart lights
  | "flashlight"        // outdoor / security lights
  | "party-popper"      // decorative lights
  | "tag";              // clearance

// ─── Category Data ────────────────────────────────────────────────────────────

/**
 * LightMart top-level categories with subcategories.
 *
 * navOrder controls the left-to-right sequence in the horizontal nav bar.
 * Lighting categories are listed first (1–9), then infrastructure (10–17),
 * then clearance (99).
 */
export const categories: Category[] = [

  // ── 1. Ceiling Lights ──────────────────────────────────────────────────────
  {
    slug:     "ceiling-lights",
    label:    "Ceiling Lights",
    icon:     "lamp-ceiling",
    navOrder: 1,
    subcategories: [
      { slug: "flush-mount",     label: "Flush Mount Lights" },
      { slug: "semi-flush",      label: "Semi-Flush Lights"  },
      { slug: "recessed-lights", label: "Recessed Lights"    },
      { slug: "ceiling-panels",  label: "Ceiling Panel Lights"},
      { slug: "oyster-lights",   label: "Oyster Lights"      },
    ],
  },

  // ── 2. Pendant Lights ──────────────────────────────────────────────────────
  {
    slug:     "pendant-lights",
    label:    "Pendant Lights",
    icon:     "lamp-desk",
    navOrder: 2,
    subcategories: [
      { slug: "single-pendant",   label: "Single Pendant"     },
      { slug: "cluster-pendant",  label: "Cluster Pendant"    },
      { slug: "linear-pendant",   label: "Linear Pendant"     },
      { slug: "mini-pendant",     label: "Mini Pendant"       },
      { slug: "industrial-pendant", label: "Industrial Style" },
    ],
  },

  // ── 3. Wall Lights ─────────────────────────────────────────────────────────
  {
    slug:     "wall-lights",
    label:    "Wall Lights",
    icon:     "lamp-wall-up",
    navOrder: 3,
    subcategories: [
      { slug: "wall-sconces",     label: "Wall Sconces"       },
      { slug: "picture-lights",   label: "Picture Lights"     },
      { slug: "wall-lanterns",    label: "Wall Lanterns"      },
      { slug: "bedside-wall",     label: "Bedside Wall Lights"},
      { slug: "bathroom-wall",    label: "Bathroom Lights"    },
    ],
  },

  // ── 4. Table Lamps ─────────────────────────────────────────────────────────
  {
    slug:     "table-lamps",
    label:    "Table Lamps",
    icon:     "lamp-desk",
    navOrder: 4,
    subcategories: [
      { slug: "bedside-lamps",    label: "Bedside Lamps"      },
      { slug: "desk-lamps",       label: "Desk Lamps"         },
      { slug: "study-lamps",      label: "Study Lamps"        },
      { slug: "touch-lamps",      label: "Touch Lamps"        },
      { slug: "usb-desk-lamps",   label: "USB Desk Lamps"     },
    ],
  },

  // ── 5. Floor Lamps ─────────────────────────────────────────────────────────
  {
    slug:     "floor-lamps",
    label:    "Floor Lamps",
    icon:     "lamp-floor",
    navOrder: 5,
    subcategories: [
      { slug: "arc-floor-lamps",      label: "Arc Floor Lamps"     },
      { slug: "torchiere-lamps",      label: "Torchiere Lamps"     },
      { slug: "tripod-floor-lamps",   label: "Tripod Floor Lamps"  },
      { slug: "reading-floor-lamps",  label: "Reading Floor Lamps" },
      { slug: "tree-floor-lamps",     label: "Tree Floor Lamps"    },
    ],
  },

  // ── 6. Chandeliers ─────────────────────────────────────────────────────────
  {
    slug:     "chandeliers",
    label:    "Chandeliers",
    icon:     "sparkles",
    navOrder: 6,
    subcategories: [
      { slug: "crystal-chandeliers",   label: "Crystal Chandeliers"  },
      { slug: "modern-chandeliers",    label: "Modern Chandeliers"   },
      { slug: "rustic-chandeliers",    label: "Rustic Chandeliers"   },
      { slug: "mini-chandeliers",      label: "Mini Chandeliers"     },
      { slug: "drum-chandeliers",      label: "Drum Chandeliers"     },
    ],
  },

  // ── 7. LED Lights ──────────────────────────────────────────────────────────
  {
    slug:     "led-lights",
    label:    "LED Lights",
    icon:     "lightbulb",
    navOrder: 7,
    subcategories: [
      { slug: "led-bulbs",          label: "LED Bulbs"           },
      { slug: "led-tubes",          label: "LED Tube Lights"     },
      { slug: "led-strips",         label: "LED Strip Lights"    },
      { slug: "led-downlights",     label: "LED Downlights"      },
      { slug: "led-panel-lights",   label: "LED Panel Lights"    },
      { slug: "led-battens",        label: "LED Battens"         },
    ],
  },

  // ── 8. Smart Lights ────────────────────────────────────────────────────────
  {
    slug:     "smart-lights",
    label:    "Smart Lights",
    icon:     "wifi",
    navOrder: 8,
    subcategories: [
      { slug: "smart-bulbs",        label: "Smart Bulbs"         },
      { slug: "smart-strips",       label: "Smart Strip Lights"  },
      { slug: "smart-switches",     label: "Smart Switches"      },
      { slug: "smart-dimmers",      label: "Smart Dimmers"       },
      { slug: "smart-controllers",  label: "Smart Controllers"   },
    ],
  },

  // ── 9. Outdoor Lights ──────────────────────────────────────────────────────
  {
    slug:     "outdoor-lights",
    label:    "Outdoor Lights",
    icon:     "flashlight",
    navOrder: 9,
    subcategories: [
      { slug: "outdoor-wall-lights",   label: "Outdoor Wall Lights"  },
      { slug: "outdoor-post-lights",   label: "Post & Bollard Lights"},
      { slug: "flood-lights",          label: "Flood Lights"         },
      { slug: "security-lights",       label: "Security Lights"      },
      { slug: "motion-sensor-lights",  label: "Motion Sensor Lights" },
    ],
  },

  // ── 10. Decorative Lights ──────────────────────────────────────────────────
  {
    slug:     "decorative-lights",
    label:    "Decorative Lights",
    icon:     "party-popper",
    navOrder: 10,
    subcategories: [
      { slug: "fairy-lights",          label: "Fairy Lights"         },
      { slug: "string-lights",         label: "String Lights"        },
      { slug: "neon-signs",            label: "Neon Signs"           },
      { slug: "festoon-lights",        label: "Festoon Lights"       },
      { slug: "candle-holders",        label: "Candle Holders"       },
    ],
  },

  // ── 11. Downlights ─────────────────────────────────────────────────────────
  {
    slug:     "downlights",
    label:    "Downlights",
    icon:     "lamp-ceiling",
    navOrder: 11,
    subcategories: [
      { slug: "fixed-downlights",     label: "Fixed Downlights"     },
      { slug: "adjustable-downlights",label: "Adjustable Downlights"},
      { slug: "fire-rated-downlights",label: "Fire Rated Downlights"},
      { slug: "ip65-downlights",      label: "IP65 Downlights"      },
    ],
  },

  // ── 12. Panel Lights ───────────────────────────────────────────────────────
  {
    slug:     "panel-lights",
    label:    "Panel Lights",
    icon:     "lamp-ceiling",
    navOrder: 12,
    subcategories: [
      { slug: "square-panels",         label: "Square Panel Lights"  },
      { slug: "round-panels",          label: "Round Panel Lights"   },
      { slug: "slim-panels",           label: "Slim Panel Lights"    },
      { slug: "surface-panels",        label: "Surface Mount Panels" },
    ],
  },

  // ── 13. Track Lights ───────────────────────────────────────────────────────
  {
    slug:     "track-lights",
    label:    "Track Lights",
    icon:     "lightbulb",
    navOrder: 13,
    subcategories: [
      { slug: "single-circuit-track",  label: "Single Circuit Track" },
      { slug: "track-spotlights",      label: "Track Spotlights"     },
      { slug: "track-pendants",        label: "Track Pendants"       },
      { slug: "flexible-track",        label: "Flexible Track"       },
    ],
  },

  // ── 14. Street Lights ──────────────────────────────────────────────────────
  {
    slug:     "street-lights",
    label:    "Street Lights",
    icon:     "sun",
    navOrder: 14,
    subcategories: [
      { slug: "solar-street-lights",   label: "Solar Street Lights"  },
      { slug: "led-street-lights",     label: "LED Street Lights"    },
      { slug: "high-mast-lights",      label: "High Mast Lights"     },
      { slug: "area-lights",           label: "Area Lights"          },
    ],
  },

  // ── 15. Garden Lights ──────────────────────────────────────────────────────
  {
    slug:     "garden-lights",
    label:    "Garden Lights",
    icon:     "sun",
    navOrder: 15,
    subcategories: [
      { slug: "garden-spike-lights",   label: "Spike / Path Lights"  },
      { slug: "solar-garden-lights",   label: "Solar Garden Lights"  },
      { slug: "garden-bollards",       label: "Garden Bollards"      },
      { slug: "underwater-lights",     label: "Underwater Lights"    },
      { slug: "lawn-lights",           label: "Lawn Lights"          },
    ],
  },

  // ── 16. Bulbs ──────────────────────────────────────────────────────────────
  {
    slug:     "bulbs",
    label:    "Bulbs",
    icon:     "lightbulb",
    navOrder: 16,
    subcategories: [
      { slug: "e27-bulbs",      label: "E27 Bulbs"          },
      { slug: "e14-bulbs",      label: "E14 Bulbs"          },
      { slug: "b22-bulbs",      label: "B22 Bulbs"          },
      { slug: "gu10-bulbs",     label: "GU10 Bulbs"         },
      { slug: "halogen-bulbs",  label: "Halogen Bulbs"      },
      { slug: "cfl-bulbs",      label: "CFL Bulbs"          },
      { slug: "globe-bulbs",    label: "Globe / Decorative" },
    ],
  },

  // ── 17. Fans ───────────────────────────────────────────────────────────────
  {
    slug:     "fans",
    label:    "Fans",
    icon:     "fan",
    navOrder: 17,
    subcategories: [
      { slug: "ceiling-fans",      label: "Ceiling Fans"       },
      { slug: "ceiling-fans-light",label: "Ceiling Fans + Light"},
      { slug: "table-fans",        label: "Table Fans"         },
      { slug: "wall-fans",         label: "Wall Fans"          },
      { slug: "exhaust-fans",      label: "Exhaust Fans"       },
      { slug: "pedestal-fans",     label: "Pedestal Fans"      },
      { slug: "tower-fans",        label: "Tower Fans"         },
    ],
  },

  // ── 18. Electrical Accessories ─────────────────────────────────────────────
  {
    slug:     "electrical-accessories",
    label:    "Electrical Accessories",
    icon:     "plug",
    navOrder: 18,
    subcategories: [
      { slug: "switches",           label: "Switches"              },
      { slug: "sockets-outlets",    label: "Sockets & Outlets"     },
      { slug: "extension-boards",   label: "Extension Boards"      },
      { slug: "wire-connectors",    label: "Wire Connectors"       },
      { slug: "cable-management",   label: "Cable Management"      },
      { slug: "conduit-fittings",   label: "Conduit & Fittings"    },
      { slug: "mcb-db",             label: "MCBs & DB Boxes"       },
      { slug: "electrical-tape",    label: "Electrical Tape"       },
    ],
  },

  // ── 99. Clearance Sale ─────────────────────────────────────────────────────
  {
    slug:      "clearance",
    label:     "Clearance Sale",
    icon:      "tag",
    navOrder:  99,
    highlight: true,
    subcategories: [],
  },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Categories sorted by navOrder (ascending), then label (alphabetical).
 * Use this when rendering the navigation bar.
 */
export const sortedCategories: Category[] = [...categories].sort((a, b) => {
  const ao = a.navOrder ?? 50;
  const bo = b.navOrder ?? 50;
  if (ao !== bo) return ao - bo;
  return a.label.localeCompare(b.label);
});

/**
 * Look up a category by slug.
 */
export function getCategoryBySlug(slug: string): Category | undefined {
  return categories.find((c) => c.slug === slug);
}

/**
 * Look up a subcategory by its slug across all categories.
 * Returns both the parent category and the subcategory.
 */
export function getSubCategoryBySlug(
  subSlug: string,
): { category: Category; sub: SubCategory } | undefined {
  for (const category of categories) {
    const sub = category.subcategories.find((s) => s.slug === subSlug);
    if (sub) return { category, sub };
  }
  return undefined;
}
