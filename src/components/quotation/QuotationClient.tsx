"use client";

// ─── /quotation — quote builder (pgw-1 / pgw-2 design) ───────────────────────
// Left rail (or horizontal chips on mobile) lists product families managed in
// the admin panel; the main area shows one card per variant with a big live
// quantity counter, a Kg/Box switch and an Add button. The top-right badge
// opens the summary, then the pgw-2 confirm, then WhatsApp/e-mail + thanks.

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Loader2, Minus, Plus, ScrollText } from "lucide-react";
import type { PublicData } from "@/lib/api-types";
import { withBasePath } from "@/lib/base-path";
import { handleImgError, productImageSrc } from "@/lib/images";
import { toBn } from "@/lib/bn";
import { cn } from "@/lib/utils";
import LogoMark from "@/components/landing/LogoMark";
import QuoteSummary, { ConfirmSend, ThanksView } from "./QuoteSummary";
import {
  kgPerBoxOf,
  productTypeKey,
  typeGroups,
  unitLabelBn,
  type QuoteLine,
  type QuoteLineState,
  type QuoteUnit,
} from "./quote-model";

const DRAFT_KEY = "ak_quote_draft_v1";

/* ── one variant card ─────────────────────────────────────────────────────── */

function VariantCard({
  slug,
  nameBn,
  nameEn,
  gradeBn,
  descBn,
  packSizeBn,
  available,
  image,
  qty,
  unit,
  spotlight,
  onAdd,
  onMinus,
  onUnit,
}: {
  slug: string;
  nameBn: string;
  nameEn: string;
  gradeBn: string;
  descBn: string;
  packSizeBn: string;
  available: boolean;
  image: string;
  qty: number;
  unit: QuoteUnit;
  spotlight?: boolean;
  onAdd: () => void;
  onMinus: () => void;
  onUnit: (u: QuoteUnit) => void;
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28 }}
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-3xl border bg-white shadow-sm transition",
        qty > 0
          ? "border-gold shadow-md shadow-gold/20 ring-1 ring-gold/40"
          : spotlight
            ? "border-gold shadow-md shadow-gold/25 ring-2 ring-gold"
            : "border-gold/25"
      )}
      data-slug={slug}
    >
      {/* image + big live counter (mockup: number over the image, top-right) */}
      <div className="relative h-44 w-full overflow-hidden bg-linen sm:h-40">
        <img
          src={image}
          onError={handleImgError}
          alt={nameBn}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-contain p-2"
        />

        {/* spotlight pulse — arriving from the catalog "কোটেশন চাই" button */}
        {spotlight && (
          <span
            className="pointer-events-none absolute inset-0 rounded-t-3xl ring-2 ring-inset ring-gold/70 animate-ak-pulse-dot"
            aria-hidden
          />
        )}

        <div className="absolute right-2.5 top-2.5 flex flex-col items-center rounded-2xl bg-brand-deep/85 px-3 py-1.5 backdrop-blur-sm">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={qty}
              initial={{ y: -10, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 10, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className={cn(
                "font-bengali text-3xl font-bold leading-none",
                qty > 0 ? "text-gold-light" : "text-cream/40"
              )}
            >
              {toBn(qty)}
            </motion.span>
          </AnimatePresence>
          {qty > 0 && (
            <span className="mt-0.5 text-[9px] font-bold tracking-widest text-cream/70">
              {unitLabelBn(unit)}
            </span>
          )}
        </div>

        {!available && (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-brick/90 px-2.5 py-1 text-[10px] font-bold text-cream">
            শীঘ্রই আসছে
          </span>
        )}
      </div>

      {/* info */}
      <div className="flex flex-1 flex-col px-4 pb-4 pt-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-bengali text-base font-bold leading-tight text-brand">
              {nameBn}
            </h3>
            <p className="truncate text-[11px] font-semibold text-gold-deep">
              {nameEn} · {gradeBn}
            </p>
          </div>
        </div>
        <p className="mt-1.5 line-clamp-2 font-bengali text-xs leading-relaxed text-stone-warm">
          {descBn}
        </p>
        <p className="mt-1 font-bengali text-[11px] font-semibold text-brand/70">
          প্রতি বক্সে ± {packSizeBn}
        </p>

        {/* controls: Kg/Box switch + Add (mockup bottom row) */}
        <div className="mt-auto flex items-center justify-between gap-2 pt-3.5">
          <div
            className="flex overflow-hidden rounded-full border border-brand/25 bg-cream text-[11px] font-bold"
            role="group"
            aria-label={`${nameBn} — একক`}
          >
            {(["box", "kg"] as QuoteUnit[]).map((u) => (
              <button
                key={u}
                type="button"
                onClick={() => onUnit(u)}
                disabled={!available}
                aria-pressed={unit === u}
                className={cn(
                  "min-h-9 px-3.5 transition active:scale-95 disabled:opacity-40",
                  unit === u ? "bg-brand text-cream" : "text-brand hover:bg-brand/10"
                )}
              >
                {u === "box" ? "Box" : "Kg"}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {qty > 0 && (
              <motion.button
                layout
                type="button"
                onClick={onMinus}
                aria-label={`${nameBn} কমান`}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-brand/30 text-brand transition hover:bg-brand/10 active:scale-90"
              >
                <Minus size={15} />
              </motion.button>
            )}
            <motion.button
              layout
              type="button"
              onClick={onAdd}
              disabled={!available}
              aria-label={`${nameBn} যোগ করুন`}
              className={cn(
                "flex min-h-9 items-center gap-1 rounded-full px-5 text-sm font-bold shadow transition active:scale-95",
                available
                  ? "bg-gold text-brand-deep shadow-gold/30 hover:bg-gold-light"
                  : "cursor-not-allowed bg-stone-warm/20 text-stone-warm/60"
              )}
            >
              <Plus size={15} strokeWidth={2.6} />
              Add
            </motion.button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

/* ── page ─────────────────────────────────────────────────────────────────── */

export default function QuotationClient() {
  const [data, setData] = useState<PublicData | null>(null);
  const [failed, setFailed] = useState(false);
  const [activeType, setActiveType] = useState("");
  const [focusSlug, setFocusSlug] = useState<string | null>(null);
  const [quote, setQuote] = useState<Record<string, QuoteLineState>>({});
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sent, setSent] = useState(false);

  // Load the catalog once.
  useEffect(() => {
    let alive = true;
    fetch(withBasePath("/api/catalog"), { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j: PublicData | null) => {
        if (!alive) return;
        if (j && Array.isArray(j.products)) setData(j);
        else setFailed(true);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);

  // Arriving from the catalog's "কোটেশন চাই" button (?focus=slug):
  // jump to that product's family and spotlight the card for a moment.
  useEffect(() => {
    if (!data) return;
    const focus = new URLSearchParams(window.location.search).get("focus");
    if (!focus) return;
    const prod = data.products.find((p) => p.slug === focus);
    if (!prod) return;
    setActiveType(productTypeKey(prod));
    setFocusSlug(prod.slug);
    const t = window.setTimeout(() => {
      document
        .querySelector(`[data-slug="${CSS.escape(prod.slug)}"]`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 380);
    const clear = window.setTimeout(() => setFocusSlug(null), 6000);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(clear);
    };
  }, [data]);

  // Restore an unfinished quote draft.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Record<string, QuoteLineState>;
      const clean: Record<string, QuoteLineState> = {};
      for (const [slug, st] of Object.entries(parsed)) {
        const qty = Math.min(999, Math.max(0, Math.round(Number(st?.qty) || 0)));
        const unit = st?.unit === "kg" ? "kg" : "box";
        if (qty > 0) clean[slug] = { qty, unit };
      }
      if (Object.keys(clean).length > 0) setQuote(clean);
    } catch {
      // corrupt draft — start fresh
    }
  }, []);

  // Keep the draft on the visitor's device.
  useEffect(() => {
    try {
      const hasAny = Object.values(quote).some((s) => s.qty > 0);
      if (hasAny) localStorage.setItem(DRAFT_KEY, JSON.stringify(quote));
      else localStorage.removeItem(DRAFT_KEY);
    } catch {
      // storage unavailable — quotes still work in-memory
    }
  }, [quote]);

  // Only products actually in stock are quotable — the quotation is built
  // from the same catalog the owner manages, nothing else.
  const products = useMemo(() => (data?.products ?? []).filter((p) => p.stock === "available"), [data]);
  const groups = useMemo(() => typeGroups(products, data?.categories), [products, data]);

  const activeKey = groups.some((g) => g.key === activeType)
    ? activeType
    : (groups[0]?.key ?? "");
  const activeGroup = groups.find((g) => g.key === activeKey);
  const groupProducts = useMemo(
    () => products.filter((p) => productTypeKey(p) === activeKey),
    [products, activeKey]
  );

  const lines: QuoteLine[] = useMemo(
    () =>
      products
        .map((product) => ({ product, st: quote[product.slug] }))
        .filter((x) => x.st && x.st.qty > 0)
        .map((x) => ({ product: x.product, qty: x.st.qty, unit: x.st.unit })),
    [products, quote]
  );
  const totalQty = lines.reduce((sum, l) => sum + l.qty, 0);

  function addOne(slug: string) {
    setFocusSlug(null);
    setQuote((q) => {
      const cur = q[slug];
      const unit = cur?.unit ?? "box";
      const qty = Math.min(999, (cur?.qty ?? 0) + 1);
      return { ...q, [slug]: { qty, unit } };
    });
  }

  function minusOne(slug: string) {
    setQuote((q) => {
      const cur = q[slug];
      if (!cur) return q;
      const qty = cur.qty - 1;
      if (qty <= 0) {
        const next = { ...q };
        delete next[slug];
        return next;
      }
      return { ...q, [slug]: { qty, unit: cur.unit } };
    });
  }

  function setUnit(slug: string, unit: QuoteUnit) {
    setQuote((q) => {
      const cur = q[slug];
      if (!cur) return { ...q, [slug]: { qty: 0, unit } };
      return { ...q, [slug]: { qty: cur.qty, unit } };
    });
  }

  function setQty(slug: string, qty: number, unit: QuoteUnit) {
    setQuote((q) => {
      const n = Math.min(999, Math.max(0, Math.round(qty)));
      if (n <= 0) {
        const next = { ...q };
        delete next[slug];
        return next;
      }
      return { ...q, [slug]: { qty: n, unit } };
    });
  }

  function removeLine(slug: string) {
    setQuote((q) => {
      const next = { ...q };
      delete next[slug];
      return next;
    });
  }

  function resetQuote() {
    setQuote({});
    setSent(false);
  }

  const typeLabel = activeGroup
    ? activeGroup.labelEn !== activeGroup.labelBn
      ? activeGroup.labelEn
      : activeGroup.labelBn
    : "";

  return (
    <div className="flex min-h-screen flex-col bg-cream text-ink">
      {/* ── header: back · AL KAWSAR | type · Quote badge ── */}
      <header className="sticky top-0 z-40 border-b border-gold/25 bg-cream/95 shadow-sm backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3">
          <Link
            href="/"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-brand/20 text-brand transition hover:bg-brand/10 active:scale-95"
            aria-label="হোমে ফিরুন"
          >
            <ArrowLeft size={18} />
          </Link>

          <div className="flex min-w-0 items-center gap-2.5">
            <span className="hidden sm:block">
              <LogoMark size={34} />
            </span>
            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-semibold tracking-[0.14em] text-brand-deep sm:text-lg">
                AL KAWSAR
                {typeLabel && (
                  <span className="hidden text-gold-deep sm:inline"> | {typeLabel}</span>
                )}
              </h1>
              <p className="hidden font-bengali text-[10px] font-semibold text-stone-warm sm:block">
                খেজুর বাছুন · বক্স বা কেজি হিসাব করুন · কোটেশন পাঠান
              </p>
            </div>
          </div>

          {/* Quote badge — opens the summary */}
          <button
            type="button"
            onClick={() => setSummaryOpen(true)}
            className={cn(
              "ml-auto flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition active:scale-95",
              totalQty > 0
                ? "bg-brand text-cream shadow-lg shadow-brand/30 hover:bg-brand-soft"
                : "border border-brand/25 bg-white text-brand/70 hover:bg-brand/5"
            )}
            aria-label={`কোটেশন দেখুন — ${totalQty} আইটেম`}
          >
            <ScrollText size={15} />
            Quote
            <span
              className={cn(
                "flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 font-bengali text-sm font-bold",
                totalQty > 0 ? "bg-gold text-brand-deep" : "bg-brand/10 text-brand/60"
              )}
            >
              {toBn(totalQty)}
            </span>
          </button>
        </div>

        {/* mobile: product families as scrollable chips */}
        {groups.length > 0 && (
          <nav
            className="border-t border-gold/15 bg-white/60 px-4 py-2 lg:hidden"
            aria-label="পণ্যের ধরন"
          >
            <div className="flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {groups.map((g) => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setActiveType(g.key)}
                  aria-pressed={g.key === activeKey}
                  className={cn(
                    "flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 font-bengali text-[13px] font-bold transition active:scale-95",
                    g.key === activeKey
                      ? "border-brand bg-brand text-cream shadow-md shadow-brand/25"
                      : "border-brand/25 bg-cream text-brand hover:border-brand/50"
                  )}
                >
                  {g.labelBn}
                  <span
                    className={cn(
                      "rounded-full px-1.5 text-[10px] font-bold",
                      g.key === activeKey ? "bg-gold text-brand-deep" : "bg-brand/10 text-brand/70"
                    )}
                  >
                    {toBn(g.count)}
                  </span>
                </button>
              ))}
            </div>
          </nav>
        )}
      </header>

      {/* ── body: sidebar (desktop) + variant cards ── */}
      <div className="mx-auto flex w-full max-w-6xl flex-1">
        {/* desktop rail — green like the mockup */}
        <aside className="sticky top-[57px] hidden h-[calc(100vh-57px)] w-60 shrink-0 overflow-y-auto bg-brand px-3 py-5 lg:block">
          <p className="px-2 pb-2.5 text-[10px] font-bold tracking-[0.28em] text-gold-light/80">
            PRODUCT TYPES
          </p>
          <div className="space-y-1.5">
            {groups.map((g) => {
              const active = g.key === activeKey;
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setActiveType(g.key)}
                  aria-pressed={active}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-3 text-left transition active:scale-[0.98]",
                    active ? "bg-cream shadow-md shadow-black/20" : "text-cream/80 hover:bg-brand-soft"
                  )}
                >
                  <span className="min-w-0">
                    <span
                      className={cn(
                        "block truncate font-bengali text-sm font-bold",
                        active ? "text-brand" : "text-cream"
                      )}
                    >
                      {g.labelBn}
                    </span>
                    <span
                      className={cn(
                        "block truncate text-[10px] font-semibold",
                        active ? "text-gold-deep" : "text-cream/50"
                      )}
                    >
                      {g.labelEn} · {toBn(g.count)} টি
                    </span>
                  </span>
                  {active && <span className="h-2 w-2 shrink-0 rounded-full bg-gold" aria-hidden />}
                </button>
              );
            })}
          </div>
          <p className="mt-5 px-2 font-bengali text-[10px] leading-relaxed text-cream/50">
            ধরনগুলো মালিকের প্যানেল থেকে সেট করা হয় — নতুন পণ্য যোগ হলে এখানেও দেখা যাবে।
          </p>
        </aside>

        {/* variant cards */}
        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6">
          {failed ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-gold/30 bg-linen px-6 py-16 text-center">
              <p className="font-bengali text-sm font-bold text-brand">
                পণ্য লোড করা যায়নি — একটু পরে আবার চেষ্টা করুন
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-full bg-brand px-6 py-2.5 text-sm font-bold text-cream transition hover:bg-brand-soft active:scale-95"
              >
                আবার চেষ্টা করুন
              </button>
            </div>
          ) : !data ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3" aria-busy>
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="h-64 animate-pulse rounded-3xl bg-linen" />
              ))}
            </div>
          ) : groupProducts.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 rounded-3xl border border-gold/30 bg-linen px-6 py-16 text-center">
              <p className="font-bengali text-sm font-bold text-brand">
                এই ধরনের খেজুর শীঘ্রই যোগ হবে ইনশাআল্লাহ
              </p>
              <p className="text-xs text-stone-warm">অন্য ধরন বেছে নিয়ে দেখুন</p>
            </div>
          ) : (
            <>
              <div className="mb-4 flex items-baseline justify-between gap-2">
                <h2 className="font-bengali text-xl font-bold text-brand">
                  {activeGroup?.labelBn}
                  <span className="ml-2 text-xs font-semibold text-stone-warm">
                    ({toBn(groupProducts.length)} টি ভ্যারিয়েন্ট)
                  </span>
                </h2>
                <p className="hidden font-bengali text-[11px] text-stone-warm sm:block">
                  নিচে স্ক্রল করে বাকি ভ্যারিয়েন্টও দেখুন
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                {groupProducts.map((p) => (
                  <VariantCard
                    key={p.slug}
                    slug={p.slug}
                    nameBn={p.nameBn}
                    nameEn={p.nameEn}
                    gradeBn={p.gradeBn}
                    descBn={p.descBn}
                    packSizeBn={p.packSizeBn}
                    available={p.stock === "available"}
                    image={productImageSrc(p)}
                    qty={quote[p.slug]?.qty ?? 0}
                    unit={quote[p.slug]?.unit ?? "box"}
                    spotlight={focusSlug === p.slug}
                    onAdd={() => addOne(p.slug)}
                    onMinus={() => minusOne(p.slug)}
                    onUnit={(u) => setUnit(p.slug, u)}
                  />
                ))}
              </div>
            </>
          )}
        </main>
      </div>

      {/* ── summary sheet (all selected items on one page) ── */}
      <QuoteSummary
        open={summaryOpen}
        onClose={() => setSummaryOpen(false)}
        lines={lines}
        onQty={(slug, qty, unit) => setQty(slug, qty, unit)}
        onRemove={(slug) => removeLine(slug)}
        onSend={() => {
          setSummaryOpen(false);
          setConfirmOpen(true);
        }}
      />

      {/* ── pgw-2 confirm — "are you sure to send this quote?" ── */}
      <ConfirmSend
        open={confirmOpen && !sent}
        itemCount={lines.length}
        totalQty={totalQty}
        whatsapp={data?.meta.whatsapp ?? ""}
        email={data?.meta.email ?? ""}
        lines={lines}
        onBack={() => setConfirmOpen(false)}
        onSent={() => {
          setConfirmOpen(false);
          setSent(true);
        }}
      />

      {/* ── thanks screen ── */}
      <AnimatePresence>
        {sent && (
          <ThanksView
            onNewQuote={() => {
              resetQuote();
              window.scrollTo({ top: 0 });
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
