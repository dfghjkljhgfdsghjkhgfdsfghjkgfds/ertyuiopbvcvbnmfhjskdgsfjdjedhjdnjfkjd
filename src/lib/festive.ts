/**
 * FESTIVE THEME UTILITIES — ADS Wholesaler
 * ─────────────────────────────────────────────────────────────────────────────
 * Nepal-focused Dashain & Chhath Puja theme
 *
 * Colors:
 *  - Dashain: Saffron (#FF6B35), Deep Red (#C41E3A), Gold (#FFD700), Cream
 *  - Chhath: Sunrise Orange (#FF8C42), Golden (#F4A460), Deep Red, Cream
 *  - Both: Warm earth tones, elegant accents
 */

export const FESTIVE_COLORS = {
  dashain: {
    primary: "from-orange-500 to-red-600", // Saffron to deep red
    accent: "bg-yellow-400", // Marigold gold
    light: "bg-orange-100",
    dark: "bg-red-700",
    text: "text-orange-900",
  },
  chhath: {
    primary: "from-amber-400 to-orange-500", // Sunrise to warm orange
    accent: "bg-yellow-500", // Golden
    light: "bg-amber-100",
    dark: "bg-orange-700",
    text: "text-amber-900",
  },
};

export const FESTIVE_MESSAGES = {
  dashain: [
    "🎊 Dashain Special Offers — Shop Your Favorites",
    "✨ Celebrate with Amazing Deals",
    "🪷 Festive Savings on Premium Products",
  ],
  chhath: [
    "🌅 Chhath Puja Collection — Explore Festive Deals",
    "🙏 Celebrate Tradition with Special Offers",
    "💛 Golden Moments, Greater Savings",
  ],
};

// Determine which festival is currently active
export function getCurrentFestival(): "dashain" | "chhath" {
  const month = new Date().getMonth(); // 0-11
  // Dashain: September-October (8-9)
  // Chhath: October-November (9-10)

  // For demo: assume Dashain in Oct, Chhath in Nov
  if (month === 9) return "dashain"; // October
  if (month === 10) return "chhath"; // November
  return "dashain"; // Default
}

export function getFestiveTheme(festival: "dashain" | "chhath") {
  return FESTIVE_COLORS[festival];
}

// Utility to apply festive corner badge
export const FESTIVE_BADGE_STYLES = {
  dashain:
    "absolute top-2 right-2 z-10 bg-gradient-to-br from-orange-400 to-red-500 text-white px-2 py-1 rounded text-xs font-bold shadow-lg",
  chhath:
    "absolute top-2 right-2 z-10 bg-gradient-to-br from-amber-400 to-orange-500 text-white px-2 py-1 rounded text-xs font-bold shadow-lg",
};
