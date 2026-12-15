// ─── Box Builder seed defaults ────────────────────────────────────────────────
// Applied to fresh databases only; owner edits are never overwritten afterwards.
// Date varieties are NOT seeded here — boxes are filled from the product
// catalog managed in the admin panel.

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
