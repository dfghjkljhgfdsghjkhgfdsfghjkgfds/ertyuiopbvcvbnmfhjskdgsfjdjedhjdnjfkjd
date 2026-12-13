/**
 * LOCATION SEARCH HELPERS — ADS Wholesaler (client-safe, no I/O)
 * Name normalisation and ranking shared by the address dropdowns, the server
 * search endpoint and the import pipeline, so "Maitidevi", "Maiti Devi",
 * "maitidebi" and "मैतीदेवी" all find the same place.
 */

/** Words that describe the level, not the place ("Kirtipur Municipality" → "kirtipur"). */
const LEVEL_WORDS =
  /\b(sub[- ]?metropolitan|metropolitan|municipality|rural|city|gaunpalika|gaupalika|nagarpalika|upamahanagarpalika|mahanagarpalika|district|province|pradesh|tole|ward)\b/g;
const NE_LEVEL_WORDS =
  /(उपमहानगरपालिका|महानगरपालिका|नगरपालिका|नगरापालिका|गाउँपालिका|गाउंपालिका|जिल्ला|प्रदेश|टोल)/g;

// Character classes built from code points (combining marks can't sit in a regex literal)
const cp = (...codes: number[]) => String.fromCharCode(...codes);
/** Latin combining accents U+0300–U+036F */
const LATIN_ACCENTS = new RegExp(`[${cp(0x300)}-${cp(0x36f)}]`, "g");
/** Devanagari nukta, zero-width non-joiner / joiner */
const NUKTA_ZW = new RegExp(`[${cp(0x93c, 0x200c, 0x200d)}]`, "g");
/** Anything but a–z, 0–9 and the Devanagari block */
const NOT_NAME = new RegExp(`[^a-z0-9${cp(0x900)}-${cp(0x97f)}]+`, "g");
/** Candrabindu, anusvara, visarga, virama */
const NASAL_VIRAMA = new RegExp(`[${cp(0x901, 0x902, 0x903, 0x94d)}]`, "g");

/** Lower-case, accents removed, punctuation → single spaces. Devanagari kept. */
export function normalizeName(s: string): string {
  return s
    .normalize("NFKD")
    .replace(LATIN_ACCENTS, "")
    .normalize("NFC")
    .toLowerCase()
    .replace(NUKTA_ZW, "")
    .replace(NOT_NAME, " ")
    .trim();
}

/**
 * Spelling-tolerant key: no spaces, level words dropped and common
 * transliteration variants folded (aa/a, ee/i, w/v/b, sh/s, ph/f…). Devanagari
 * vowel-length and nasal variants are folded too.
 */
export function looseKey(s: string): string {
  let t = normalizeName(s).replace(LEVEL_WORDS, " ").replace(NE_LEVEL_WORDS, " ");
  t = t
    .replace(/chh/g, "ch")
    .replace(/([kgcjtdpb])h/g, "$1")
    .replace(/sh/g, "s")
    .replace(/ph/g, "f")
    .replace(/[wv]/g, "b")
    .replace(/ee|ii/g, "i")
    .replace(/oo|uu/g, "u")
    .replace(/aa/g, "a")
    .replace(/ou|au/g, "o")
    .replace(/y/g, "i")
    .replace(/z/g, "j");
  // Devanagari folding
  t = t
    .replace(NASAL_VIRAMA, "")
    .replace(/ी/g, "ि")
    .replace(/ू/g, "ु")
    .replace(/ै/g, "े")
    .replace(/ौ/g, "ो")
    .replace(/व/g, "ब")
    .replace(/[शष]/g, "स") // श ष → स
    .replace(/[ङञणन]/g, "न") // ङ ञ ण न → न
    .replace(/ई/g, "इ")
    .replace(/ऊ/g, "उ");
  return t.replace(/\s+/g, "");
}

/** 0…1 similarity of two strings (1 − Levenshtein distance / longer length). */
export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  if (!a || !b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j]! + 1,
        cur[j - 1]! + 1,
        prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return 1 - prev[b.length]! / Math.max(a.length, b.length);
}

/** Text stored for searching: every name variant, normalised. */
export function buildSearchText(names: (string | null | undefined)[]): string {
  const parts = new Set<string>();
  for (const n of names) {
    if (!n?.trim()) continue;
    parts.add(normalizeName(n));
    parts.add(looseKey(n));
  }
  return [...parts].filter(Boolean).join(" | ");
}

/**
 * How well `query` matches a record with these names (0 = no match).
 * exact > starts-with > word starts-with > contains; loose (spelling) matches
 * count slightly less than exact-spelling ones.
 */
export function matchScore(query: string, names: (string | null | undefined)[]): number {
  return scorePrepared(normalizeName(query), looseKey(query), prepareNames(names));
}

/** Pre-normalised names, for scoring many records against one query quickly. */
export type PreparedNames = { n: string; l: string }[];

export function prepareNames(names: (string | null | undefined)[]): PreparedNames {
  const out: PreparedNames = [];
  for (const name of names)
    if (name?.trim()) out.push({ n: normalizeName(name), l: looseKey(name) });
  return out;
}

/** matchScore() for pre-normalised names (`q` / `qLoose` from normalizeName / looseKey). */
export function scorePrepared(q: string, qLoose: string, names: PreparedNames): number {
  if (!q) return 0;
  let best = 0;
  for (const { n: name, l: loose } of names) {
    let s = 0;
    if (name === q) s = 100;
    else if (qLoose && loose === qLoose) s = 92;
    else if (name.startsWith(q)) s = 80;
    else if (qLoose && loose.startsWith(qLoose)) s = 72;
    else if (name.split(" ").some((w) => w.startsWith(q))) s = 64;
    else if (q.length >= 3 && name.includes(q)) s = 48;
    else if (qLoose.length >= 3 && loose.includes(qLoose)) s = 40;
    else {
      // "Damhi Madai" → still finds "Damhi": one typed word (4+ letters) matches a word of the name
      const words = name.split(" ");
      const wordsLoose = words.map(looseKey);
      const hit = q
        .split(" ")
        .filter((w) => w.length >= 4)
        .some((w) => words.includes(w) || wordsLoose.includes(looseKey(w)));
      if (hit) s = 30;
    }
    if (s > best) best = s;
  }
  return best;
}

export type LocalityType =
  | "neighbourhood"
  | "suburb"
  | "village"
  | "hamlet"
  | "locality"
  | "town"
  | "city"
  | "tole"
  | "settlement"
  | "other";

export const LOCALITY_TYPE_LABEL: Record<LocalityType, string> = {
  neighbourhood: "Neighbourhood",
  suburb: "Suburb",
  village: "Village",
  hamlet: "Hamlet / settlement",
  locality: "Locality",
  town: "Town",
  city: "City",
  tole: "Tole",
  settlement: "Settlement",
  other: "Place",
};

export const LOCAL_LEVEL_TYPE_LABEL: Record<string, string> = {
  metropolitan: "Metropolitan City",
  sub_metropolitan: "Sub-Metropolitan City",
  municipality: "Municipality",
  rural_municipality: "Rural Municipality",
  area: "Area",
};

/** One search hit (locality or local level) with the parents needed to tell same-name places apart. */
export type AddressSearchHit = {
  kind: "locality" | "local_level";
  id: string;
  name: string;
  nameNe: string | null;
  type: string;
  provinceId: string;
  districtId: string;
  areaId: string | null;
  wardNumber: number | null;
  /** "Ward 2, Kathmandu Metropolitan City, Kathmandu, Bagmati" */
  parentLabel: string;
  verification: string;
  source: string;
};
