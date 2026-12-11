"use client";

// ─── Catalog showcase — all products, grouped by category, no prices ───────────
// Replaces the old "আজকের দাম" price section. Visitors browse the full
// catalog, then jump straight into the quotation builder with ?focus=slug.

import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, ScrollText } from "lucide-react";
import type { PublicCategory, PublicData, PublicProduct } from "@/lib/api-types";
import { effectiveCategories } from "@/lib/tiers";
import { categoryImageSrc, handleImgError, productImageSrc } from "@/lib/images";
import { toBn } from "@/lib/bn";
import { cn } from "@/lib/utils";

const FILTER_ALL = "__all__";

/* ── skeleton while first load ───────────────────────────────────────────── */
function CatalogSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4" aria-busy>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="overflow-hidden rounded-3xl border border-gold/20 bg-white">
          <div className="h-40 animate-pulse bg-linen" />
          <div className="space-y-2.5 p-3.5">
            <div className="h-4 w-3/4 rounded bg-linen animate-pulse" />
            <div className="h-3 w-1/2 rounded bg-linen animate-pulse" />
            <div className="h-9 rounded-full bg-linen animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── one product card ─────────────────────────────────────────────────────── */
function ProductCard({ p, index }: { p: PublicProduct; index: number }) {
  const available = p.stock === "available";
  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={{ duration: 0.32, delay: Math.min(index * 0.04, 0.24) }}
      className="group relative flex flex-col overflow-hidden rounded-3xl border border-gold/25 bg-white shadow-sm transition duration-300 hover:-translate-y-1.5 hover:border-gold/60 hover:shadow-xl hover:shadow-brand/10"
    >
      {/* image */}
      <div className="relative h-36 overflow-hidden bg-gradient-to-b from-linen to-cream sm:h-44">
        <div
          className="absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gold/20 blur-2xl transition duration-500 group-hover:bg-gold/30"
          aria-hidden
        />
        <img
          src={productImageSrc(p)}
          onError={handleImgError}
          alt={p.nameBn}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-contain p-4 transition duration-500 group-hover:scale-110 sm:p-5"
        />

        {/* stock badge */}
        <span
          className={cn(
            "absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold backdrop-blur-sm",
            available ? "bg-brand/85 text-gold-light" : "bg-brick/85 text-cream"
          )}
        >
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              available ? "bg-gold-light animate-ak-pulse-dot" : "bg-cream/70"
            )}
            aria-hidden
          />
          {available ? "স্টকে আছে" : "শীঘ্রই আসছে"}
        </span>
      </div>

      {/* info */}
      <div className="flex flex-1 flex-col p-3.5 sm:p-4">
        <h3 className="truncate font-bengali text-sm font-bold leading-snug text-brand sm:text-[15px]">
          {p.nameBn}
        </h3>
        <p className="mt-0.5 truncate text-[11px] font-semibold text-gold-deep">
          {p.nameEn} · {p.gradeBn}
        </p>
        <p className="mt-1 hidden font-bengali text-xs leading-relaxed text-stone-warm line-clamp-2">
          {p.descBn}
        </p>

        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <span className="inline-flex shrink-0 items-center rounded-full border border-gold/50 bg-gold/10 px-2.5 py-1 font-bengali text-[11px] font-bold text-brand-deep">
            <span className="hidden sm:inline">প্যাক </span>
            {p.packSizeBn || "৩ কেজি"}
          </span>
          <Link
            href={`/quotation?focus=${encodeURIComponent(p.slug)}`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-gold px-3.5 font-bengali text-xs font-bold text-brand-deep shadow-md shadow-gold/25 transition hover:bg-gold-light active:scale-95 sm:px-4"
            aria-label={`${p.nameBn}-এর জন্য কোটেশন চান`}
          >
            <ScrollText size={14} strokeWidth={2.4} />
            কোটেশন চাই
          </Link>
        </div>
      </div>
    </motion.article>
  );
}

/* ── category filter chip ─────────────────────────────────────────────────── */
function CategoryChip({
  active,
  onClick,
  avatar,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  avatar: string | null;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 font-bengali text-[13px] font-bold transition active:scale-95",
        active
          ? "border-brand bg-brand text-cream shadow-md shadow-brand/25"
          : "border-brand/25 bg-white text-brand hover:border-brand/50 hover:bg-brand/5"
      )}
    >
      <span className="relative flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-brand-deep">
        {avatar ? (
          <img
            src={avatar}
            alt=""
            aria-hidden
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="font-bengali text-[10px] font-bold text-gold-light">{label.slice(0, 1)}</span>
        )}
        {active && <span className="absolute inset-0 rounded-full ring-2 ring-gold" aria-hidden />}
      </span>
      <span>{label}</span>
      <span
        className={cn(
          "rounded-full px-1.5 text-[10px] font-bold",
          active ? "bg-gold text-brand-deep" : "bg-brand/10 text-brand/70"
        )}
      >
        {toBn(count)}
      </span>
    </button>
  );
}

/* ── main section ────────────────────────────────────────────────────────── */
export default function ProductShowcase({ data }: { data: PublicData | null }) {
  const [activeCat, setActiveCat] = useState<string>(FILTER_ALL);

  const products = useMemo(() => data?.products ?? [], [data]);
  const categories = useMemo(() => effectiveCategories(data?.categories), [data]);

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of products) map[p.category] = (map[p.category] ?? 0) + 1;
    return map;
  }, [products]);

  const visibleProducts = useMemo(
    () =>
      !data
        ? []
        : activeCat === FILTER_ALL
          ? products
          : products.filter((p) => p.category === activeCat),
    [data, products, activeCat]
  );

  return (
    <section id="catalog" className="bg-cream py-14 md:py-20 scroll-mt-4" aria-label="আমাদের পণ্যসমূহ">
      <div className="mx-auto max-w-6xl px-4 sm:px-5">
        {/* header */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.55 }}
          className="text-center"
        >
          <p className="text-[11px] font-bold tracking-[0.3em] text-gold-deep">OUR CATALOG</p>
          <h2 className="mt-1.5 font-bengali text-3xl font-bold text-brand">আমাদের পণ্যসমূহ</h2>
          <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-stone-warm">
            সব পণ্য ক্যাটাগরি অনুযায়ী সাজানো — পছন্দেরটা বেছে নিয়ে কোটেশন চেয়ে নিন, সাড়া পাবেন দ্রুত।
          </p>
          {data && (
            <span className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-gold/50 bg-gold/10 px-3.5 py-1 font-bengali text-xs font-bold text-brand-deep">
              <span className="h-1.5 w-1.5 rounded-full bg-gold animate-ak-pulse-dot" aria-hidden />
              মোট {toBn(products.length)} টি পণ্য
            </span>
          )}
        </motion.div>

        {/* category filter chips */}
        {data && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.55 }}
            className="mt-7"
          >
            <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <CategoryChip
                active={activeCat === FILTER_ALL}
                onClick={() => setActiveCat(FILTER_ALL)}
                avatar={null}
                label="সব পণ্য"
                count={products.length}
              />
              {categories.map((c: PublicCategory) => (
                <CategoryChip
                  key={c.id}
                  active={activeCat === c.id}
                  onClick={() => setActiveCat(c.id)}
                  avatar={categoryImageSrc(c)}
                  label={c.labelBn}
                  count={counts[c.id] ?? 0}
                />
              ))}
            </div>
          </motion.div>
        )}

        {/* grid */}
        <div className="mt-6">
          {!data ? (
            <CatalogSkeleton />
          ) : visibleProducts.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center justify-center gap-2 rounded-3xl border border-gold/30 bg-linen px-6 py-16 text-center"
            >
              <p className="font-bengali text-sm font-bold text-brand">
                এই ক্যাটাগরিতে পণ্য শীঘ্রই যোগ হবে ইনশাআল্লাহ
              </p>
              <p className="text-xs text-stone-warm">অন্য ক্যাটাগরি বেছে দেখুন</p>
            </motion.div>
          ) : (
            <motion.div layout className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
              <AnimatePresence mode="popLayout">
                {visibleProducts.map((p, i) => (
                  <ProductCard key={p.slug} p={p} index={i} />
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </div>

        {/* quotation CTA banner */}
        {data && visibleProducts.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.55 }}
            className="relative mt-10 overflow-hidden rounded-3xl bg-brand shadow-xl shadow-brand/25"
          >
            <div className="absolute -right-16 -top-20 h-56 w-56 rounded-full bg-gold/15 blur-3xl" aria-hidden />
            <div className="relative flex flex-col items-start gap-4 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
              <div className="max-w-md">
                <h3 className="font-bengali text-lg font-bold leading-snug text-cream">
                  একসাথে একাধিক পণ্য লাগবে?
                </h3>
                <p className="mt-1.5 font-bengali text-xs leading-relaxed text-cream/75 sm:text-sm">
                  Quotation পেজে Box/Kg বেছে নিজের তালিকা বানান — পাঠিয়ে দিন, সাড়া পাবেন দ্রুত।
                </p>
              </div>
              <Link
                href="/quotation"
                className="group inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-gold px-6 py-3 text-sm font-bold text-brand-deep shadow-lg shadow-gold/25 transition hover:bg-gold-light active:scale-[0.98]"
              >
                কোটেশন শুরু করুন
                <ChevronRight size={17} className="transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </motion.div>
        )}
      </div>
    </section>
  );
}
