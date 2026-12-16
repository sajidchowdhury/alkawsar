"use client";

// ─── /box-builder — "নিজের বক্স সাজান" wizard ────────────────────────────────
// Ported from the approved dates-box-builder.html concept, now fully dynamic:
// packages, date varieties, ribbons, fees and delivery tiers all come from the
// database and are managed from the owner panel. Orders land in the DB (the
// owner sees them in the panel) with a one-tap WhatsApp handoff.

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Check, CheckCircle2, ChevronLeft, ChevronRight, Copy, Loader2, Minus, Navigation, Package, Phone, Plus, ShoppingCart, X } from "lucide-react";
import { toast } from "sonner";
import { withBasePath } from "@/lib/base-path";
import { toBn } from "@/lib/bn";
import { cn } from "@/lib/utils";
import LogoMark from "@/components/landing/LogoMark";
import { BoxPreview, PackageIcon, RibbonSwatch, dateImageSrc } from "./box-visuals";
import {
  deliveryCostFor,
  fruitSwatch,
  weightLabelBn,
  type BoxBuilderPublicData,
  type BoxCartLine,
  type PublicBoxDate,
} from "@/lib/box-types";

const CART_KEY = "ak_box_cart_v1";

type DrawerView = "cart" | "checkout" | "success";

type PlacedOrder = {
  orderId: string;
  boxTotal: number;
  delivery: number;
  deliveryKg: number;
  grandTotal: number;
  whatsapp: string;
  emailed: boolean;
  waText: string;
};

const money = (n: number) => `৳${Math.round(n).toLocaleString("en-IN")}`;

function normalizePhone(p: string): string | null {
  const s = String(p || "").replace(/[\s\-()+.]/g, "");
  if (/^8801[3-9]\d{8}$/.test(s)) return `0${s.slice(3)}`;
  if (/^01[3-9]\d{8}$/.test(s)) return s;
  return null;
}

export default function BoxBuilderClient() {
  const [data, setData] = useState<BoxBuilderPublicData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  // wizard state
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [pkgId, setPkgId] = useState<string | null>(null);
  const [sizeIdx, setSizeIdx] = useState<number | null>(null);
  const [mix, setMix] = useState<Record<string, number>>({});
  const [chambers, setChambers] = useState<(string | null)[]>([]);
  const [ribbonId, setRibbonId] = useState("");
  const [cardText, setCardText] = useState("");
  const [cart, setCart] = useState<BoxCartLine[]>([]);

  // cart drawer / checkout
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [view, setView] = useState<DrawerView>("cart");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [phoneErr, setPhoneErr] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [lastOrder, setLastOrder] = useState<PlacedOrder | null>(null);

  // date detail modal
  const [modalDate, setModalDate] = useState<PublicBoxDate | null>(null);

  // carousels (packaging / dates) + Google-Maps location capture
  const pkgTrack = useRef<HTMLDivElement>(null);
  const [pkgActive, setPkgActive] = useState(0);
  const [pkgCanPrev, setPkgCanPrev] = useState(false);
  const [pkgCanNext, setPkgCanNext] = useState(false);
  const dateTrack = useRef<HTMLDivElement>(null);
  const [dateActive, setDateActive] = useState(0);
  const [dateCanPrev, setDateCanPrev] = useState(false);
  const [dateCanNext, setDateCanNext] = useState(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [locating, setLocating] = useState(false);
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);

  const config = data?.config;
  const stepKg = config?.stepKg ?? 0.25;
  const packages = useMemo(() => data?.packages ?? [], [data]);
  const dates = useMemo(() => data?.dates ?? [], [data]);
  const ribbons = useMemo(() => data?.ribbons ?? [], [data]);
  const tiers = useMemo(() => config?.deliveryTiers ?? [], [config]);

  const pkg = packages.find((p) => p.id === pkgId) ?? null;
  const size = pkg && sizeIdx !== null ? pkg.sizes[sizeIdx] : undefined;
  const chamberMode = (pkg?.chambers ?? 0) > 0;
  const capKg = size?.kg ?? 0;
  const capUnits = size ? (chamberMode ? pkg!.chambers : Math.round(capKg / stepKg)) : 0;
  const filledKg = chamberMode ? chambers.filter(Boolean).length * stepKg : Object.values(mix).reduce((a, b) => a + b, 0);
  const units = size ? (chamberMode ? chambers.filter(Boolean).length : Math.round(filledKg / stepKg)) : 0;
  const full = Boolean(size) && units >= capUnits && units > 0;

  const ribbon = ribbons.find((r) => r.id === ribbonId) ?? null;
  const ribbonFee = (config?.ribbonCardFee ?? 0) + (ribbon?.price ?? 0);
  const wrapCost = ribbonId || cardText.trim() ? ribbonFee : 0;
  const datesCost = chamberMode
    ? dates.reduce((acc, d) => {
        const n = chambers.filter((c) => c === d.id).length;
        return acc + Math.round(d.pricePerKg * n * stepKg);
      }, 0)
    : Object.entries(mix).reduce((acc, [id, kg]) => {
        const d = dates.find((x) => x.id === id);
        return acc + (d ? Math.round(d.pricePerKg * kg) : 0);
      }, 0);
  const boxTotal = size ? datesCost + size.price + wrapCost : 0;

  const cartTotal = cart.reduce((a, c) => a + c.total, 0);
  const deliveryKgTotal = cart.reduce((a, c) => a + c.sizeKg, 0);
  const deliveryCost = deliveryCostFor(deliveryKgTotal, tiers);
  const grandTotal = cartTotal + deliveryCost;

  const nameOf = useCallback((id: string) => dates.find((d) => d.id === id)?.nameBn ?? "—", [dates]);
  const colorOf = useCallback((id: string) => dates.find((d) => d.id === id)?.color ?? "#6b4423", [dates]);

  // ── data + cart restore ────────────────────────────────────────────────────
  const load = useCallback(() => {
    setLoading(true);
    let alive = true;
    fetch(withBasePath("/api/box-builder"), { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: BoxBuilderPublicData | null) => {
        // A failed fetch must NOT look like "feature disabled" — it gets its
        // own error state with a retry button.
        if (alive) {
          setData(json);
          setLoadFailed(!json);
        }
      })
      .catch(() => {
        if (alive) setLoadFailed(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const cancel = load();
    // restore the saved cart on the next tick (avoids sync setState in the effect)
    const t = setTimeout(() => {
      try {
        const saved = JSON.parse(localStorage.getItem(CART_KEY) ?? "[]");
        if (Array.isArray(saved) && saved.length > 0) setCart(saved as BoxCartLine[]);
      } catch {
        /* ignore */
      }
    }, 0);
    return () => {
      cancel();
      clearTimeout(t);
    };
  }, [load]);

  const saveCart = (next: BoxCartLine[]) => {
    setCart(next);
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  // body scroll lock while drawer/modal is open
  useEffect(() => {
    const lock = drawerOpen || modalDate;
    document.body.style.overflow = lock ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [drawerOpen, modalDate]);

  // ── actions ────────────────────────────────────────────────────────────────
  function selectPackage(id: string, idx: number | null = null) {
    if (pkgId !== id) {
      const had = Object.keys(mix).length > 0 || chambers.filter(Boolean).length > 0;
      setPkgId(id);
      const p = packages.find((x) => x.id === id);
      // A size chip click carries its own index; otherwise start at the first size.
      const chosen = idx !== null && p?.sizes[idx] ? idx : p && p.sizes.length > 0 ? 0 : null;
      setSizeIdx(chosen);
      setMix({});
      setChambers(new Array((p?.chambers ?? 0) || 4).fill(null));
      if (had) toast.info("প্যাকেজিং বদলেছে — আগের ভরাট মুছে গেছে");
    } else if (idx !== null && idx !== sizeIdx) {
      const had = Object.keys(mix).length > 0 || chambers.filter(Boolean).length > 0;
      setSizeIdx(idx);
      setMix({});
      setChambers(new Array((pkg?.chambers ?? 0) || 4).fill(null));
      if (had) toast.info("সাইজ বদলেছে — খেজুর খালি করা হয়েছে");
    }
  }

  function addDate(id: string) {
    if (!size) {
      toast.warning("প্রথমে প্যাকেজিং বাছাই করুন");
      return;
    }
    if (chamberMode) {
      const idx = chambers.indexOf(null);
      if (idx < 0) {
        toast.warning("সব চেম্বার পূর্ণ!");
        return;
      }
      const next = [...chambers];
      next[idx] = id;
      setChambers(next);
    } else {
      const rem = capKg - filledKg;
      if (rem < stepKg - 1e-9) {
        toast.warning("বক্স পূর্ণ!");
        return;
      }
      setMix((m) => ({ ...m, [id]: Math.round(((m[id] ?? 0) + Math.min(stepKg, rem)) * 1000) / 1000 }));
    }
  }

  function subDate(id: string) {
    if (chamberMode) {
      const next = [...chambers];
      for (let i = next.length - 1; i >= 0; i -= 1) {
        if (next[i] === id) {
          next[i] = null;
          break;
        }
      }
      setChambers(next);
    } else {
      setMix((m) => {
        if (!m[id]) return m;
        const v = Math.round((m[id] - stepKg) * 1000) / 1000;
        const next = { ...m };
        if (v <= 0) delete next[id];
        else next[id] = v;
        return next;
      });
    }
  }

  function fillDate(id: string) {
    if (!size) {
      toast.warning("প্রথমে প্যাকেজিং বাছাই করুন");
      return;
    }
    if (chamberMode) {
      if (!chambers.includes(null)) {
        toast.warning("সব চেম্বার পূর্ণ!");
        return;
      }
      setChambers(chambers.map((c) => c || id));
    } else {
      const rem = capKg - filledKg;
      if (rem <= 0) {
        toast.warning("বক্স পূর্ণ!");
        return;
      }
      setMix((m) => ({ ...m, [id]: Math.round(((m[id] ?? 0) + rem) * 1000) / 1000 }));
    }
  }

  function clearBox() {
    setMix({});
    setChambers(new Array(chamberMode ? pkg!.chambers : 4).fill(null));
  }

  // ── wizard navigation ─────────────────────────────────────────────────
  function goStep(n: 1 | 2 | 3) {
    setStep(n);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const remainingText = size
    ? chamberMode
      ? `${toBn(Math.max(0, capUnits - units))}টি চেম্বার বাকি`
      : `${weightLabelBn(Math.max(0, capKg - filledKg), toBn)} বাকি`
    : "";

  // what the primary nav button does right now (shared by mobile dock + desktop bar)
  const dockNext: { label: string; disabled: boolean; go: (() => void) | null } = (() => {
    if (!size) return { label: "প্যাকেজ বাছুন", disabled: false, go: () => goStep(1) };
    if (!full) {
      if (step === 1) return { label: "খেজুর দিন", disabled: false, go: () => goStep(2) };
      return { label: remainingText || "বক্স পূরণ করুন", disabled: true, go: null };
    }
    if (step < 3) return { label: "সাজসজ্জা →", disabled: false, go: () => goStep(3) };
    return { label: "কার্টে যোগ করুন ✓", disabled: false, go: addToCart };
  })();

  const stepMeta = [
    { n: 1, label: "প্যাকেজিং", done: Boolean(size) },
    { n: 2, label: "খেজুর বাছাই", done: full },
    { n: 3, label: "রিবন ও কার্ড", done: Boolean(ribbonId || cardText.trim()) },
  ] as const;

  // ── carousels — scroll-snap tracks with peeking neighbours ─────────────
  function centerKid(el: HTMLElement, kid: HTMLElement, smooth = true) {
    el.scrollTo({ left: kid.offsetLeft - (el.clientWidth - kid.offsetWidth) / 2, behavior: smooth ? "smooth" : "auto" });
  }

  function trackGo(track: React.RefObject<HTMLDivElement | null>, i: number) {
    const el = track.current;
    if (!el) return;
    const kid = (el.children[Math.max(0, Math.min(el.children.length - 1, i))] as HTMLElement) ?? null;
    if (kid) centerKid(el, kid);
  }

  function trackOnScroll(
    el: HTMLDivElement,
    setActive: (i: number) => void,
    setCanPrev: (v: boolean) => void,
    setCanNext: (v: boolean) => void,
    onSettle?: (i: number) => void
  ) {
    const kids = Array.from(el.children) as HTMLElement[];
    if (!kids.length) return;
    const center = el.scrollLeft + el.clientWidth / 2;
    let best = 0;
    let bd = Infinity;
    kids.forEach((k, i) => {
      const d = Math.abs(k.offsetLeft + k.offsetWidth / 2 - center);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    setActive(best);
    setCanPrev(el.scrollLeft > 6);
    setCanNext(el.scrollLeft < el.scrollWidth - el.clientWidth - 6);
    if (onSettle) {
      if (settleTimer.current) clearTimeout(settleTimer.current);
      settleTimer.current = setTimeout(() => onSettle(best), 350);
    }
  }

  function pkgOnScroll() {
    const el = pkgTrack.current;
    if (!el) return;
    trackOnScroll(el, setPkgActive, setPkgCanPrev, setPkgCanNext, (i) => {
      // swiping settles on a package → select it (mirrors a tap on the card)
      const p = packages[i];
      if (p && p.id !== pkgId) selectPackage(p.id);
    });
  }

  function dateOnScroll() {
    const el = dateTrack.current;
    if (!el) return;
    trackOnScroll(el, setDateActive, setDateCanPrev, setDateCanNext);
  }

  // pre-select the first package so the live box is never empty on arrival
  useEffect(() => {
    if (!pkgId && packages.length > 0) selectPackage(packages[0].id);
  }, [packages]);

  // keep the packaging carousel centered on the chosen package
  useEffect(() => {
    if (step !== 1) return;
    const el = pkgTrack.current;
    if (!el) return;
    const i = packages.findIndex((p) => p.id === pkgId);
    const kid = (el.children[i >= 0 ? i : 0] as HTMLElement) ?? null;
    if (kid) centerKid(el, kid, false);
  }, [step, pkgId, packages]);

  function addToCart() {
    if (!size || !pkg || !full) return;
    let items: BoxCartLine["items"];
    if (chamberMode) {
      const counts: Record<string, number> = {};
      chambers.forEach((c) => {
        if (c) counts[c] = (counts[c] ?? 0) + 1;
      });
      items = Object.entries(counts).map(([id, n]) => ({
        dateId: id,
        name: nameOf(id),
        kg: Math.round(n * stepKg * 1000) / 1000,
        total: Math.round((dates.find((d) => d.id === id)?.pricePerKg ?? 0) * n * stepKg),
      }));
    } else {
      items = Object.entries(mix).map(([id, kg]) => ({
        dateId: id,
        name: nameOf(id),
        kg,
        total: Math.round((dates.find((d) => d.id === id)?.pricePerKg ?? 0) * kg),
      }));
    }
    const line: BoxCartLine = {
      packageId: pkg.id,
      packageName: pkg.nameBn,
      icon: pkg.icon,
      chambers: pkg.chambers,
      sizeKg: size.kg,
      containerPrice: size.price,
      datesCost,
      items,
      ribbonId,
      ribbonName: ribbon?.nameBn ?? "",
      ribbonPrice: ribbon?.price ?? 0,
      cardText: cardText.trim(),
      wrapTotal: wrapCost,
      total: boxTotal,
    };
    saveCart([...cart, line]);
    setMix({});
    setChambers(new Array(chamberMode ? pkg.chambers : 4).fill(null));
    setCardText("");
    setRibbonId("");
    setStep(1);
    toast.success("কার্টে যোগ হয়েছে ✓ — পরের বক্স সাজান, বা কার্টে যান");
  }

  function removeFromCart(i: number) {
    saveCart(cart.filter((_, idx) => idx !== i));
  }

  function openDrawer(v: DrawerView = "cart") {
    setView(v);
    setDrawerOpen(true);
  }

  async function placeOrder() {
    const clean = normalizePhone(phone);
    if (!clean) {
      setPhoneErr(true);
      return;
    }
    setPhoneErr(false);
    setPlacing(true);
    try {
      const res = await fetch(withBasePath("/api/box-builder/order"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone: clean,
          address,
          boxes: cart.map((c) => ({
            packageId: c.packageId,
            sizeIdx: sizeIndexOf(c),
            items: c.items.map((it) => ({ dateId: it.dateId, kg: it.kg })),
            ribbonId: c.ribbonId,
            cardText: c.cardText,
          })),
        }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        orderId?: string;
        boxTotal?: number;
        delivery?: number;
        deliveryKg?: number;
        grandTotal?: number;
        whatsapp?: string;
        emailed?: boolean;
      };
      if (!res.ok || !json.ok || !json.orderId) {
        toast.error(json.error ?? "অর্ডার নেওয়া যায়নি — আবার চেষ্টা করুন");
        return;
      }
      setLastOrder({
        orderId: json.orderId,
        boxTotal: json.boxTotal ?? cartTotal,
        delivery: json.delivery ?? deliveryCost,
        deliveryKg: json.deliveryKg ?? deliveryKgTotal,
        grandTotal: json.grandTotal ?? grandTotal,
        whatsapp: json.whatsapp ?? "",
        emailed: Boolean(json.emailed),
        // build the WhatsApp handoff text now, while the cart is still loaded
        waText: buildOrderText(cart, {
          orderId: json.orderId,
          name,
          phone: clean,
          address,
          boxTotal: json.boxTotal ?? cartTotal,
          delivery: json.delivery ?? deliveryCost,
          deliveryKg: json.deliveryKg ?? deliveryKgTotal,
          grandTotal: json.grandTotal ?? grandTotal,
        }),
      });
      saveCart([]);
      setView("success");
    } catch {
      toast.error("নেটওয়ার্ক সমস্যা — আবার চেষ্টা করুন");
    } finally {
      setPlacing(false);
    }
  }

  /** Map a stored cart line back to its size index for the order payload. */
  function sizeIndexOf(line: BoxCartLine): number {
    const p = packages.find((x) => x.id === line.packageId);
    if (!p) return 0;
    const idx = p.sizes.findIndex((s) => Math.abs(s.kg - line.sizeKg) < 1e-9);
    return idx >= 0 ? idx : 0;
  }

  type OrderSummary = {
    orderId: string;
    name: string;
    phone: string;
    address: string;
    boxTotal: number;
    delivery: number;
    deliveryKg: number;
    grandTotal: number;
  };

  /** Pure helper — called at order-placement time while the cart is still loaded. */
  function buildOrderText(boxes: BoxCartLine[], o: OrderSummary): string {
    const lines: string[] = [];
    lines.push(`নতুন অর্ডার ${o.orderId} — AL-KAWSAR বক্স বিল্ডার`);
    lines.push("সময়: " + new Date().toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }));
    if (o.name.trim()) lines.push(`নাম: ${o.name.trim()}`);
    lines.push(`ফোন: ${o.phone}`);
    if (o.address.trim()) lines.push(`ঠিকানা: ${o.address.trim()}`);
    lines.push("----------------------");
    boxes.forEach((b, i) => {
      lines.push(`বক্স ${toBn(i + 1)}: ${b.packageName} ${weightLabelBn(b.sizeKg, toBn)}`);
      b.items.forEach((it) => lines.push(` • ${it.name} — ${weightLabelBn(it.kg, toBn)} = ${money(it.total)}`));
      lines.push(
        ` খেজুর ${money(b.datesCost)}${b.containerPrice ? ` + প্যাকেজিং ${money(b.containerPrice)}` : ""}${b.wrapTotal ? ` + সাজসজ্জা ${money(b.wrapTotal)}` : ""} = ${money(b.total)}`
      );
      if (b.ribbonName) lines.push(` রিবন: ${b.ribbonName}`);
      if (b.cardText) lines.push(` কার্ডে লেখা: "${b.cardText}"`);
    });
    lines.push("----------------------");
    lines.push(`মোট (${toBn(boxes.length)} বক্স): ${money(o.boxTotal)}`);
    lines.push(`ডেলিভারি (মোট ${weightLabelBn(o.deliveryKg, toBn)}): ${money(o.delivery)}`);
    lines.push(`সর্বমোট পরিশোধ: ${money(o.grandTotal)}`);
    lines.push("পেমেন্ট: বিকাশ / ক্যাশ অন ডেলিভারি (ফোনে নিশ্চিত হবে)");
    return lines.join("\n");
  }

  function copyOrder() {
    if (!lastOrder) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(lastOrder.waText)
        .then(() => toast.success("কপি হয়েছে ✓"))
        .catch(() => toast.error("কপি করা যায়নি"));
    } else {
      toast.error("এই ব্রাউজারে কপি করা যাবে না");
    }
  }

  /** Google-Maps assisted address: GPS → readable address into the box,
   * plus a live map preview and a pin link for the delivery man. */
  async function useMyLocation() {
    if (!("geolocation" in navigator)) {
      toast.error("এই ব্রাউজারে লোকেশন সাপোর্ট নেই — ঠিকানা হাতে লিখুন");
      return;
    }
    setLocating(true);
    try {
      const pos = await new Promise<GeolocationPosition>((res, rej) =>
        navigator.geolocation.getCurrentPosition(res, rej, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 })
      );
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      setGeo({ lat, lng });
      let filled = "";
      try {
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=bn`, {
          headers: { Accept: "application/json" },
        });
        if (r.ok) {
          const j = (await r.json()) as { display_name?: string };
          filled = String(j.display_name ?? "")
            .split(",")
            .slice(0, 6)
            .join(",")
            .trim();
        }
      } catch {
        /* geocoder unreachable — the coordinates still work */
      }
      const pin = `https://maps.google.com/?q=${lat.toFixed(6)},${lng.toFixed(6)}`;
      const text = `${filled ? `${filled} — ` : ""}📍 Google Maps: ${pin}`;
      setAddress(text.slice(0, 200));
      toast.success("লোকেশন যোগ হয়েছে ✓ — প্রয়োজনে ঠিকানা এডিট করুন");
    } catch {
      toast.error("লোকেশন নেওয়া যায়নি — পারমিশন দিন বা ঠিকানা হাতে লিখুন");
    } finally {
      setLocating(false);
    }
  }

  // ── loading / failed / disabled states ─────────────────────────────────────
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-cream text-stone-warm">
        <Loader2 className="animate-spin" size={28} />
      </div>
    );
  }

  // API failed (server error / bad deploy) — distinct from "feature is off".
  if (!data || !config) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-6 text-center">
        <LogoMark size={72} />
        <h1 className="mt-5 font-bengali text-xl font-bold text-brand">বক্স বিল্ডার লোড করা যায়নি</h1>
        <p className="mt-2 max-w-sm font-bengali text-sm text-stone-warm">
          সার্ভারে সাময়িক সমস্যা হচ্ছে। ইন্টারনেট সংযোগ ঠিক আছে কি না দেখে আবার চেষ্টা করুন — সমস্যা থাকলে আমাদের জানাবেন।
        </p>
        <button
          type="button"
          onClick={load}
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-brand px-6 py-3 font-bengali text-sm font-bold text-cream shadow-lg shadow-brand/25 transition hover:bg-brand-deep active:scale-[0.98]"
        >
          আবার চেষ্টা করুন
        </button>
        <Link
          href="/"
          className="mt-3 font-bengali text-sm font-semibold text-brand underline decoration-gold decoration-2 underline-offset-4 hover:text-brand-deep"
        >
          ক্যাটালগ দেখুন
        </Link>
      </div>
    );
  }

  if (!config.enabled) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-cream px-6 text-center">
        <LogoMark size={72} />
        <h1 className="mt-5 font-bengali text-xl font-bold text-brand">বক্স বিল্ডার এখন বন্ধ আছে</h1>
        <p className="mt-2 max-w-sm font-bengali text-sm text-stone-warm">
          আমরা শীঘ্রই আবার চালু করব। ততক্ষণে ক্যাটালগ দেখে কোটেশন নিতে পারেন।
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-gold px-6 py-3 font-bengali text-sm font-bold text-brand-deep shadow-lg shadow-gold/25"
        >
          <ArrowLeft size={16} />
          হোমপেজে ফিরুন
        </Link>
      </div>
    );
  }

  const noCatalog = packages.length === 0 || dates.length === 0;

  // ── main render ────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-cream pb-[88px] text-ink md:pb-28">
      {/* header */}
      <header className="bg-gradient-to-br from-brand-deep to-[#4a2e18] text-cream">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/" aria-label="হোমপেজে ফিরুন" className="shrink-0">
              <LogoMark size={44} />
            </Link>
            <div className="min-w-0">
              <h1 className="font-bengali text-base font-bold sm:text-lg">{config.titleBn}</h1>
              <p className="truncate text-[11px] text-gold-light/90 sm:text-xs">{config.subtitleBn}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/"
              className="hidden min-h-10 items-center gap-1.5 rounded-full border border-cream/25 px-4 font-bengali text-xs font-bold text-cream transition hover:border-gold hover:text-gold-light sm:inline-flex"
            >
              <ArrowLeft size={14} />
              হোম
            </Link>
            <button
              type="button"
              onClick={() => openDrawer("cart")}
              className="relative inline-flex min-h-10 items-center gap-2 rounded-full bg-cream px-4 font-bengali text-sm font-bold text-brand-deep transition hover:bg-white"
              aria-label="কার্ট খুলুন"
            >
              <ShoppingCart size={16} />
              কার্ট
              {cart.length > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brick px-1 text-[11px] font-bold text-white">
                  {toBn(cart.length)}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* steps bar — compact single-row stepper, never wraps on small screens */}
      <div className="mx-auto flex max-w-6xl flex-nowrap items-center gap-1.5 px-4 pb-1 pt-3.5">
        {stepMeta.map((s, i) => {
          const active = step === s.n;
          return (
            <Fragment key={s.n}>
              {i > 0 && (
                <span
                  className={cn("h-[2px] min-w-1.5 flex-1 rounded-full", stepMeta[i - 1].done || step > i ? "bg-gold" : "bg-gold/25")}
                  aria-hidden
                />
              )}
              <button
                type="button"
                onClick={() => goStep(s.n)}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full font-bengali transition",
                  active ? "bg-gold p-1 pr-3.5 text-white shadow-md shadow-gold/30" : s.done ? "p-1 text-brand" : "p-1 text-stone-warm"
                )}
                aria-current={active ? "step" : undefined}
              >
                <span
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold",
                    active ? "bg-white/25 text-white" : s.done ? "bg-brand text-white" : "border border-gold/30 bg-white"
                  )}
                >
                  {s.done && !active ? <Check size={13} /> : toBn(s.n)}
                </span>
                <span className={cn("text-[12.5px] font-bold", active ? "inline" : "hidden sm:inline")}>{s.label}</span>
              </button>
            </Fragment>
          );
        })}
        <span
          className={cn("h-[2px] min-w-1.5 flex-1 rounded-full", step === 3 && full ? "bg-gold" : "bg-gold/25")}
          aria-hidden
        />
        <button
          type="button"
          onClick={() => openDrawer("cart")}
          className="flex shrink-0 items-center gap-1.5 rounded-full p-1 font-bengali text-stone-warm transition hover:text-brand"
        >
          <span className="relative flex h-7 w-7 items-center justify-center rounded-full border border-gold/30 bg-white text-xs font-bold">
            {cart.length > 0 ? <Check size={13} className="text-brand" /> : toBn(4)}
            {cart.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brick px-0.5 text-[9px] font-bold text-white">
                {toBn(cart.length)}
              </span>
            )}
          </span>
          <span className="hidden text-[12.5px] font-bold sm:inline">অর্ডার</span>
        </button>
      </div>

      {noCatalog ? (
        <div className="mx-auto max-w-6xl px-4 py-16 text-center">
          <Package size={40} className="mx-auto text-gold-deep" />
          <p className="mt-3 font-bengali text-sm text-stone-warm">
            বক্সে ভরানোর পণ্য এখনো নেই — মালিক প্যানেলে পণ্য যোগ করে স্টক &quot;available&quot; ও বক্স বিল্ডার চালু রাখুন।
          </p>
        </div>
      ) : (
        <main className="mx-auto grid max-w-6xl gap-6 px-4 pb-11 pt-2 md:grid-cols-[minmax(0,1fr)_400px]">
          {/* ── left: wizard panes ── */}
          <section>
            {/* step 1 — packaging: center-stage carousel, neighbours peek from the sides */}
            {step === 1 && (
              <div>
                <h2 className="mb-3 mt-3.5 flex flex-wrap items-center gap-2.5 font-bengali text-lg font-bold">
                  <span className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-gold text-sm font-bold text-white">
                    {toBn(1)}
                  </span>
                  প্যাকেজিং বাছাই করুন
                  <span className="font-bengali text-xs font-normal text-stone-warm">স্লাইড করে সব বাক্স দেখুন</span>
                </h2>
                <div className="relative">
                  <div
                    ref={pkgTrack}
                    onScroll={pkgOnScroll}
                    className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth py-1"
                  >
                    {packages.map((p, i) => {
                      const sel = p.id === pkgId;
                      return (
                        <div
                          key={p.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => selectPackage(p.id)}
                          onKeyDown={(e) => e.key === "Enter" && selectPackage(p.id)}
                          className={cn(
                            "w-[62%] shrink-0 cursor-pointer snap-center rounded-2xl border-2 bg-linen p-3.5 text-center transition-all duration-300 sm:w-[52%] lg:w-[42%]",
                            i === pkgActive ? "scale-100" : "scale-[.94]",
                            sel
                              ? "border-gold bg-[#fff8ea] shadow-md shadow-gold/20"
                              : i === pkgActive
                                ? "border-gold/45 opacity-80"
                                : "border-gold/25 opacity-45"
                          )}
                        >
                          <PackageIcon icon={p.icon} className="mx-auto h-14 w-14" />
                          <p className="mt-1.5 font-bengali text-[15px] font-bold">
                            {p.nameBn}
                            {sel && (
                              <span className="ml-1.5 inline-flex items-center gap-0.5 rounded-full bg-gold px-2 py-0.5 align-[2px] text-[10px] font-bold text-white">
                                ✓ নির্বাচিত
                              </span>
                            )}
                          </p>
                          <p className="min-h-8 font-bengali text-xs text-stone-warm">{p.descBn}</p>
                          <div className="mt-1 flex flex-wrap justify-center gap-1" onClick={(e) => e.stopPropagation()}>
                            {p.sizes.map((s, si) => (
                              <button
                                key={si}
                                type="button"
                                onClick={() => selectPackage(p.id, si)}
                                className={cn(
                                  "min-w-[42%] flex-1 rounded-full border-[1.5px] bg-white px-1 py-1 text-xs font-semibold",
                                  sel && sizeIdx === si ? "border-gold bg-gold text-white" : "border-gold/30 text-gold-deep hover:border-gold"
                                )}
                              >
                                {toBn(s.kg)} কেজি
                              </button>
                            ))}
                          </div>
                          {p.chambers > 0 && (
                            <p className="mt-1.5 text-[10px] font-semibold text-brand">
                              {toBn(p.chambers)}টি চেম্বার · প্রতিটিতে {toBn(Math.round(stepKg * 1000))} গ্রাম
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {pkgCanPrev && (
                    <button
                      type="button"
                      onClick={() => trackGo(pkgTrack, pkgActive - 1)}
                      aria-label="আগের প্যাকেজিং"
                      className="absolute left-0 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-gold/30 bg-white/90 text-ink shadow-md backdrop-blur transition hover:bg-white active:scale-95"
                    >
                      <ChevronLeft size={17} />
                    </button>
                  )}
                  {pkgCanNext && (
                    <button
                      type="button"
                      onClick={() => trackGo(pkgTrack, pkgActive + 1)}
                      aria-label="পরের প্যাকেজিং"
                      className="absolute right-0 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-gold/30 bg-white/90 text-ink shadow-md backdrop-blur transition hover:bg-white active:scale-95"
                    >
                      <ChevronRight size={17} />
                    </button>
                  )}
                </div>
                {packages.length > 1 && (
                  <>
                    <div className="mt-3 flex items-center justify-center gap-1.5">
                      {packages.map((p, i) => (
                        <button
                          key={p.id}
                          type="button"
                          aria-label={p.nameBn}
                          onClick={() => trackGo(pkgTrack, i)}
                          className={cn("h-2 rounded-full transition-all", i === pkgActive ? "w-6 bg-gold" : "w-2 bg-gold/30 hover:bg-gold/60")}
                        />
                      ))}
                    </div>
                    <p className="mt-1.5 flex items-center justify-center gap-1 font-bengali text-[11px] text-stone-warm">
                      <motion.span animate={{ x: [-1, -4, -1] }} transition={{ repeat: Infinity, duration: 1.3 }} className="inline-block">
                        ←
                      </motion.span>
                      স্লাইড করে অন্য প্যাকেজিংও দেখুন
                      <motion.span animate={{ x: [1, 4, 1] }} transition={{ repeat: Infinity, duration: 1.3 }} className="inline-block">
                        →
                      </motion.span>
                    </p>
                  </>
                )}
              </div>
            )}

            {/* step 2 — dates: multi-card carousel, packaging chip always on top */}
            {step === 2 && (
              <div>
                <h2 className="mb-2.5 mt-3.5 flex flex-wrap items-center gap-2.5 font-bengali text-lg font-bold">
                  <span className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-gold text-sm font-bold text-white">
                    {toBn(2)}
                  </span>
                  খেজুর বাছাই করুন
                  <span className="font-bengali text-xs font-normal text-stone-warm">কেজিপ্রতি দাম · ছবিতে ক্লিক করে বড় করে দেখুন</span>
                </h2>

                {/* your packaging — always visible while picking dates */}
                {pkg && size && (
                  <button
                    type="button"
                    onClick={() => goStep(1)}
                    className="mb-2 flex items-center gap-2 rounded-full border border-gold/40 bg-white px-3 py-1.5 font-bengali text-xs font-bold text-ink shadow-sm transition hover:border-gold active:scale-[.98]"
                  >
                    <PackageIcon icon={pkg.icon} className="h-4.5 w-4.5" />
                    {pkg.nameBn} · {weightLabelBn(size.kg, toBn)}
                    <span className="font-normal text-stone-warm">— বদলাতে চাপুন</span>
                  </button>
                )}

                <div className="relative">
                  <div
                    ref={dateTrack}
                    onScroll={dateOnScroll}
                    className="no-scrollbar flex snap-x snap-mandatory gap-2.5 overflow-x-auto scroll-smooth py-1"
                  >
                    {dates.map((d) => {
                      const n = chamberMode ? chambers.filter((c) => c === d.id).length : (mix[d.id] ?? 0);
                      const sub =
                        chamberMode && n > 0
                          ? money(Math.round(d.pricePerKg * n * stepKg))
                          : !chamberMode && n > 0
                            ? money(Math.round(d.pricePerKg * n))
                            : "";
                      const imgSrc = dateImageSrc(d.id, d.color, d.hasImage, d.imageVersion, withBasePath);
                      return (
                        <div
                          key={d.id}
                          className={cn(
                            "w-[46%] shrink-0 snap-center rounded-2xl border-2 bg-linen p-2 transition sm:w-[31.5%] lg:w-[23.5%]",
                            n > 0 ? "border-gold bg-[#fff8ea]" : "border-gold/25"
                          )}
                        >
                          <button
                            type="button"
                            onClick={() => setModalDate(d)}
                            title="ছবি বড় করে দেখুন"
                            aria-label={`${d.nameBn} বড় করে দেখুন`}
                            className="relative block h-[86px] w-full overflow-hidden rounded-lg bg-gradient-to-br from-[#f2e2c4] to-[#e2c793] transition hover:opacity-90"
                          >
                            <img src={imgSrc} alt={d.nameBn} loading="lazy" className="h-full w-full object-cover" />
                            {d.originBn && (
                              <span className="absolute left-1 top-1 rounded-md bg-white/85 px-1.5 py-0.5 text-[9px] font-bold text-[#8a6f4d] backdrop-blur-sm">
                                {d.originBn}
                              </span>
                            )}
                          </button>
                          <p className="mt-1.5 truncate font-bengali text-[13px] font-bold">{d.nameBn}</p>
                          <p className="font-bengali text-xs font-bold text-gold-deep">{money(d.pricePerKg)} / কেজি</p>
                          {sub && (
                            <span className="mt-1 inline-block rounded-md bg-[#eef7f0] px-1.5 py-0.5 font-bengali text-[10.5px] font-bold text-brand">{sub}</span>
                          )}
                          <div className="mt-1.5 flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => subDate(d.id)}
                              disabled={n <= 0}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-gold/30 bg-white transition enabled:hover:border-gold enabled:hover:bg-[#fff8ea] disabled:opacity-35"
                              aria-label={`${d.nameBn} কমান`}
                            >
                              <Minus size={13} />
                            </button>
                            <span className="min-w-9 flex-1 truncate text-center font-bengali text-[10.5px] font-bold">
                              {n > 0 ? (chamberMode ? `${toBn(n)} চেম্বার` : weightLabelBn(n, toBn)) : "—"}
                            </span>
                            <button
                              type="button"
                              onClick={() => addDate(d.id)}
                              disabled={!size || full}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-gold/30 bg-white transition enabled:hover:border-gold enabled:hover:bg-[#fff8ea] disabled:opacity-35"
                              aria-label={`${d.nameBn} যোগ করুন`}
                            >
                              <Plus size={13} />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => fillDate(d.id)}
                            disabled={!size || full}
                            className="mt-1.5 w-full rounded-full bg-[#f6ead0] py-1 font-bengali text-[11px] font-bold text-gold-deep transition enabled:hover:bg-[#f0dfba] disabled:opacity-40"
                          >
                            বাকিটা পূরণ
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  {dateCanPrev && (
                    <button
                      type="button"
                      onClick={() => trackGo(dateTrack, dateActive - 1)}
                      aria-label="আগের খেজুর"
                      className="absolute left-0 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-gold/30 bg-white/90 text-ink shadow-md backdrop-blur transition hover:bg-white active:scale-95"
                    >
                      <ChevronLeft size={17} />
                    </button>
                  )}
                  {dateCanNext && (
                    <button
                      type="button"
                      onClick={() => trackGo(dateTrack, dateActive + 1)}
                      aria-label="পরের খেজুর"
                      className="absolute right-0 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-gold/30 bg-white/90 text-ink shadow-md backdrop-blur transition hover:bg-white active:scale-95"
                    >
                      <ChevronRight size={17} />
                    </button>
                  )}
                </div>

                {dates.length > 1 && (
                  <>
                    <div className="mt-2.5 flex items-center justify-center gap-1.5">
                      {dates.map((d, i) => (
                        <button
                          key={d.id}
                          type="button"
                          aria-label={d.nameBn}
                          onClick={() => trackGo(dateTrack, i)}
                          className={cn("h-2 rounded-full transition-all", i === dateActive ? "w-6 bg-gold" : "w-2 bg-gold/30 hover:bg-gold/60")}
                        />
                      ))}
                    </div>
                    <p className="mt-1.5 flex items-center justify-center gap-1 font-bengali text-[11px] text-stone-warm">
                      <motion.span animate={{ x: [-1, -4, -1] }} transition={{ repeat: Infinity, duration: 1.3 }} className="inline-block">
                        ←
                      </motion.span>
                      স্লাইড করে আরও খেজুর দেখুন
                      <motion.span animate={{ x: [1, 4, 1] }} transition={{ repeat: Infinity, duration: 1.3 }} className="inline-block">
                        →
                      </motion.span>
                    </p>
                  </>
                )}

                {size && !full && (
                  <p className="mt-3 flex justify-center font-bengali text-xs text-stone-warm">
                    {chamberMode
                      ? `${toBn(Math.max(0, capUnits - units))}টি চেম্বার খালি আছে — খেজুর দিয়ে ভরান`
                      : `${weightLabelBn(Math.max(0, capKg - filledKg), toBn)} জায়গা বাকি — বক্স পূরণ করুন`}
                  </p>
                )}
                {full && (
                  <p className="mt-3 flex justify-center font-bengali text-xs font-bold text-brand">
                    বক্স পূর্ণ ✓ — এখন রিবন ও কার্ড বাছুন (নিচের বোতামে)
                  </p>
                )}
              </div>
            )}

            {/* step 3 — ribbon & card */}
            {step === 3 && (
              <div>
                <h2 className="mb-3 mt-3.5 flex flex-wrap items-center gap-2.5 font-bengali text-lg font-bold">
                  <span className="flex h-6.5 w-6.5 items-center justify-center rounded-full bg-gold text-sm font-bold text-white">
                    {toBn(3)}
                  </span>
                  রিবন ও শুভেচ্ছা কার্ড
                  <span className="font-bengali text-xs font-normal text-stone-warm">উপহার সাজানোর জন্য</span>
                </h2>
                <div className="rounded-2xl border border-gold/25 bg-linen p-4">
                  <p className="mb-1 font-bengali text-sm font-bold">🎀 রিবন বাছাই করুন</p>
                  <p className="mb-3 font-bengali text-xs text-stone-warm">
                    রং দেখে রিবন বাছুন — চাপলেই নিচের লাইভ বক্সে রিবন বসে যাবে ✓
                  </p>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <button
                      type="button"
                      onClick={() => setRibbonId("")}
                      className={cn(
                        "relative flex flex-col items-center gap-1 rounded-2xl border-2 bg-white p-2.5 transition",
                        ribbonId === "" ? "border-gold bg-[#fff8ea] shadow-md shadow-gold/20" : "border-gold/25 hover:border-gold/60"
                      )}
                    >
                      {ribbonId === "" && (
                        <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-gold text-white">
                          <Check size={12} />
                        </span>
                      )}
                      <span className="flex h-14 w-full items-center justify-center rounded-xl bg-linen">
                        <RibbonSwatch none className="h-11 w-[68px]" />
                      </span>
                      <span className="font-bengali text-[12.5px] font-bold leading-tight">রিবন লাগবে না</span>
                    </button>
                    {ribbons.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setRibbonId(r.id)}
                        className={cn(
                          "relative flex flex-col items-center gap-1 rounded-2xl border-2 bg-white p-2.5 transition",
                          ribbonId === r.id ? "border-gold bg-[#fff8ea] shadow-md shadow-gold/20" : "border-gold/25 hover:border-gold/60"
                        )}
                      >
                        {ribbonId === r.id && (
                          <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-gold text-white">
                            <Check size={12} />
                          </span>
                        )}
                        <span className="flex h-14 w-full items-center justify-center rounded-xl bg-linen">
                          <RibbonSwatch color={r.color} className="h-11 w-[68px]" />
                        </span>
                        <span className="font-bengali text-[12.5px] font-bold leading-tight">{r.nameBn}</span>
                        {r.price > 0 && (
                          <span className="rounded-full bg-[#f6ead0] px-2 py-0.5 font-bengali text-[10px] font-bold text-gold-deep">{money(r.price)}</span>
                        )}
                      </button>
                    ))}
                  </div>
                  <p className="mb-2 mt-4 font-bengali text-sm font-bold">💌 শুভেচ্ছা কার্ডে কী লিখবেন? (ঐচ্ছিক)</p>
                  <textarea
                    rows={2}
                    value={cardText}
                    onChange={(e) => setCardText(e.target.value.slice(0, 200))}
                    placeholder="যেমন: ঈদ মোবারক! আপনার জন্য দুয়া ও শুভেচ্ছা…"
                    className="w-full rounded-xl border-[1.5px] border-gold/30 bg-white p-3 font-bengali text-[15px] outline-none transition focus:border-gold"
                  />
                  {config.ribbonCardFee > 0 && (
                    <p className="mt-2 font-bengali text-xs text-stone-warm">
                      🎀 রিবন বা 💌 কার্ড — যেকোনো সাজসজ্জায় মোট {money(config.ribbonCardFee)} খরচ। আমরা আপনার লেখাটি সুন্দর কার্ডে লিখে প্যাকেজের সাথে পাঠাব।
                    </p>
                  )}
                </div>
                {full ? (
                  <p className="mt-3 flex justify-center font-bengali text-xs font-bold text-brand">
                    কার্টে যোগানোর জন্য প্রস্তুত ✓ — নিচের "কার্টে যোগ করুন" বোতামে চাপুন
                  </p>
                ) : (
                  size && (
                    <p className="mt-3 flex justify-center font-bengali text-xs text-stone-warm">
                      {chamberMode
                        ? `${toBn(Math.max(0, capUnits - units))}টি চেম্বার বাকি — আগে বক্স পূরণ করুন`
                        : `${weightLabelBn(Math.max(0, capKg - filledKg), toBn)} বাকি — আগে বক্স পূরণ করুন`}
                    </p>
                  )
                )}
              </div>
            )}
          </section>

          {/* ── right: live summary ── */}
          <aside id="bb-summary-anchor" className="md:sticky md:top-4 md:self-start">
            <div className="rounded-3xl border border-gold/30 bg-linen p-4.5 shadow-lg shadow-gold/10">
              <div className="flex items-center justify-between gap-2.5">
                <h3 className="font-bengali text-base font-bold">
                  {pkg && size ? `${pkg.nameBn} · ${weightLabelBn(size.kg, toBn)}` : "আপনার প্যাকেজ"}
                </h3>
                {(Object.keys(mix).length > 0 || chambers.filter(Boolean).length > 0) && (
                  <button type="button" onClick={clearBox} className="font-bengali text-xs font-semibold text-gold-deep underline underline-offset-4">
                    খালি করুন
                  </button>
                )}
              </div>
              <div className="my-2.5">
                <BoxPreview
                  icon={pkg?.icon ?? "paper"}
                  sizeKg={size ? size.kg : null}
                  mix={mix}
                  chambers={chamberMode ? chambers : []}
                  ribbonColor={ribbon?.color ?? ""}
                  stepKg={stepKg}
                  nameOf={nameOf}
                  colorOf={colorOf}
                />
              </div>

              {size ? (
                <>
                  <div className="h-2.5 overflow-hidden rounded-full bg-[#efe6d2]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-gold to-[#e0b34e] transition-all duration-300"
                      style={{ width: `${Math.min(100, (units / Math.max(1, capUnits)) * 100)}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-center font-bengali text-xs text-stone-warm">
                    {full
                      ? chamberMode
                        ? `${toBn(capUnits)}/${toBn(capUnits)} চেম্বার পূর্ণ ✓`
                        : `পূর্ণ হয়েছে ${weightLabelBn(filledKg, toBn)} / ${weightLabelBn(capKg, toBn)} · বক্স পূর্ণ ✓`
                      : units > 0
                        ? chamberMode
                          ? `${toBn(units)}/${toBn(capUnits)} চেম্বার পূর্ণ · বাকি ${toBn(capUnits - units)}টি`
                          : `পূর্ণ হয়েছে ${weightLabelBn(filledKg, toBn)} / ${weightLabelBn(capKg, toBn)} · বাকি ${weightLabelBn(Math.max(0, capKg - filledKg), toBn)}`
                        : chamberMode
                          ? `খালি ${toBn(capUnits)} চেম্বারের বক্স`
                          : `খালি ${weightLabelBn(capKg, toBn)} বক্স`}
                  </p>

                  <div className="mt-3.5">
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-stone-warm">ভেতরে যা আছে</p>
                    {(() => {
                      const rows: { id: string; label: string; amount: number; sub: string }[] = [];
                      if (chamberMode) {
                        const counts: Record<string, number> = {};
                        chambers.forEach((c) => {
                          if (c) counts[c] = (counts[c] ?? 0) + 1;
                        });
                        Object.entries(counts).forEach(([id, n]) => {
                          const d = dates.find((x) => x.id === id);
                          if (d) rows.push({ id, label: d.nameBn, amount: Math.round(d.pricePerKg * n * stepKg), sub: `${toBn(n)} চেম্বার · ${weightLabelBn(n * stepKg, toBn)}` });
                        });
                      } else {
                        Object.entries(mix).forEach(([id, kg]) => {
                          const d = dates.find((x) => x.id === id);
                          if (d) rows.push({ id, label: d.nameBn, amount: Math.round(d.pricePerKg * kg), sub: weightLabelBn(kg, toBn) });
                        });
                      }
                      return rows.length ? (
                        <div>
                          {rows.map((r) => (
                            <div key={r.id} className="flex items-center gap-2 border-b border-dashed border-gold/25 py-1.5 text-sm">
                              <i className="h-3 w-3 rounded border border-black/15" style={{ background: colorOf(r.id) }} aria-hidden />
                              <span className="font-bengali">{r.label}</span>
                              <span className="text-xs text-stone-warm">{r.sub}</span>
                              <span className="ml-auto font-bold">{money(r.amount)}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="py-1.5 font-bengali text-sm italic text-stone-warm">
                          এখনো কিছু যোগ করা হয়নি — খেজুরে + চাপুন।
                        </p>
                      );
                    })()}
                    <div className="mt-2.5 space-y-0.5 text-sm text-[#6b563d]">
                      <div className="flex justify-between py-0.5">
                        <span>🎀 রিবন</span>
                        <span className="max-w-[60%] truncate text-right text-xs text-stone-warm">{ribbon?.nameBn ?? "রিবন লাগবে না"}</span>
                      </div>
                      <div className="flex justify-between py-0.5">
                        <span>💌 কার্ড</span>
                        <span className="max-w-[60%] truncate text-right text-xs text-stone-warm">
                          {cardText.trim() ? `"${cardText.trim().slice(0, 34)}${cardText.trim().length > 34 ? "…" : ""}"` : "লেখা হয়নি"}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 space-y-0.5 text-sm text-[#6b563d]">
                    <div className="flex justify-between py-0.5">
                      <span>খেজুরের দাম ({weightLabelBn(filledKg, toBn)})</span>
                      <span>{money(datesCost)}</span>
                    </div>
                    {size.price > 0 && (
                      <div className="flex justify-between py-0.5">
                        <span>
                          প্যাকেজিং — {pkg?.nameBn} {weightLabelBn(size.kg, toBn)}
                        </span>
                        <span>{money(size.price)}</span>
                      </div>
                    )}
                    {wrapCost > 0 && (
                      <div className="flex justify-between py-0.5">
                        <span>সাজসজ্জা (রিবন/কার্ড)</span>
                        <span>{money(wrapCost)}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t-2 border-gold/25 pt-2 text-[17px] font-extrabold text-ink">
                      <span>মোট</span>
                      <span>{money(boxTotal)}</span>
                    </div>
                    <p className="pt-0.5 text-xs text-stone-warm">🚚 ডেলিভারি চার্জ (মোট ওজন অনুযায়ী) — কার্টে যোগ হবে</p>
                  </div>

                  <button
                    type="button"
                    disabled={!full}
                    onClick={addToCart}
                    className={cn(
                      "mt-3 block w-full rounded-full px-4 py-3 font-bengali text-base font-extrabold text-white transition",
                      full ? "bg-gradient-to-br from-gold to-gold-deep hover:brightness-105 active:scale-[.985]" : "bg-[#d8cbb4] text-[#8a7c66]"
                    )}
                  >
                    {full
                      ? `কার্টে যোগ করুন · ${money(boxTotal)}`
                      : units > 0
                        ? chamberMode
                          ? `আরও ${toBn(capUnits - units)} চেম্বার যোগ করে পূরণ করুন`
                          : `আরও ${weightLabelBn(Math.max(0, capKg - filledKg), toBn)} যোগ করে পূরণ করুন`
                        : chamberMode
                          ? "খেজুর যোগ করে চেম্বার ভরান"
                          : "খেজুর যোগ করে বক্স ভরান"}
                  </button>
                  <p className="mt-2.5 text-center font-bengali text-xs text-stone-warm">
                    বিকাশ বা ক্যাশ অন ডেলিভারি — সব কিছু ফোনে কথা বলে নিশ্চিত করা হয়।
                  </p>
                </>
              ) : (
                <>
                  <p className="text-center font-bengali text-sm text-stone-warm">উপর থেকে প্যাকেজিং ও সাইজ বেছে নিন, তারপর খেজুর যোগ করুন।</p>
                  <div className="mt-3.5">
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-stone-warm">ভেতরে যা আছে</p>
                    <p className="py-1.5 font-bengali text-sm italic text-stone-warm">এখনো কিছু যোগ করা হয়নি।</p>
                  </div>
                  <div className="mt-3 text-sm text-[#6b563d]">
                    <div className="flex justify-between py-0.5">
                      <span>খেজুরের দাম</span>
                      <span>{money(0)}</span>
                    </div>
                  </div>
                  <button type="button" disabled className="mt-3 block w-full rounded-full bg-[#d8cbb4] px-4 py-3 font-bengali text-base font-extrabold text-[#8a7c66]">
                    প্রথমে প্যাকেজিং বাছাই করুন
                  </button>
                </>
              )}
            </div>
          </aside>
        </main>
      )}

      {/* mobile bottom dock — live mini box preview + wizard nav, always visible */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-2 border-t border-gold/25 bg-linen/95 px-3 py-2 shadow-[0_-6px_20px_rgba(0,0,0,.12)] backdrop-blur md:hidden">
        <button
          type="button"
          onClick={() => document.getElementById("bb-summary-anchor")?.scrollIntoView({ behavior: "smooth" })}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-gold/40 bg-white p-0.5 transition active:scale-95"
          aria-label="লাইভ বক্স প্রিভিউ দেখুন"
        >
          <BoxPreview
            icon={pkg?.icon ?? "paper"}
            sizeKg={size ? size.kg : null}
            mix={mix}
            chambers={chamberMode ? chambers : []}
            ribbonColor={ribbon?.color ?? ""}
            stepKg={stepKg}
            nameOf={nameOf}
            colorOf={colorOf}
          />
        </button>
        <button
          type="button"
          onClick={() => document.getElementById("bb-summary-anchor")?.scrollIntoView({ behavior: "smooth" })}
          className="min-w-0 flex-1 text-left"
        >
          <b className="block font-bengali text-base leading-tight">{size ? money(boxTotal) : "—"}</b>
          <span className="block truncate font-bengali text-[11px] text-stone-warm">
            {size ? (full ? `বক্স পূর্ণ ✓ · ${weightLabelBn(filledKg, toBn)}` : remainingText) : "প্রথমে প্যাকেজিং বাছুন"}
          </span>
        </button>
        <button
          type="button"
          onClick={() => goStep(Math.max(1, step - 1) as 1 | 2 | 3)}
          disabled={step === 1}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gold/30 bg-white transition enabled:active:scale-95 disabled:opacity-35"
          aria-label="আগের ধাপ"
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          onClick={dockNext.go ?? undefined}
          disabled={dockNext.disabled}
          className={cn(
            "shrink-0 rounded-full px-3.5 py-2.5 font-bengali text-[13px] font-extrabold text-white transition active:scale-95",
            dockNext.disabled ? "bg-[#d8cbb4] text-[#8a7c66]" : "bg-gradient-to-br from-gold to-gold-deep"
          )}
        >
          {dockNext.label}
        </button>
      </div>

      {/* desktop floating command bar — back / progress dots / contextual next */}
      <div className="pointer-events-none fixed bottom-5 left-1/2 z-40 hidden -translate-x-1/2 md:block">
        <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-gold/30 bg-white/90 p-1.5 pl-2 shadow-2xl shadow-gold/25 backdrop-blur">
          <button
            type="button"
            onClick={() => goStep(Math.max(1, step - 1) as 1 | 2 | 3)}
            disabled={step === 1}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-gold/30 bg-linen text-ink transition enabled:hover:border-gold enabled:active:scale-95 disabled:opacity-35"
            aria-label="আগের ধাপ"
          >
            <ChevronLeft size={16} />
          </button>
          <div className="flex items-center gap-1.5 px-1">
            {stepMeta.map((s) => (
              <button
                key={s.n}
                type="button"
                aria-label={s.label}
                onClick={() => goStep(s.n)}
                className={cn(
                  "h-2.5 rounded-full transition-all",
                  step === s.n ? "w-7 bg-gradient-to-r from-gold to-gold-deep" : s.done ? "w-2.5 bg-brand/70" : "w-2.5 bg-gold/30 hover:bg-gold/60"
                )}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={dockNext.go ?? undefined}
            disabled={dockNext.disabled}
            className={cn(
              "flex min-h-10 items-center gap-1.5 rounded-full px-5 font-bengali text-sm font-extrabold text-white transition",
              dockNext.disabled ? "bg-[#d8cbb4] text-[#8a7c66]" : "bg-gradient-to-br from-gold to-gold-deep hover:brightness-105 active:scale-[.97]"
            )}
          >
            {dockNext.label}
            {!dockNext.disabled && step < 3 && <ChevronRight size={15} />}
          </button>
        </div>
      </div>

      {/* date detail modal */}
      <AnimatePresence>
        {modalDate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] overflow-y-auto bg-black/60 p-4"
            onClick={(e) => e.target === e.currentTarget && setModalDate(null)}
            role="dialog"
            aria-modal="true"
            aria-label={`${modalDate.nameBn} বিস্তারিত`}
          >
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              className="relative mx-auto max-w-[440px] rounded-3xl bg-linen p-3 shadow-2xl"
            >
              <button
                type="button"
                onClick={() => setModalDate(null)}
                className="absolute right-5 top-5 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white shadow-md transition hover:bg-cream"
                aria-label="বন্ধ করুন"
              >
                <X size={15} />
              </button>
              <img
                src={dateImageSrc(modalDate.id, modalDate.color, modalDate.hasImage, modalDate.imageVersion, withBasePath)}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = fruitSwatch(modalDate.color);
                }}
                alt={`${modalDate.nameBn} খেজুর`}
                className="h-[250px] w-full rounded-xl bg-gradient-to-br from-[#f2e2c4] to-[#e2c793] object-cover"
              />
              <div className="px-1.5 pb-1 pt-3.5">
                <h3 className="font-bengali text-xl font-bold">
                  {modalDate.nameBn}
                  {modalDate.originBn && (
                    <span className="ml-2 rounded-md bg-[#f1e7d2] px-2 py-0.5 align-[1px] text-xs text-[#8a6f4d]">{modalDate.originBn}</span>
                  )}
                </h3>
                <p className="mb-2 mt-1.5 font-bengali text-base font-extrabold text-gold-deep">দাম: {money(modalDate.pricePerKg)} / কেজি</p>
                <p className="font-bengali text-[15px] leading-7 text-[#5d4c3a]">{modalDate.descBn}</p>
                <p className="mt-2.5 border-t border-dashed border-gold/30 pt-2.5 font-bengali text-xs text-stone-warm">
                  ✅ এই খেজুর যোগ করতে মডাল বন্ধ করে কার্ডের + বোতামে চাপুন (প্রতি চাপে {toBn(Math.round(stepKg * 1000))} গ্রাম)।
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* cart drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[50] bg-black/55"
              onClick={() => setDrawerOpen(false)}
              aria-hidden
            />
            <motion.aside
              initial={{ x: "105%" }}
              animate={{ x: 0 }}
              exit={{ x: "105%" }}
              transition={{ type: "spring", stiffness: 300, damping: 32 }}
              className="fixed bottom-0 right-0 top-0 z-[60] flex w-[min(430px,100%)] flex-col bg-linen shadow-2xl"
              aria-label="কার্ট"
            >
              <div className="flex items-center justify-between border-b border-gold/25 px-4.5 py-3.5">
                <h3 className="font-bengali text-base font-bold">
                  {view === "cart"
                    ? `আপনার কার্ট (${toBn(cart.length)})`
                    : view === "checkout"
                      ? "চেকআউট"
                      : "অর্ডার নিশ্চিত হয়েছে"}
                </h3>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-gold/30 bg-white transition hover:border-brick hover:text-brick"
                  aria-label="বন্ধ করুন"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4.5 pb-6 pt-3.5">
                {view === "cart" && (
                  <>
                    {cart.length === 0 ? (
                      <div className="px-2.5 py-10 text-center">
                        <div className="text-4xl">🛒</div>
                        <p className="mt-2 font-bengali text-sm text-stone-warm">
                          আপনার কার্ট খালি।
                          <br />
                          বক্স সাজিয়ে &quot;কার্টে যোগ করুন&quot; চাপুন।
                        </p>
                      </div>
                    ) : (
                      <>
                        {cart.map((c, i) => (
                          <div key={i} className="flex gap-2.5 border-b border-gold/20 py-3">
                            <div className="flex min-w-0 flex-col gap-0.5 text-[13px]">
                              <b className="font-bengali text-sm">
                                {c.packageName} · {weightLabelBn(c.sizeKg, toBn)}
                              </b>
                              <span className="font-bengali text-xs text-stone-warm">
                                {c.items.map((it) => `${it.name} ${weightLabelBn(it.kg, toBn)}`).join(" · ")}
                              </span>
                              {(c.ribbonName || c.cardText) && (
                                <span className="font-bengali text-xs text-gold-deep">
                                  🎀 {c.ribbonName || ""}
                                  {c.cardText ? ` · 💌 "${c.cardText.slice(0, 26)}${c.cardText.length > 26 ? "…" : ""}"` : ""}
                                </span>
                              )}
                            </div>
                            <div className="ml-auto flex shrink-0 flex-col items-end gap-1.5">
                              <b className="font-bengali">{money(c.total)}</b>
                              <button
                                type="button"
                                onClick={() => removeFromCart(i)}
                                className="flex h-7 w-7 items-center justify-center rounded-full border border-gold/30 bg-white transition hover:border-brick hover:text-brick"
                                aria-label="বাদ দিন"
                              >
                                <X size={13} />
                              </button>
                            </div>
                          </div>
                        ))}
                        <div className="mt-3 space-y-1.5 font-bengali">
                          <div className="flex justify-between text-sm font-semibold">
                            <span>বক্সসহ মোট</span>
                            <span>{money(cartTotal)}</span>
                          </div>
                          <div className="flex justify-between text-sm font-semibold">
                            <span>🚚 ডেলিভারি (মোট {weightLabelBn(deliveryKgTotal, toBn)})</span>
                            <span>{money(deliveryCost)}</span>
                          </div>
                          <div className="flex justify-between text-lg font-extrabold">
                            <span>সর্বমোট</span>
                            <span>{money(grandTotal)}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setView("checkout")}
                          className="mt-3.5 block w-full rounded-full bg-gradient-to-br from-gold to-gold-deep px-4 py-3 font-bengali text-base font-extrabold text-white transition hover:brightness-105 active:scale-[.985]"
                        >
                          অর্ডার করুন →
                        </button>
                        <p className="mt-2.5 text-center font-bengali text-xs text-stone-warm">
                          ডেলিভারি চার্জ পুরো অর্ডারের মোট ওজন অনুযায়ী · পেমেন্ট: বিকাশ বা ক্যাশ অন ডেলিভারি
                        </p>
                      </>
                    )}
                  </>
                )}

                {view === "checkout" && (
                  <>
                    <label className="mb-3 block">
                      <span className="mb-1 block font-bengali text-[13px] font-semibold">
                        আপনার নাম <i className="font-normal text-stone-warm">(ঐচ্ছিক)</i>
                      </span>
                      <input
                        value={name}
                        onChange={(e) => setName(e.target.value.slice(0, 60))}
                        placeholder="যেমন: রহিম আহমেদ"
                        className="w-full rounded-xl border-[1.5px] border-gold/30 bg-white px-3 py-2.5 font-bengali text-base outline-none focus:border-gold"
                      />
                    </label>
                    <label className="mb-3 block">
                      <span className="mb-1 block font-bengali text-[13px] font-semibold">
                        মোবাইল নম্বর <i className="font-normal text-brick">*</i>
                      </span>
                      <input
                        value={phone}
                        type="tel"
                        inputMode="numeric"
                        onChange={(e) => {
                          setPhone(e.target.value);
                          setPhoneErr(false);
                        }}
                        placeholder="01XXXXXXXXX"
                        className="w-full rounded-xl border-[1.5px] border-gold/30 bg-white px-3 py-2.5 font-bengali text-base outline-none focus:border-gold"
                      />
                      {phoneErr && <p className="mt-1 font-bengali text-xs font-semibold text-brick">সঠিক বাংলাদেশি মোবাইল নম্বর লিখুন (01XXXXXXXXX)।</p>}
                    </label>
                    <label className="mb-3 block">
                      <span className="mb-1 block font-bengali text-[13px] font-semibold">
                        ডেলিভারি ঠিকানা <i className="font-normal text-stone-warm">(ঐচ্ছিক)</i>
                      </span>
                      <textarea
                        value={address}
                        rows={2}
                        onChange={(e) => setAddress(e.target.value.slice(0, 200))}
                        placeholder="বাসা / রোড / এলাকা, শহর"
                        className="w-full rounded-xl border-[1.5px] border-gold/30 bg-white px-3 py-2.5 font-bengali text-base outline-none focus:border-gold"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={useMyLocation}
                      disabled={locating}
                      className="mb-3 flex w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-brand/40 bg-[#eef7f0] px-4 py-2.5 font-bengali text-sm font-bold text-brand transition hover:bg-[#e2f1e8] active:scale-[.99] disabled:opacity-60"
                    >
                      {locating ? <Loader2 size={15} className="animate-spin" /> : <Navigation size={15} />}
                      {locating ? "আপনার লোকেশন আনা হচ্ছে…" : "📍 Google Maps থেকে লোকেশন নিন"}
                    </button>
                    {geo && (
                      <div className="mb-3 overflow-hidden rounded-xl border border-gold/30">
                        <iframe
                          src={`https://maps.google.com/maps?q=${geo.lat},${geo.lng}&z=16&output=embed`}
                          title="ডেলিভারি লোকেশন ম্যাপ"
                          loading="lazy"
                          className="h-36 w-full border-0"
                        />
                        <div className="flex items-center justify-between gap-2 bg-white px-3 py-2">
                          <span className="truncate text-[11px] text-stone-warm">
                            📍 {geo.lat.toFixed(5)}, {geo.lng.toFixed(5)}
                          </span>
                          <a
                            href={`https://www.google.com/maps?q=${geo.lat},${geo.lng}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 font-bengali text-xs font-bold text-brand underline underline-offset-2"
                          >
                            ম্যাপে দেখুন
                          </a>
                        </div>
                      </div>
                    )}
                    {config.paymentNoteBn && (
                      <div className="mb-3.5 rounded-xl border border-[#f5c9dc] bg-[#fdeef5] px-3 py-2.5 font-bengali text-[13px] text-[#8c2f57]">
                        📞 {config.paymentNoteBn}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={placeOrder}
                      disabled={placing || cart.length === 0}
                      className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-br from-gold to-gold-deep px-4 py-3 font-bengali text-base font-extrabold text-white transition hover:brightness-105 active:scale-[.985] disabled:opacity-60"
                    >
                      {placing ? <Loader2 size={18} className="animate-spin" /> : null}
                      {placing ? "অর্ডার হচ্ছে…" : `অর্ডার কনফার্ম করুন — ${money(grandTotal)}`}
                    </button>
                    <div className="mt-3 text-center">
                      <button type="button" onClick={() => setView("cart")} className="font-bengali text-sm font-semibold text-gold-deep underline underline-offset-4">
                        ← কার্টে ফিরুন
                      </button>
                    </div>
                  </>
                )}

                {view === "success" && lastOrder && (
                  <div className="px-1 py-3.5 text-center">
                    <div className="mx-auto mb-3 flex h-15 w-15 items-center justify-center rounded-full bg-brand text-white">
                      <CheckCircle2 size={34} />
                    </div>
                    <h4 className="font-bengali text-lg font-bold">অর্ডার সফল হয়েছে!</h4>
                    <p className="mt-1.5 font-bengali text-sm text-[#5d4c3a]">
                      অর্ডার নম্বর <b>{lastOrder.orderId}</b> · সর্বমোট <b>{money(lastOrder.grandTotal)}</b> (ডেলিভারি {money(lastOrder.delivery)} সহ)
                    </p>
                    <p className="mt-1.5 font-bengali text-sm text-[#5d4c3a]">
                      আমরা শীঘ্রই <b>{normalizePhone(phone) ?? phone}</b> নম্বরে কল করে অর্ডার নিশ্চিত করব — পেমেন্ট হবে <b>বিকাশ</b> বা <b>ক্যাশ অন ডেলিভারি</b>তে।
                    </p>
                    {lastOrder.emailed && (
                      <p className="mt-2 font-bengali text-xs font-semibold text-brand">
                        📧 অর্ডারের সম্পূর্ণ বিবরণ দোকানের ইমেইলেও পাঠানো হয়েছে।
                      </p>
                    )}
                    {lastOrder.whatsapp ? (
                      <>
                        <p className="mt-1.5 font-bengali text-xs text-stone-warm">
                          নিচের বোতামে ট্যাপ করে অর্ডারটি সরাসরি দোকানের হোয়াটসঅ্যাপে পাঠান — দ্রুত সার্ভিস পেতে সাহায্য করবে।
                        </p>
                        <a
                          href={`https://wa.me/${lastOrder.whatsapp}?text=${encodeURIComponent(lastOrder.waText)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-br from-gold to-gold-deep px-4 py-3 font-bengali text-base font-extrabold text-white transition hover:brightness-105 active:scale-[.985]"
                        >
                          <Phone size={17} />
                          হোয়াটসঅ্যাপে অর্ডার পাঠান
                        </a>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={copyOrder}
                        className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-br from-gold to-gold-deep px-4 py-3 font-bengali text-base font-extrabold text-white transition hover:brightness-105 active:scale-[.985]"
                      >
                        <Copy size={17} />
                        অর্ডারের বিবরণ কপি করুন
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setDrawerOpen(false);
                        setView("cart");
                        setStep(1);
                      }}
                      className="mt-2.5 inline-block font-bengali text-sm font-semibold text-gold-deep underline underline-offset-4"
                    >
                      সম্পন্ন করুন
                    </button>
                  </div>
                )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

    </div>
  );
}
