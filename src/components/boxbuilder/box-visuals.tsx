"use client";

// ─── Box Builder visuals — ported from the approved HTML concept ─────────────
// Package line-art icons and the live SVG box preview (layers by color,
// chambers grid, ribbon overlay). All shapes match the concept 1:1.

import { fruitSwatch, weightLabelBn } from "@/lib/box-types";
import { toBn } from "@/lib/bn";

export function PackageIcon({ icon, className }: { icon: string; className?: string }) {
  if (icon === "carton") {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <rect x="6" y="14" width="52" height="11" rx="4" fill="#ead9b6" stroke="#a5713d" strokeWidth="2" />
        <rect x="10" y="25" width="44" height="33" rx="3" fill="#f8f0de" stroke="#a5713d" strokeWidth="2.5" />
        <line x1="32" y1="25" x2="32" y2="58" stroke="#c9972b" strokeWidth="4" opacity=".35" />
      </svg>
    );
  }
  if (icon === "plastic") {
    return (
      <svg viewBox="0 0 64 64" className={className} aria-hidden>
        <rect x="10" y="7" width="44" height="9" rx="4.5" fill="#e3d6c2" stroke="#b59b7d" strokeWidth="2" />
        <rect x="12" y="16" width="40" height="42" rx="8" fill="#fdfaf2" stroke="#b59b7d" strokeWidth="2.5" />
        <line x1="22" y1="26" x2="30" y2="26" stroke="#b59b7d" strokeWidth="2" opacity=".5" />
        <line x1="34" y1="26" x2="42" y2="26" stroke="#b59b7d" strokeWidth="2" opacity=".5" />
        <line x1="22" y1="36" x2="30" y2="36" stroke="#b59b7d" strokeWidth="2" opacity=".5" />
        <line x1="34" y1="36" x2="42" y2="36" stroke="#b59b7d" strokeWidth="2" opacity=".5" />
      </svg>
    );
  }
  // paper bag (default)
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M18,8 L46,8 L44,17 L20,17 Z" fill="#ead9b6" stroke="#a5713d" strokeWidth="2" />
      <path d="M20,17 L44,17 L50,54 Q51,58 46,58 L18,58 Q13,58 14,54 Z" fill="#f8f0de" stroke="#a5713d" strokeWidth="2.5" />
    </svg>
  );
}

type PreviewProps = {
  icon: string;
  sizeKg: number | null;
  mix: Record<string, number>;
  chambers: (string | null)[];
  ribbonColor: string; // "" = none
  stepKg: number;
  nameOf: (id: string) => string;
  colorOf: (id: string) => string;
};

/** Geometry per container type, straight from the concept. */
const GEO: Record<string, { clip: string; bottom: number; top: number; outline: React.ReactNode; tape?: React.ReactNode }> = {
  paper: {
    clip: "M66,44 L154,44 L164,148 L56,148 Z",
    bottom: 148,
    top: 44,
    outline: (
      <>
        <path d="M56,22 L164,22 L160,36 L60,36 Z" fill="#ead9b6" stroke="#a5713d" strokeWidth="2.5" />
        <path d="M60,36 L160,36 L171,148 Q172,156 164,156 L56,156 Q48,156 49,148 Z" fill="#f8f0de" stroke="#a5713d" strokeWidth="3" />
      </>
    ),
  },
  carton: {
    clip: "M47,45 L173,45 L173,139 L47,139 Z",
    bottom: 139,
    top: 45,
    tape: <line x1="110" y1="44" x2="110" y2="140" stroke="#c9972b" strokeWidth="5" opacity=".25" />,
    outline: (
      <>
        <rect x="38" y="30" width="144" height="14" rx="7" fill="#ead9b6" stroke="#a5713d" strokeWidth="2.5" />
        <rect x="46" y="44" width="128" height="96" rx="5" fill="#f8f0de" stroke="#a5713d" strokeWidth="3" />
      </>
    ),
  },
  plastic: {
    clip: "M55,44 L165,44 L165,144 L55,144 Z",
    bottom: 144,
    top: 44,
    outline: (
      <>
        <rect x="42" y="22" width="136" height="14" rx="7" fill="#e3d6c2" stroke="#b59b7d" strokeWidth="2.5" />
        <rect x="48" y="36" width="124" height="114" rx="12" fill="#fdfaf2" stroke="#b59b7d" strokeWidth="3" />
        <line x1="58" y1="50" x2="58" y2="138" stroke="#ffffff" strokeWidth="5" opacity=".6" />
      </>
    ),
  },
};

export function BoxPreview({ icon, sizeKg, mix, chambers, ribbonColor, stepKg, nameOf, colorOf }: PreviewProps) {
  const noBox = sizeKg === null;

  if (noBox) {
    return (
      <svg viewBox="0 0 220 170" className="mx-auto h-auto w-full max-w-[240px]" aria-hidden>
        <rect x="50" y="36" width="120" height="112" rx="12" fill="#faf4e6" stroke="#c9b592" strokeWidth="2.5" strokeDasharray="7 6" />
        <rect x="44" y="24" width="132" height="13" rx="6.5" fill="#f2e8d2" stroke="#c9b592" strokeWidth="2" strokeDasharray="6 5" />
        <text x="110" y="98" textAnchor="middle" fontSize="12" fill="#a08a70">
          উপরে প্যাকেজিং বাছাই করুন
        </text>
      </svg>
    );
  }

  const M = GEO[icon] ?? GEO.paper;
  const chamberMode = chambers.length > 0;

  const inner: React.ReactNode[] = [];
  const labels: React.ReactNode[] = [];

  if (chamberMode) {
    const cells: [number, number][] = [
      [55, 44],
      [112, 44],
      [55, 96],
      [112, 96],
    ];
    cells.forEach((c, i) => {
      const id = chambers[i];
      if (id) {
        inner.push(<rect key={`c${i}`} x={c[0]} y={c[1]} width="53" height="48" rx="7" fill={colorOf(id)} stroke="rgba(0,0,0,.18)" />);
        labels.push(
          <text key={`cl${i}`} x={c[0] + 26.5} y={c[1] + 24} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#fff">
            {nameOf(id)}
          </text>
        );
        labels.push(
          <text key={`cw${i}`} x={c[0] + 26.5} y={c[1] + 37} textAnchor="middle" fontSize="8.5" fill="#fff" opacity=".8">
            {toBn(Math.round(stepKg * 1000))} গ্রাম
          </text>
        );
      } else {
        inner.push(<rect key={`c${i}`} x={c[0]} y={c[1]} width="53" height="48" rx="7" fill="none" stroke="#c9b592" strokeWidth="1.6" strokeDasharray="5 4" />);
        labels.push(
          <text key={`cl${i}`} x={c[0] + 26.5} y={c[1] + 28} textAnchor="middle" fontSize="10" fill="#a08a70">
            খালি
          </text>
        );
      }
    });
  } else {
    const FH = M.bottom - M.top;
    let y = M.bottom;
    const entries = Object.entries(mix);
    entries.forEach(([id, kg], i) => {
      const h = (kg / (sizeKg || 1)) * FH;
      y -= h;
      inner.push(
        <rect key={`m${i}`} x="40" y={y} width="140" height={h + 0.4} fill={colorOf(id)} stroke="rgba(0,0,0,.18)" strokeWidth="1" clipPath="url(#fclip)" />
      );
      if (h >= 17) {
        labels.push(
          <text key={`ml${i}`} x="110" y={y + h / 2 + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">
            {nameOf(id)} · {weightLabelBn(kg, toBn)}
          </text>
        );
      }
    });
    if (!entries.length) {
      labels.push(
        <text key="mempty" x="110" y={M.top + FH / 2 + 4} textAnchor="middle" fontSize="12" fill="#a08a70" fontStyle="italic">
          খেজুর যোগ করুন
        </text>
      );
    }
  }

  // ribbon overlay
  let ribbon: React.ReactNode = null;
  if (ribbonColor) {
    const B: Record<string, [number, number, number, number]> = {
      paper: [49, 123, 36, 156],
      carton: [46, 128, 44, 140],
      plastic: [48, 124, 36, 150],
    };
    const [bx, bw, by0, by1] = B[icon] ?? B.paper;
    const my = (by0 + by1) / 2;
    ribbon = (
      <g>
        <rect x="103.5" y={by0} width="13" height={by1 - by0} rx="3" fill={ribbonColor} opacity=".88" />
        <rect x={bx} y={my - 6.5} width={bw} height="13" rx="3" fill={ribbonColor} opacity=".88" />
        <circle cx="110" cy={my} r="10" fill={ribbonColor} stroke="rgba(0,0,0,.25)" strokeWidth="1.5" />
        <circle cx="106.5" cy={my - 3.5} r="3" fill="#fff" opacity=".35" />
      </g>
    );
  }

  return (
    <svg viewBox="0 0 220 170" className="mx-auto h-auto w-full max-w-[240px]" aria-hidden>
      <defs>
        <clipPath id="fclip">
          <path d={M.clip} />
        </clipPath>
      </defs>
      {M.outline}
      <g clipPath="url(#fclip)">{inner}</g>
      {labels}
      {M.tape}
      {ribbon}
    </svg>
  );
}

/** Gift-bow illustration drawn in the ribbon's own colour — lets the customer
 * pick a ribbon by SEEING it, not by reading its name. `none` renders a greyed
 * bow with a slash for the "রিবন লাগবে না" option. */
export function RibbonSwatch({ color = "", none = false, className }: { color?: string; none?: boolean; className?: string }) {
  const c = none ? "#cfc2ab" : color || "#c9972b";
  return (
    <svg viewBox="0 0 84 56" className={className} aria-hidden>
      {/* tails */}
      <path d="M34,32 C28,44 18,49 10,47" fill="none" stroke={c} strokeWidth="6" strokeLinecap="round" />
      <path d="M50,32 C56,44 66,49 74,47" fill="none" stroke={c} strokeWidth="6" strokeLinecap="round" />
      {/* loops */}
      <ellipse cx="24" cy="22" rx="16" ry="10" fill={c} stroke="rgba(0,0,0,.18)" strokeWidth="1.2" transform="rotate(-14 24 22)" />
      <ellipse cx="60" cy="22" rx="16" ry="10" fill={c} stroke="rgba(0,0,0,.18)" strokeWidth="1.2" transform="rotate(14 60 22)" />
      {/* highlights */}
      <ellipse cx="20" cy="19" rx="6" ry="3.4" fill="#fff" opacity=".35" transform="rotate(-14 20 19)" />
      <ellipse cx="64" cy="19" rx="6" ry="3.4" fill="#fff" opacity=".35" transform="rotate(14 64 19)" />
      {/* knot */}
      <circle cx="42" cy="26" r="8" fill={c} stroke="rgba(0,0,0,.18)" strokeWidth="1.2" />
      <circle cx="39.5" cy="23.5" r="2.4" fill="#fff" opacity=".4" />
      {none && <line x1="12" y1="8" x2="72" y2="50" stroke="#8b3a2e" strokeWidth="4.5" strokeLinecap="round" opacity=".85" />}
    </svg>
  );
}

/** Color swatch img src for a variety: uploaded product photo → SVG fallback.
 * Varieties are catalog products now, so photos come from the product image
 * route (id = product slug). */
export function dateImageSrc(id: string, color: string, hasImage: boolean, imageVersion: number, basePathPrefix: (p: string) => string): string {
  if (hasImage) {
    return basePathPrefix(`/api/product-image/${encodeURIComponent(id)}?v=${imageVersion}`);
  }
  return fruitSwatch(color);
}
