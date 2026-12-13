/**
 * NEPAL LOCATIONS — ADS Wholesaler (CLIENT-SAFE)
 * Reference data for the Province → District → Municipality dropdowns.
 * Used as the fallback when the DB has no rows, and by scripts/db/seed-locations.ts
 * to fill the location_* tables. Admins can edit the live data in Admin → Address Data.
 */

export type NepalAreaType =
  | "metropolitan"
  | "sub_metropolitan"
  | "municipality"
  | "rural_municipality"
  | "area";

export type NepalLocationTree = {
  provinces: { id: string; name: string; code: string | null; sortOrder: number }[];
  districts: { id: string; provinceId: string; name: string; sortOrder: number }[];
  areas: { id: string; districtId: string; name: string; type: NepalAreaType; sortOrder: number }[];
};

/** Shown first in the province dropdown */
export const PRIORITY_PROVINCE_ID = "bagmati";
/** Shown first (in this order) in their province's district dropdown */
export const PRIORITY_DISTRICT_IDS = ["kathmandu", "lalitpur", "bhaktapur"];

const provinceGroups = [
  [
    "koshi",
    "Koshi",
    [
      "Bhojpur",
      "Dhankuta",
      "Ilam",
      "Jhapa",
      "Khotang",
      "Morang",
      "Okhaldhunga",
      "Panchthar",
      "Sankhuwasabha",
      "Solukhumbu",
      "Sunsari",
      "Taplejung",
      "Terhathum",
      "Udayapur",
    ],
  ],
  [
    "madhesh",
    "Madhesh",
    ["Bara", "Dhanusha", "Mahottari", "Parsa", "Rautahat", "Saptari", "Sarlahi", "Siraha"],
  ],
  [
    "bagmati",
    "Bagmati",
    [
      "Bhaktapur",
      "Chitwan",
      "Dhading",
      "Dolakha",
      "Kathmandu",
      "Kavrepalanchok",
      "Lalitpur",
      "Makwanpur",
      "Nuwakot",
      "Ramechhap",
      "Rasuwa",
      "Sindhuli",
      "Sindhupalchok",
    ],
  ],
  [
    "gandaki",
    "Gandaki",
    [
      "Baglung",
      "Gorkha",
      "Kaski",
      "Lamjung",
      "Manang",
      "Mustang",
      "Myagdi",
      "Nawalpur (Nawalparasi East)",
      "Parbat",
      "Syangja",
      "Tanahun",
    ],
  ],
  [
    "lumbini",
    "Lumbini",
    [
      "Arghakhanchi",
      "Banke",
      "Bardiya",
      "Dang",
      "Gulmi",
      "Kapilvastu",
      "Palpa",
      "Parasi (Nawalparasi West)",
      "Pyuthan",
      "Rolpa",
      "Rukum East",
      "Rupandehi",
    ],
  ],
  [
    "karnali",
    "Karnali",
    [
      "Dailekh",
      "Dolpa",
      "Humla",
      "Jajarkot",
      "Jumla",
      "Kalikot",
      "Mugu",
      "Rukum West",
      "Salyan",
      "Surkhet",
    ],
  ],
  [
    "sudurpashchim",
    "Sudurpashchim",
    [
      "Achham",
      "Baitadi",
      "Bajhang",
      "Bajura",
      "Dadeldhura",
      "Darchula",
      "Doti",
      "Kailali",
      "Kanchanpur",
    ],
  ],
] as const;

const toId = (name: string) => name.toLowerCase().replace(/\s+/g, "-");

const AREAS: { districtId: string; name: string; type: NepalAreaType }[] = [
  { districtId: "kathmandu", name: "Kathmandu Metropolitan City", type: "metropolitan" },
  { districtId: "kathmandu", name: "Kirtipur", type: "municipality" },
  { districtId: "kathmandu", name: "Budhanilkantha", type: "municipality" },
  { districtId: "kathmandu", name: "Tokha", type: "municipality" },
  { districtId: "kathmandu", name: "Tarakeshwar", type: "municipality" },
  { districtId: "kathmandu", name: "Nagarjun", type: "municipality" },
  { districtId: "kathmandu", name: "Chandragiri", type: "municipality" },
  { districtId: "kathmandu", name: "Gokarneshwar", type: "municipality" },
  { districtId: "kathmandu", name: "Kageshwori Manohara", type: "municipality" },
  { districtId: "kathmandu", name: "Shankharapur", type: "municipality" },
  { districtId: "kathmandu", name: "Dakshinkali", type: "municipality" },
  { districtId: "lalitpur", name: "Lalitpur Metropolitan City", type: "metropolitan" },
  { districtId: "lalitpur", name: "Mahalaxmi", type: "municipality" },
  { districtId: "lalitpur", name: "Godawari", type: "municipality" },
  { districtId: "lalitpur", name: "Konjyosom", type: "rural_municipality" },
  { districtId: "lalitpur", name: "Bagmati", type: "rural_municipality" },
  { districtId: "lalitpur", name: "Mahankal", type: "rural_municipality" },
  { districtId: "bhaktapur", name: "Bhaktapur", type: "municipality" },
  { districtId: "bhaktapur", name: "Madhyapur Thimi", type: "municipality" },
  { districtId: "bhaktapur", name: "Changunarayan", type: "municipality" },
  { districtId: "bhaktapur", name: "Suryabinayak", type: "municipality" },
  { districtId: "kaski", name: "Pokhara Metropolitan City", type: "metropolitan" },
  { districtId: "chitwan", name: "Bharatpur Metropolitan City", type: "metropolitan" },
];

export const NEPAL_LOCATIONS: NepalLocationTree = {
  provinces: provinceGroups.map(([id, name], index) => ({
    id,
    name,
    code: "P" + (index + 1),
    // Bagmati first, then the official order
    sortOrder: id === PRIORITY_PROVINCE_ID ? 0 : index + 1,
  })),
  districts: provinceGroups.flatMap(([provinceId, , names]) =>
    names.map((name) => {
      const id = toId(name);
      const priority = PRIORITY_DISTRICT_IDS.indexOf(id);
      return { id, provinceId, name, sortOrder: priority >= 0 ? priority : 100 };
    }),
  ),
  areas: AREAS.map((a, i) => ({ ...a, id: `${a.districtId}--${toId(a.name)}`, sortOrder: i })),
};
