// ─── Box Builder seed defaults ────────────────────────────────────────────────
// Applied to fresh databases only; owner edits are never overwritten afterwards.

import type { BoxSize } from "./box-types";

export const BOX_DEFAULT_DELIVERY_TIERS: [number, number][] = [
  [0.5, 110],
  [1.5, 130],
  [2, 170],
  [3, 195],
  [4, 220],
  [5, 245],
  [6, 270],
  [8, 320],
  [10, 370],
  [12, 420],
  [999999, 460],
];

export const BOX_DEFAULT_PACKAGES: {
  key: string;
  nameBn: string;
  descBn: string;
  icon: string;
  chambers: number;
  sizes: BoxSize[];
  sortOrder: number;
}[] = [
  {
    key: "paper",
    nameBn: "সাধারণ ব্যাগ",
    descBn: "হালকা ও সহজ — রোজ খাওয়ার জন্য",
    icon: "paper",
    chambers: 0,
    sizes: [
      { kg: 1, price: 0 },
      { kg: 2, price: 0 },
      { kg: 3, price: 0 },
      { kg: 4, price: 0 },
      { kg: 5, price: 0 },
    ],
    sortOrder: 1,
  },
  {
    key: "carton",
    nameBn: "কার্টন",
    descBn: "উপহার দেওয়ার কার্টন বক্স",
    icon: "carton",
    chambers: 0,
    sizes: [
      { kg: 3, price: 0 },
      { kg: 5, price: 0 },
    ],
    sortOrder: 2,
  },
  {
    key: "plastic",
    nameBn: "প্লাস্টিক বক্স",
    descBn: "৪টি চেম্বার · প্রতিটিতে ২৫০ গ্রাম",
    icon: "plastic",
    chambers: 4,
    sizes: [{ kg: 1, price: 0 }],
    sortOrder: 3,
  },
];

export const BOX_DEFAULT_DATES: {
  nameBn: string;
  originBn: string;
  pricePerKg: number;
  color: string;
  descBn: string;
  sortOrder: number;
}[] = [
  {
    nameBn: "আজওয়া",
    originBn: "মদিনা",
    pricePerKg: 1600,
    color: "#382215",
    descBn: "মদিনার সবচেয়ে বিখ্যাত খেজুর। সূর্যে পাকা গাঢ় কালো ত্বক, নরম ও অতি মিষ্টি — উপহারের সেরা পছন্দ।",
    sortOrder: 1,
  },
  {
    nameBn: "মাবরুম",
    originBn: "সৌদি আরব",
    pricePerKg: 1050,
    color: "#42271b",
    descBn: "সৌদি আরবের সরু-লম্বা খেজুর। চিবাতে দারুণ, স্বাদে হালকা ক্যারামেল ভাব।",
    sortOrder: 2,
  },
  {
    nameBn: "মারিয়াম",
    originBn: "ইরান",
    pricePerKg: 950,
    color: "#5d3319",
    descBn: "ইরানি খেজুর — মাখনের মতো নরম ও মধুর স্বাদ। সুন্দর আকৃতির জন্য উপহারে খুব জনপ্রিয়।",
    sortOrder: 3,
  },
  {
    nameBn: "সাফাউই",
    originBn: "মদিনা",
    pricePerKg: 900,
    color: "#4a2a18",
    descBn: "মদিনার কালো-কালচে রসালো খেজুর। চিবাতে নরম, স্বাদে ঘন মিষ্টি — প্রতিদিন খাওয়ার জন্য দারুণ।",
    sortOrder: 4,
  },
  {
    nameBn: "কালমি",
    originBn: "ইরাক",
    pricePerKg: 850,
    color: "#6e3f1f",
    descBn: "লম্বাটে ও পরিপাটি খেজুর, মাঝারি মিষ্টি ও হালকা খসখসে ভাব। রোজ খাওয়ার জন্য সাশ্রয়ী পছন্দ।",
    sortOrder: 5,
  },
  {
    nameBn: "সুগাই",
    originBn: "সৌদি আরব",
    pricePerKg: 850,
    color: "#8a5a28",
    descBn: "সোনালি-বাদামি খেজুর — এক পাশ নরম, এক পাশ খসখসে। মাঝারি মিষ্টি, রোজ খাওয়ার জনপ্রিয় পছন্দ।",
    sortOrder: 6,
  },
  {
    nameBn: "মুজাফাতি",
    originBn: "ইরান",
    pricePerKg: 700,
    color: "#8a4d26",
    descBn: "ইরানের বম অঞ্চলের খেজুর — খুব নরম, রসালো ও মিষ্টি। সবার কাছে প্রিয়।",
    sortOrder: 7,
  },
  {
    nameBn: "জাহিদি",
    originBn: "ইরাক",
    pricePerKg: 350,
    color: "#b98a4a",
    descBn: "গোল ও সোনালি, কম মিষ্টি ও হালকা শক্ত — সাশ্রয়ী খেজুর। নাস্তা ও দৈনন্দিন খাওয়ার জন্য ভালো।",
    sortOrder: 8,
  },
];

export const BOX_DEFAULT_RIBBONS: {
  nameBn: string;
  color: string;
  price: number;
  sortOrder: number;
}[] = [
  { nameBn: "সোনালি রিবন", color: "#c9972b", price: 0, sortOrder: 1 },
  { nameBn: "লাল রিবন", color: "#c0392b", price: 0, sortOrder: 2 },
  { nameBn: "সবুজ রিবন", color: "#1e7a4d", price: 0, sortOrder: 3 },
];
