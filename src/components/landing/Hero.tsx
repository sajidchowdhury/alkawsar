"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { BadgeCheck, PackageOpen, ScrollText, Truck } from "lucide-react";
import LogoMark from "./LogoMark";

const WORD = "AL-KAWSAR".split("");

const FLOATING_DATES = [
  { left: "8%", top: "18%", size: 26, duration: 5.5, delay: 0 },
  { left: "86%", top: "26%", size: 20, duration: 6.5, delay: 0.8 },
  { left: "14%", top: "58%", size: 18, duration: 7, delay: 1.4 },
  { left: "80%", top: "62%", size: 24, duration: 5, delay: 0.5 },
  { left: "50%", top: "10%", size: 14, duration: 8, delay: 2 },
];

function FloatingDate({ left, top, size, duration, delay }: (typeof FLOATING_DATES)[number]) {
  return (
    <motion.div
      className="absolute pointer-events-none"
      style={{ left, top }}
      animate={{ y: [0, -14, 0], rotate: [0, 8, 0] }}
      transition={{ duration, delay, repeat: Infinity, ease: "easeInOut" }}
      aria-hidden
    >
      <svg width={size} height={size * 1.5} viewBox="0 0 20 30">
        <ellipse cx="10" cy="15" rx="8" ry="13" fill="#C9A961" opacity="0.85" />
        <ellipse cx="7.5" cy="11" rx="2.6" ry="6" fill="#E0C892" opacity="0.9" />
      </svg>
    </motion.div>
  );
}

export default function Hero() {
  return (
    <section
      className="relative overflow-hidden bg-gradient-to-b from-brand-deep via-brand to-brand"
      aria-label="ভূমিকা"
    >
      {/* ambient glows + grain */}
      <div className="absolute inset-0 ak-grain" aria-hidden />
      <div
        className="absolute -top-24 -right-20 h-72 w-72 rounded-full bg-gold/15 blur-3xl pointer-events-none"
        aria-hidden
      />
      <div
        className="absolute top-1/2 -left-24 h-72 w-72 rounded-full bg-gold/10 blur-3xl pointer-events-none"
        aria-hidden
      />
      {FLOATING_DATES.map((d, i) => (
        <FloatingDate key={i} {...d} />
      ))}

      <div className="relative max-w-xl md:max-w-3xl mx-auto px-5 pt-12 pb-10 text-center">
        {/* season badge */}
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-[11px] sm:text-xs font-semibold tracking-wider text-gold-light"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-gold animate-ak-pulse-dot" aria-hidden />
          প্রিমিয়াম খেজুর · সুক্কারি · শামিয়া · পাইকারি সরবরাহ
        </motion.div>

        {/* animated logo */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6 }}
          className="mt-7 flex justify-center"
        >
          <LogoMark size={112} animated />
        </motion.div>

        {/* wordmark */}
        <h1 className="mt-4 font-display text-4xl sm:text-5xl font-semibold text-cream tracking-[0.16em]">
          {WORD.map((ch, i) => (
            <motion.span
              key={i}
              className="inline-block"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 + i * 0.045, duration: 0.4 }}
            >
              {ch}
            </motion.span>
          ))}
        </h1>

        {/* tagline */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.9, duration: 0.6 }}
          className="mt-3 font-bengali font-bold text-lg sm:text-xl text-gold-light"
        >
          সততার সাথে সংগৃহীত। বিশ্বাসের সাথে বিক্রি।
        </motion.p>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.05, duration: 0.6 }}
          className="mt-2 text-sm text-cream/75 max-w-md mx-auto leading-relaxed"
        >
          সরাসরি ইমপোর্টার সূত্র থেকে সুক্কারি, শামিয়াসহ প্রিমিয়াম খেজুর — গ্রেড যা বলি, ঠিক তা-ই পাবেন।
          পছন্দের পণ্য বেছে কোটেশন চান, সাড়া পাবেন দ্রুত।
        </motion.p>

        {/* CTAs */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.2, duration: 0.5 }}
          className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3"
        >
          <Link
            href="/quotation"
            className="group inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-gold px-7 py-3 font-bold text-sm text-brand-deep shadow-lg shadow-gold/20 transition hover:bg-gold-light hover:shadow-gold/30 active:scale-[0.98]"
          >
            <ScrollText size={16} className="transition-transform group-hover:-rotate-6" />
            Quotation
            <span className="hidden font-bengali text-[11px] font-semibold text-brand-deep/70 sm:inline">
              — কোটেশন নিন
            </span>
          </Link>
          <Link
            href="/box-builder"
            className="group inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-full border border-gold/60 bg-gold/10 px-7 py-3 font-bold text-sm text-gold-light shadow-lg shadow-gold/10 transition hover:bg-gold hover:text-brand-deep hover:shadow-gold/30 active:scale-[0.98]"
          >
            <PackageOpen size={16} className="transition-transform group-hover:-rotate-6" />
            নিজের বক্স সাজান
            <span className="hidden font-bengali text-[11px] font-semibold text-gold-light/70 group-hover:text-brand-deep/70 sm:inline">
              — বক্স বিল্ডার
            </span>
          </Link>
        </motion.div>

        {/* trust chips */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.4, duration: 0.6 }}
          className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-cream/70"
        >
          <span className="inline-flex items-center gap-1.5">
            <BadgeCheck size={14} className="text-gold" /> যাচাইযোগ্য গ্রেড
          </span>
          <span className="inline-flex items-center gap-1.5">
            <PackageOpen size={14} className="text-gold" /> নিজের বক্স সাজান
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Truck size={14} className="text-gold" /> নির্ভরযোগ্য ডেলিভারি
          </span>
        </motion.div>

      </div>

      {/* wave divider into cream */}
      <div className="relative" aria-hidden>
        <svg
          viewBox="0 0 1440 70"
          preserveAspectRatio="none"
          className="block w-full h-[46px] text-cream"
          fill="currentColor"
        >
          <path d="M0,40 C240,70 480,10 720,30 C960,50 1200,20 1440,45 L1440,70 L0,70 Z" />
        </svg>
      </div>
    </section>
  );
}
