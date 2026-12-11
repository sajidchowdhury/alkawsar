"use client";

// ─── Quote summary sheet + pgw-2 confirm dialog + thanks screen ───────────────

import { useEffect, useMemo } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Mail,
  MessageCircle,
  Minus,
  Plus,
  Quote,
  Trash2,
  X,
} from "lucide-react";
import { handleImgError, productImageSrc } from "@/lib/images";
import { formatTaka, toBn } from "@/lib/bn";
import { PHONE_TEL } from "@/lib/tiers";
import { withBasePath } from "@/lib/base-path";
import { cn } from "@/lib/utils";
import {
  buildQuoteMessage,
  lineEstimate,
  mailtoQuoteLink,
  quoteTotal,
  unitLabelBn,
  whatsappQuoteLink,
  type QuoteLine,
  type QuoteUnit,
} from "./quote-model";

/* Keep the page still while a takeover is on screen. */
function useLockBody(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
}

const PALM_SRC = "/images/story-palm.png";

/* ── summary: every selected item on one page ─────────────────────────────── */

export default function QuoteSummary({
  open,
  onClose,
  lines,
  onQty,
  onRemove,
  onSend,
}: {
  open: boolean;
  onClose: () => void;
  lines: QuoteLine[];
  onQty: (slug: string, qty: number, unit: QuoteUnit) => void;
  onRemove: (slug: string) => void;
  onSend: () => void;
}) {
  useLockBody(open);
  const { total, hasUnpriced } = useMemo(() => quoteTotal(lines), [lines]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-brand-deep/70 backdrop-blur-sm sm:items-center sm:p-5"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="আপনার কোটেশন"
        >
          <motion.div
            initial={{ y: 70, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 70, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-3xl bg-cream shadow-2xl sm:max-h-[85vh] sm:max-w-md sm:rounded-3xl"
          >
            {/* header */}
            <div className="flex items-center justify-between border-b border-gold/25 bg-linen px-5 py-3.5">
              <div>
                <h2 className="font-bengali text-base font-bold text-brand">আপনার কোটেশন</h2>
                <p className="text-[11px] text-stone-warm">
                  সব নির্বাচিত পণ্য — এক জায়গায়
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full text-stone-warm transition hover:bg-brand/10"
                aria-label="বন্ধ করুন"
              >
                <X size={18} />
              </button>
            </div>

            {/* lines */}
            <div className="flex-1 overflow-y-auto px-4 py-4">
              {lines.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-brand/10 text-brand">
                    <Quote size={22} />
                  </span>
                  <p className="font-bengali text-sm font-bold text-brand">
                    কোটেশন এখনো খালি
                  </p>
                  <p className="max-w-[240px] font-bengali text-xs leading-relaxed text-stone-warm">
                    কার্ডের <b>Add</b> বাটন চেপে পছন্দের খেজুর যোগ করুন — তারপর এখানে
                    পাঠানোর তালিকা দেখা যাবে।
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {lines.map((l, idx) => {
                    const est = lineEstimate(l.product, l.qty, l.unit);
                    return (
                      <motion.div
                        layout
                        key={l.product.slug}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={{ duration: 0.22, delay: Math.min(idx * 0.04, 0.2) }}
                        className="rounded-2xl border border-gold/25 bg-white p-3"
                      >
                        <div className="flex items-start gap-3">
                          <img
                            src={productImageSrc(l.product)}
                            onError={handleImgError}
                            alt={l.product.nameBn}
                            className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-gold/30"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="truncate font-bengali text-sm font-bold text-brand">
                                  {l.product.nameBn}
                                </p>
                                <p className="truncate text-[10px] text-stone-warm">
                                  {l.product.nameEn} · {l.product.gradeBn}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => onRemove(l.product.slug)}
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-brick/60 transition hover:bg-brick/10 hover:text-brick"
                                aria-label={`${l.product.nameBn} বাদ দিন`}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>

                            <div className="mt-2 flex items-center justify-between gap-2">
                              {/* qty stepper */}
                              <div className="flex items-center gap-1 rounded-full border border-brand/25 bg-cream p-0.5">
                                <button
                                  type="button"
                                  onClick={() => onQty(l.product.slug, l.qty - 1, l.unit)}
                                  className="flex h-7 w-7 items-center justify-center rounded-full text-brand transition hover:bg-brand/10 active:scale-90"
                                  aria-label="কমান"
                                >
                                  <Minus size={13} />
                                </button>
                                <span className="min-w-12 text-center font-bengali text-sm font-bold text-brand">
                                  {toBn(l.qty)} {unitLabelBn(l.unit)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => onQty(l.product.slug, l.qty + 1, l.unit)}
                                  className="flex h-7 w-7 items-center justify-center rounded-full text-brand transition hover:bg-brand/10 active:scale-90"
                                  aria-label="বাড়ান"
                                >
                                  <Plus size={13} />
                                </button>
                              </div>
                              <div className="text-right">
                                {est ? (
                                  <>
                                    <p className="font-bengali text-sm font-bold text-brand">
                                      {formatTaka(est.total)}
                                    </p>
                                    <p className="font-bengali text-[10px] text-stone-warm">
                                      {formatTaka(est.unitPrice)}/{unitLabelBn(l.unit)} ·{" "}
                                      {est.tier.labelBn}
                                    </p>
                                  </>
                                ) : (
                                  <p className="font-bengali text-[11px] font-semibold text-stone-warm">
                                    দাম পাঠানোর সময় নির্ধারণ হবে
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* footer */}
            {lines.length > 0 && (
              <div className="border-t border-gold/25 bg-linen px-5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] pt-3.5">
                <div className="flex items-end justify-between gap-2">
                  <p className="font-bengali text-xs text-stone-warm">
                    {toBn(lines.length)} আইটেম · আনুমানিক
                  </p>
                  <p className="font-bengali text-2xl font-bold leading-none text-brand">
                    {formatTaka(total)}
                  </p>
                </div>
                <p className="mt-1 font-bengali text-[10px] leading-relaxed text-stone-warm">
                  {hasUnpriced
                    ? "কিছু পণ্যের দাম আপডেট হয়নি — চূড়ান্ত দাম যাচাই করে জানানো হবে।"
                    : "চূড়ান্ত দাম টিয়ার ও স্টক অনুযায়ী নির্ধারিত হবে।"}
                </p>
                <button
                  type="button"
                  onClick={onSend}
                  className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gold px-6 text-sm font-bold text-brand-deep shadow-lg shadow-gold/25 transition hover:bg-gold-light active:scale-[0.99]"
                >
                  <MessageCircle size={17} />
                  Send Quote
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-1.5 w-full py-1.5 text-center font-bengali text-xs font-semibold text-stone-warm transition hover:text-brand"
                >
                  আরও কিছু যোগ করবেন? ফিরে যান
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ── pgw-2 confirm: "Are you sure to send this quote to AL-KAWSAR?" ────────── */

export function ConfirmSend({
  open,
  lines,
  itemCount,
  totalQty,
  whatsapp,
  email,
  onBack,
  onSent,
}: {
  open: boolean;
  lines: QuoteLine[];
  itemCount: number;
  totalQty: number;
  whatsapp: string;
  email: string;
  onBack: () => void;
  onSent: () => void;
}) {
  useLockBody(open);
  const { total } = useMemo(() => quoteTotal(lines), [lines]);
  const message = useMemo(
    () => buildQuoteMessage(lines, total, quoteTotal(lines).hasUnpriced),
    [lines, total]
  );

  function sendVia(channel: "whatsapp" | "email") {
    if (channel === "whatsapp" && whatsapp) {
      window.open(whatsappQuoteLink(whatsapp, message), "_blank", "noopener,noreferrer");
    } else if (channel === "email" && email) {
      window.location.href = mailtoQuoteLink(email, message);
    }
    onSent();
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 overflow-y-auto bg-cream"
          role="dialog"
          aria-modal="true"
          aria-label="কোটেশন পাঠানো নিশ্চিত করুন"
        >
          {/* brand, top-left — like the mockup */}
          <div className="absolute left-5 top-5 z-10">
            <p className="font-display text-xl font-bold tracking-[0.14em] text-brand-deep">
              AL-KAWSAR
            </p>
            <p className="mt-0.5 max-w-[190px] font-bengali text-[11px] font-semibold leading-snug text-stone-warm">
              সততার সাথে সংগৃহীত। বিশ্বাসের সাথে বিক্রি।
            </p>
          </div>

          {/* palm on the right edge */}
          <img
            src={withBasePath(PALM_SRC)}
            alt=""
            aria-hidden
            className="pointer-events-none absolute bottom-0 right-0 h-[68%] max-w-[46vw] object-contain object-bottom opacity-95 sm:h-[86%]"
          />

          <div className="relative flex min-h-full items-center justify-center px-5 py-20">
            <motion.div
              initial={{ y: 40, opacity: 0, scale: 0.97 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 40, opacity: 0, scale: 0.97 }}
              transition={{ type: "spring", stiffness: 260, damping: 26 }}
              className="w-full max-w-sm rounded-[2.2rem] bg-brand p-7 pt-12 text-center shadow-2xl shadow-brand/40 sm:p-8 sm:pt-12"
            >
              {/* white quote bubble embedded at the top */}
              <div className="absolute -top-7 left-1/2 flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-full bg-cream shadow-lg">
                <Quote size={22} className="text-brand" />
              </div>

              <p className="font-bengali text-lg font-bold leading-relaxed text-cream">
                আপনি নিশ্চিত এই কোটেশনটি
                <br />
                AL-KAWSAR-এ পাঠাতে চান?
              </p>
              <p className="mt-1 text-[11px] font-semibold tracking-wide text-cream/60">
                Are you sure to send this quote?
              </p>

              <div className="mx-auto mt-4 inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-full border border-gold/30 bg-brand-deep/50 px-4 py-2 text-[11px]">
                <span className="font-bengali font-bold text-gold-light">
                  {toBn(itemCount)} আইটেম · {toBn(totalQty)} ইউনিট
                </span>
                <span className="text-cream/40">·</span>
                <span className="font-bengali font-bold text-gold-light">
                  আনুমানিক {formatTaka(total)}
                </span>
              </div>

              {/* Send (primary = WhatsApp, like the mockup capsule) */}
              {whatsapp ? (
                <button
                  type="button"
                  onClick={() => sendVia("whatsapp")}
                  className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-cream text-sm font-bold text-brand transition hover:bg-white active:scale-[0.98]"
                >
                  <MessageCircle size={17} />
                  Send
                </button>
              ) : email ? (
                <button
                  type="button"
                  onClick={() => sendVia("email")}
                  className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-cream text-sm font-bold text-brand transition hover:bg-white active:scale-[0.98]"
                >
                  <Mail size={17} />
                  Send
                </button>
              ) : (
                <a
                  href={`tel:${PHONE_TEL}`}
                  className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-cream text-sm font-bold text-brand transition hover:bg-white active:scale-[0.98]"
                >
                  সরাসরি কল করুন
                </a>
              )}

              {/* alternate channel */}
              {whatsapp && email && (
                <button
                  type="button"
                  onClick={() => sendVia("email")}
                  className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-cream/30 text-sm font-semibold text-cream transition hover:border-gold hover:text-gold-light active:scale-[0.98]"
                >
                  <Mail size={15} />
                  অথবা Email-এ পাঠান
                </button>
              )}

              <button
                type="button"
                onClick={onBack}
                className="mt-3.5 w-full py-1 text-center font-bengali text-xs font-semibold text-cream/60 transition hover:text-cream"
              >
                না, আরও কিছু যোগ করব
              </button>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ── thanks screen (after the quote is sent) ──────────────────────────────── */

export function ThanksView({
  onNewQuote,
}: {
  onNewQuote: () => void;
}) {
  useLockBody(true);
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 overflow-y-auto bg-cream"
      role="dialog"
      aria-modal="true"
      aria-label="ধন্যবাদ"
    >
      {/* palm on the right edge */}
      <img
        src={withBasePath(PALM_SRC)}
        alt=""
        aria-hidden
        className="pointer-events-none absolute bottom-0 right-0 h-[62%] max-w-[44vw] object-contain object-bottom opacity-90 sm:h-[80%]"
      />

      <div className="relative flex min-h-full items-center justify-center px-5 py-16">
        <motion.div
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 24, delay: 0.08 }}
          className="w-full max-w-sm text-center"
        >
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", stiffness: 300, damping: 15, delay: 0.25 }}
            className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-brand shadow-xl shadow-brand/30"
          >
            <Check size={40} strokeWidth={2.6} className="text-gold-light" />
          </motion.span>

          <h2 className="mt-5 font-bengali text-3xl font-bold text-brand">ধন্যবাদ!</h2>
          <p className="mt-2 font-bengali text-sm leading-relaxed text-stone-warm">
            আপনার কোটেশন AL-KAWSAR-এ পাঠানো হয়েছে।
            <br />
            আমরা খুব শীঘ্রই যোগাযোগ করব ইনশাআল্লাহ।
          </p>
          <p className="mt-2 text-[11px] leading-relaxed text-stone-warm/80">
            অ্যাপ খুলে না গেলে Send বাটনে আরেকবার চাপ দিয়ে নিশ্চিত করুন।
          </p>

          <div className="mt-7 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onNewQuote}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-gold px-6 text-sm font-bold text-brand-deep shadow-lg shadow-gold/25 transition hover:bg-gold-light active:scale-[0.98]"
            >
              নতুন কোটেশন শুরু করুন
            </button>
            <Link
              href="/"
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-brand/30 px-6 text-sm font-semibold text-brand transition hover:border-brand hover:bg-brand/5 active:scale-[0.98]"
            >
              হোমে ফিরুন
            </Link>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}
