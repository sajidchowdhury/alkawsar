"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  ImagePlus,
  Loader2,
  LogOut,
  Package,
  Plus,
  Settings2,
  Shapes,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { categoryLabelBn, effectiveCategories } from "@/lib/tiers";
import { withBasePath } from "@/lib/base-path";
import { categoryImageSrc, fileToCompressedDataUrl, handleImgError, productImageSrc } from "@/lib/images";
import { toBn } from "@/lib/bn";
import { cn } from "@/lib/utils";
import type { PublicData } from "@/lib/api-types";
import BoxBuilderAdmin from "@/components/boxbuilder/BoxBuilderAdmin";

export default function AdminPanel({
  open,
  onClose,
  onSaved,
  data,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  data: PublicData | null;
}) {
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [stocks, setStocks] = useState<Record<string, boolean>>({});
  const [packSizes, setPackSizes] = useState<Record<string, string>>({});
  const [uploadingSlug, setUploadingSlug] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedCount, setSavedCount] = useState<number | null>(null);

  // Product management
  const [showAdd, setShowAdd] = useState(false);
  const [adding, setAdding] = useState(false);
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);
  const [addNameBn, setAddNameBn] = useState("");
  const [addNameEn, setAddNameEn] = useState("");
  const [addCategory, setAddCategory] = useState("");
  const [addGradeBn, setAddGradeBn] = useState("");
  const [addDescBn, setAddDescBn] = useState("");
  const [addPackSize, setAddPackSize] = useState("");
  const [addTypeBn, setAddTypeBn] = useState("");
  const [addTypeEn, setAddTypeEn] = useState("");
  const [addOriginBn, setAddOriginBn] = useState("");
  const [addPricePerKg, setAddPricePerKg] = useState("");
  const [addKgPerBox, setAddKgPerBox] = useState("");

  // Quote-builder fields (per product) + delivery settings
  const [types, setTypes] = useState<Record<string, { typeBn: string; typeEn: string }>>({});
  const [kgs, setKgs] = useState<Record<string, string>>({});
  const [quoteWhatsapp, setQuoteWhatsapp] = useState("");
  const [quoteEmail, setQuoteEmail] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  // Box-builder fields (per product) — pulled from the admin-only feed because
  // the public catalog never carries prices.
  const [origins, setOrigins] = useState<Record<string, string>>({});
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [colors, setColors] = useState<Record<string, string>>({});
  const [inBox, setInBox] = useState<Record<string, boolean>>({});

  // Category management
  const [showAddCat, setShowAddCat] = useState(false);
  const [addingCat, setAddingCat] = useState(false);
  const [deletingCatId, setDeletingCatId] = useState<string | null>(null);
  const [uploadingCatId, setUploadingCatId] = useState<string | null>(null);
  const [addCatLabelBn, setAddCatLabelBn] = useState("");
  const [addCatNameEn, setAddCatNameEn] = useState("");
  const [bbOpen, setBbOpen] = useState(false);

  // Latest data via ref — lets us sync the form on open without clobbering edits.
  const dataRef = useRef<PublicData | null>(null);
  dataRef.current = data;

  function syncFormFromData() {
    const d = dataRef.current;
    if (!d) return;
    const s: Record<string, boolean> = {};
    const pk: Record<string, string> = {};
    const ty: Record<string, { typeBn: string; typeEn: string }> = {};
    const kg: Record<string, string> = {};
    d.products.forEach((p) => {
      s[p.slug] = p.stock === "available";
      pk[p.slug] = p.packSizeBn ?? "৩ কেজি";
      ty[p.slug] = { typeBn: p.typeBn ?? "", typeEn: p.typeEn ?? "" };
      kg[p.slug] = String(p.kgPerBox && p.kgPerBox > 0 ? p.kgPerBox : 3);
    });
    setStocks(s);
    setPackSizes(pk);
    setTypes(ty);
    setKgs(kg);
    setQuoteWhatsapp(d.meta.whatsapp ?? "");
    setQuoteEmail(d.meta.email ?? "");
  }

  // Initialize the form each time the panel opens.
  useEffect(() => {
    if (open) syncFormFromData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Restore session when opened.
  useEffect(() => {
    if (!open) return;
    setChecking(true);
    fetch(withBasePath("/api/admin/session"), { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => setAuthed(Boolean(j.authed)))
      .catch(() => setAuthed(false))
      .finally(() => setChecking(false));
  }, [open]);

  // Box-builder fields (origin, per-kg price, color, box on/off) live behind
  // the admin cookie — the public catalog feed never carries prices.
  const loadBoxFields = useCallback(async () => {
    try {
      const res = await fetch(withBasePath("/api/admin/catalog"), { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        ok?: boolean;
        box?: Record<string, { originBn: string; pricePerKg: number; color: string; inBoxBuilder: boolean }>;
      };
      if (!json?.ok || !json.box) return;
      const or: Record<string, string> = {};
      const pr: Record<string, string> = {};
      const co: Record<string, string> = {};
      const ib: Record<string, boolean> = {};
      for (const [slug, b] of Object.entries(json.box)) {
        or[slug] = b.originBn ?? "";
        pr[slug] = b.pricePerKg > 0 ? String(b.pricePerKg) : "";
        co[slug] = b.color || "#6b4423";
        ib[slug] = b.inBoxBuilder;
      }
      setOrigins(or);
      setPrices(pr);
      setColors(co);
      setInBox(ib);
    } catch {
      // silent — the owner can still manage everything else
    }
  }, []);

  // Load the box-builder fields once the owner is logged in.
  useEffect(() => {
    if (open && authed) loadBoxFields();
  }, [open, authed, loadBoxFields]);

  const productsInGrid = useMemo(() => data?.products ?? [], [data]);
  const categories = useMemo(() => effectiveCategories(data?.categories), [data]);

  // Product counts per category (shown in the category manager rows).
  const catProductCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of productsInGrid) counts[p.category] = (counts[p.category] ?? 0) + 1;
    return counts;
  }, [productsInGrid]);

  // Selected category for the add-product form; falls back to the first one.
  const effectiveAddCat = categories.some((c) => c.id === addCategory)
    ? addCategory
    : categories[0]?.id ?? "";

  async function handleLogin(e?: React.FormEvent) {
    e?.preventDefault();
    setLoggingIn(true);
    setLoginError("");
    try {
      const res = await fetch(withBasePath("/api/admin/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setAuthed(true);
        setPassword("");
        syncFormFromData();
      } else {
        setLoginError(json.error || "ভুল পাসওয়ার্ড");
      }
    } catch {
      setLoginError("সংযোগ সমস্যা — আবার চেষ্টা করুন");
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    setSavedCount(null);
    try {
      const stock: Record<string, string> = {};
      for (const [slug, ok] of Object.entries(stocks)) stock[slug] = ok ? "available" : "coming";
      const packSizesOut: Record<string, string> = {};
      for (const [slug, v] of Object.entries(packSizes)) packSizesOut[slug] = v;

      const typesOut: Record<string, { typeBn: string; typeEn: string; kgPerBox: number }> = {};
      for (const [slug, t] of Object.entries(types)) {
        const kg = Number(kgs[slug]);
        typesOut[slug] = {
          typeBn: t.typeBn ?? "",
          typeEn: t.typeEn ?? "",
          kgPerBox: Number.isFinite(kg) && kg > 0 && kg <= 100 ? kg : 3,
        };
      }

      // Box-builder fields: per-kg price shows on /box-builder only — the
      // quotation stays price-free. Slugs that never loaded from the admin
      // feed (e.g. added after open) are skipped so real values stay intact.
      const boxOut: Record<string, { originBn: string; pricePerKg: number; color: string; inBoxBuilder: boolean }> = {};
      for (const p of dataRef.current?.products ?? []) {
        if (!(p.slug in origins)) continue;
        const price = Number(prices[p.slug]);
        boxOut[p.slug] = {
          originBn: origins[p.slug] ?? "",
          pricePerKg: Number.isFinite(price) && price > 0 ? Math.round(price) : 0,
          color: colors[p.slug] || "#6b4423",
          inBoxBuilder: inBox[p.slug] ?? true,
        };
      }

      const res = await fetch(withBasePath("/api/admin/catalog"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock, packSizes: packSizesOut, types: typesOut, box: boxOut }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        toast.success("ক্যাটালগ হালনাগাদ হয়েছে — ওয়েবসাইটে এখনই দেখা যাবে");
        setSavedCount(json.changed ?? 0);
        onSaved();
        loadBoxFields();
      } else {
        toast.error(json.error || "সেভ করা যায়নি");
      }
    } catch {
      toast.error("সংযোগ সমস্যা — আবার চেষ্টা করুন");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    await fetch(withBasePath("/api/admin/logout"), { method: "POST" }).catch(() => undefined);
    setAuthed(false);
    toast("লগআউট হয়েছে");
  }

  async function handleUploadImage(slug: string, file: File) {
    setUploadingSlug(slug);
    try {
      const dataUrl = await fileToCompressedDataUrl(file);
      const res = await fetch(withBasePath("/api/admin/product-image"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, dataUrl }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        toast.success("ছবি আপলোড হয়েছে — সাইটে দেখা যাবে");
        onSaved();
      } else {
        toast.error(json.error || "আপলোড হয়নি");
      }
    } catch {
      toast.error("ছবি প্রসেস করা যায়নি — আবার চেষ্টা করুন");
    } finally {
      setUploadingSlug(null);
    }
  }

  async function handleRemoveImage(slug: string) {
    setUploadingSlug(slug);
    try {
      const res = await fetch(withBasePath(`/api/admin/product-image?slug=${encodeURIComponent(slug)}`), {
        method: "DELETE",
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        toast.success("ছবি মুছে ফেলা হয়েছে");
        onSaved();
      } else {
        toast.error(json.error || "মুছে ফেলা যায়নি");
      }
    } catch {
      toast.error("সংযোগ সমস্যা — আবার চেষ্টা করুন");
    } finally {
      setUploadingSlug(null);
    }
  }

  async function handleSaveSettings() {
    setSavingSettings(true);
    try {
      const res = await fetch(withBasePath("/api/admin/settings"), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ whatsapp: quoteWhatsapp, email: quoteEmail }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        toast.success("কোটেশন সেটিংস সেভ হয়েছে");
        onSaved();
      } else {
        toast.error(json.error || "সেভ করা যায়নি");
      }
    } catch {
      toast.error("সংযোগ সমস্যা — আবার চেষ্টা করুন");
    } finally {
      setSavingSettings(false);
    }
  }

  function resetAddForm() {
    setAddNameBn("");
    setAddNameEn("");
    setAddCategory("");
    setAddGradeBn("");
    setAddDescBn("");
    setAddPackSize("");
    setAddTypeBn("");
    setAddTypeEn("");
    setAddOriginBn("");
    setAddPricePerKg("");
    setAddKgPerBox("");
    setShowAdd(false);
  }

  async function handleAddProduct(e?: React.FormEvent) {
    e?.preventDefault();
    if (!addNameBn.trim()) return;
    setAdding(true);
    try {
      const res = await fetch(withBasePath("/api/admin/products"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nameBn: addNameBn,
          nameEn: addNameEn,
          category: effectiveAddCat,
          gradeBn: addGradeBn,
          descBn: addDescBn,
          packSizeBn: addPackSize,
          typeBn: addTypeBn,
          typeEn: addTypeEn,
          originBn: addOriginBn,
          pricePerKg: Number(addPricePerKg) > 0 ? Math.round(Number(addPricePerKg)) : 0,
          kgPerBox: Number(addKgPerBox) > 0 ? Number(addKgPerBox) : 3,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        toast.success(`"${addNameBn}" যোগ হয়েছে — ক্যাটালগে এখনই দেখা যাবে`);
        resetAddForm();
        onSaved();
        loadBoxFields();
      } else {
        toast.error(json.error || "যোগ করা যায়নি");
      }
    } catch {
      toast.error("সংযোগ সমস্যা — আবার চেষ্টা করুন");
    } finally {
      setAdding(false);
    }
  }

  async function handleDeleteProduct(slug: string, nameBn: string) {
    if (!window.confirm(`"${nameBn}" পণ্যটি মুছে ফেলবেন? সাইটের ক্যাটালগ থেকেও সরে যাবে।`)) return;
    setDeletingSlug(slug);
    try {
      const res = await fetch(withBasePath(`/api/admin/products?slug=${encodeURIComponent(slug)}`), {
        method: "DELETE",
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        toast.success(`"${nameBn}" মুছে ফেলা হয়েছে`);
        onSaved();
      } else {
        toast.error(json.error || "মুছে ফেলা যায়নি");
      }
    } catch {
      toast.error("সংযোগ সমস্যা — আবার চেষ্টা করুন");
    } finally {
      setDeletingSlug(null);
    }
  }

  // ── Category management ──────────────────────────────────────────────────

  function resetAddCatForm() {
    setAddCatLabelBn("");
    setAddCatNameEn("");
    setShowAddCat(false);
  }

  async function handleAddCategory(e?: React.FormEvent) {
    e?.preventDefault();
    if (!addCatLabelBn.trim()) return;
    setAddingCat(true);
    try {
      const res = await fetch(withBasePath("/api/admin/categories"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          labelBn: addCatLabelBn,
          nameEn: addCatNameEn,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        toast.success(`"${addCatLabelBn}" ক্যাটাগরি যোগ হয়েছে`);
        resetAddCatForm();
        onSaved();
      } else {
        toast.error(json.error || "যোগ করা যায়নি");
      }
    } catch {
      toast.error("সংযোগ সমস্যা — আবার চেষ্টা করুন");
    } finally {
      setAddingCat(false);
    }
  }

  async function handleDeleteCategory(id: string, labelBn: string) {
    if (!window.confirm(`"${labelBn}" ক্যাটাগরিটি মুছে ফেলবেন?`)) return;
    setDeletingCatId(id);
    try {
      const res = await fetch(withBasePath(`/api/admin/categories?id=${encodeURIComponent(id)}`), {
        method: "DELETE",
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        toast.success(`"${labelBn}" ক্যাটাগরি মুছে ফেলা হয়েছে`);
        onSaved();
      } else {
        toast.error(json.error || "মুছে ফেলা যায়নি");
      }
    } catch {
      toast.error("সংযোগ সমস্যা — আবার চেষ্টা করুন");
    } finally {
      setDeletingCatId(null);
    }
  }

  async function handleUploadCategoryImage(id: string, file: File) {
    setUploadingCatId(id);
    try {
      const dataUrl = await fileToCompressedDataUrl(file);
      const res = await fetch(withBasePath("/api/admin/category-image"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, dataUrl }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        toast.success("ক্যাটাগরির ছবি আপলোড হয়েছে");
        onSaved();
      } else {
        toast.error(json.error || "আপলোড হয়নি");
      }
    } catch {
      toast.error("ছবি প্রসেস করা যায়নি — আবার চেষ্টা করুন");
    } finally {
      setUploadingCatId(null);
    }
  }

  async function handleRemoveCategoryImage(id: string) {
    setUploadingCatId(id);
    try {
      const res = await fetch(withBasePath(`/api/admin/category-image?id=${encodeURIComponent(id)}`), {
        method: "DELETE",
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        toast.success("ক্যাটাগরির ছবি মুছে ফেলা হয়েছে");
        onSaved();
      } else {
        toast.error(json.error || "মুছে ফেলা যায়নি");
      }
    } catch {
      toast.error("সংযোগ সমস্যা — আবার চেষ্টা করুন");
    } finally {
      setUploadingCatId(null);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-brand-deep/85 backdrop-blur-sm p-0 sm:p-5"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="মালিক প্যানেল"
        >
          <motion.div
            initial={{ y: 60, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 60, opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md max-h-[92vh] sm:max-h-[88vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-cream shadow-2xl"
          >
            {/* header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gold/25 bg-cream/95 backdrop-blur px-5 py-3.5">
              <div>
                <h2 className="font-bengali text-base font-bold text-brand">মালিক প্যানেল</h2>
                <p className="text-[11px] text-stone-warm">পণ্য ও ক্যাটাগরি পরিবর্তন করে সেভ করলেই সাইট আপডেট হবে</p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-brand/10 text-stone-warm"
                aria-label="বন্ধ করুন"
              >
                <X size={18} />
              </button>
            </div>

            {checking ? (
              <div className="flex items-center justify-center py-16 text-stone-warm">
                <Loader2 className="animate-spin" size={22} />
              </div>
            ) : !authed ? (
              <form onSubmit={handleLogin} className="px-5 py-8 space-y-4">
                <p className="text-center font-bengali text-sm text-stone-warm">
                  শুধু মালিকের জন্য — পাসওয়ার্ড দিন
                </p>
                <div className="space-y-1.5">
                  <Label htmlFor="admin-pass" className="text-xs">
                    পাসওয়ার্ড
                  </Label>
                  <Input
                    id="admin-pass"
                    type="password"
                    inputMode="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="h-12 text-base"
                    autoFocus
                  />
                </div>
                {loginError && <p className="text-xs font-semibold text-brick text-center">{loginError}</p>}
                <Button
                  type="submit"
                  disabled={loggingIn || !password}
                  className="w-full h-12 bg-brand text-cream hover:bg-brand-soft font-bold"
                >
                  {loggingIn ? <Loader2 className="animate-spin" size={18} /> : "প্রবেশ করুন"}
                </Button>
              </form>
            ) : (
              <div className="px-5 py-5 space-y-5">
                {productsInGrid.map((p) => (
                  <div key={p.slug} className="rounded-2xl border border-gold/30 bg-linen p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="font-bengali text-sm font-bold text-brand">
                          {p.nameBn}
                          <span className="ml-2 rounded-full bg-brand/10 px-2 py-0.5 text-[10px] font-bold text-brand/80">
                            {categoryLabelBn(p.category, categories)}
                          </span>
                        </h3>
                        <p className="text-[10px] text-stone-warm">{p.nameEn}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "text-[11px] font-bold",
                            stocks[p.slug] ? "text-brand" : "text-brick"
                          )}
                        >
                          {stocks[p.slug] ? "স্টকে আছে" : "শীঘ্রই আসছে"}
                        </span>
                        <Switch
                          checked={stocks[p.slug] ?? true}
                          onCheckedChange={(v) => setStocks((s) => ({ ...s, [p.slug]: v }))}
                          aria-label={`${p.nameBn} স্টক স্ট্যাটাস`}
                        />
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(p.slug, p.nameBn)}
                          disabled={deletingSlug !== null}
                          className="flex h-8 w-8 items-center justify-center rounded-full text-brick/70 transition hover:bg-brick/10 hover:text-brick disabled:opacity-40"
                          aria-label={`${p.nameBn} মুছে ফেলুন`}
                          title="পণ্য মুছে ফেলুন"
                        >
                          {deletingSlug === p.slug ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <Trash2 size={15} />
                          )}
                        </button>
                      </div>
                    </div>
                    {/* image + packet size row */}
                    <div className="mt-3 flex items-start gap-3 rounded-xl border border-gold/20 bg-cream/60 p-3">
                      <label
                        htmlFor={`img-${p.slug}`}
                        className="relative block h-16 w-16 shrink-0 cursor-pointer overflow-hidden rounded-xl bg-white ring-1 ring-gold/40 transition hover:ring-gold"
                        title="ছবি আপলোড করুন"
                      >
                        <img
                          src={productImageSrc(p)}
                          onError={handleImgError}
                          alt={`${p.nameBn} ছবি`}
                          className="h-full w-full object-cover"
                        />
                        {uploadingSlug === p.slug && (
                          <span className="absolute inset-0 flex items-center justify-center bg-brand-deep/60">
                            <Loader2 size={18} className="animate-spin text-cream" />
                          </span>
                        )}
                      </label>
                      <div className="min-w-0 flex-1 space-y-2">
                        <input
                          id={`img-${p.slug}`}
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleUploadImage(p.slug, f);
                            e.target.value = "";
                          }}
                        />
                        <div className="flex flex-wrap items-center gap-1.5">
                          <label
                            htmlFor={`img-${p.slug}`}
                            className={cn(
                              "inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg border border-brand/30 px-2.5 text-[11px] font-bold text-brand transition hover:bg-brand/10 active:scale-95",
                              uploadingSlug === p.slug && "pointer-events-none opacity-50"
                            )}
                          >
                            <ImagePlus size={13} />
                            {p.hasImage ? "ছবি বদলান" : "ছবি আপলোড"}
                          </label>
                          {p.hasImage && (
                            <button
                              type="button"
                              onClick={() => handleRemoveImage(p.slug)}
                              disabled={uploadingSlug !== null}
                              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-brick/30 px-2.5 text-[11px] font-bold text-brick transition hover:bg-brick/10 active:scale-95 disabled:opacity-50"
                            >
                              <Trash2 size={12} />
                              মুছুন
                            </button>
                          )}
                          <span className="inline-flex items-center gap-1 text-[10px] text-stone-warm">
                            <Upload size={10} />
                            সাইটে দেখাবে
                          </span>
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor={`pack-${p.slug}`} className="text-[11px] text-stone-warm">
                            প্যাকেট মাপ (প্রতি বাক্স)
                          </Label>
                          <Input
                            id={`pack-${p.slug}`}
                            value={packSizes[p.slug] ?? ""}
                            onChange={(e) =>
                              setPackSizes((s) => ({ ...s, [p.slug]: e.target.value.slice(0, 30) }))
                            }
                            placeholder="যেমন: ৩ কেজি"
                            className="h-9 font-bengali text-sm"
                          />
                        </div>
                      </div>
                    </div>

                    {/* quote-builder fields (sidebar grouping + kg/box switch) */}
                    <div className="mt-2.5 rounded-xl border border-gold/20 bg-cream/60 p-2.5">
                      <p className="pb-1.5 text-[10px] font-semibold text-stone-warm">
                        Quotation সাইডবারে দেখাবে
                      </p>
                      <div className="grid grid-cols-[1fr_1fr_72px] gap-2">
                        <div className="space-y-1">
                          <Label htmlFor={`type-bn-${p.slug}`} className="text-[11px] text-stone-warm">
                            ধরন (বাংলা)
                          </Label>
                          <Input
                            id={`type-bn-${p.slug}`}
                            value={types[p.slug]?.typeBn ?? ""}
                            onChange={(e) =>
                              setTypes((t) => ({
                                ...t,
                                [p.slug]: { typeBn: e.target.value.slice(0, 40), typeEn: t[p.slug]?.typeEn ?? "" },
                              }))
                            }
                            placeholder="সুক্কারি"
                            className="h-9 font-bengali text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor={`type-en-${p.slug}`} className="text-[11px] text-stone-warm">
                            Type (English)
                          </Label>
                          <Input
                            id={`type-en-${p.slug}`}
                            value={types[p.slug]?.typeEn ?? ""}
                            onChange={(e) =>
                              setTypes((t) => ({
                                ...t,
                                [p.slug]: { typeBn: t[p.slug]?.typeBn ?? "", typeEn: e.target.value.slice(0, 40) },
                              }))
                            }
                            placeholder="Sukkari"
                            className="h-9 text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor={`kg-${p.slug}`} className="text-[11px] text-stone-warm">
                            কেজি/বক্স
                          </Label>
                          <Input
                            id={`kg-${p.slug}`}
                            inputMode="decimal"
                            value={kgs[p.slug] ?? ""}
                            onChange={(e) =>
                              setKgs((s) => ({ ...s, [p.slug]: e.target.value.replace(/[^0-9.]/g, "").slice(0, 5) }))
                            }
                            placeholder="3"
                            className="h-9 text-sm"
                          />
                        </div>
                      </div>
                    </div>

                    {/* box-builder fields — এই পণ্য দিয়ে বক্স সাজানো যাবে কি না,
                        সাথে উৎস ও কেজিপ্রতি দাম (দাম শুধু বক্স বিল্ডারে দেখাবে) */}
                    <div className={cn("mt-2.5 rounded-xl border border-gold/20 bg-cream/60 p-2.5", !(inBox[p.slug] ?? true) && "opacity-60")}>
                      <div className="flex items-center justify-between gap-2 pb-1.5">
                        <p className="text-[10px] font-semibold text-stone-warm">বক্স বিল্ডার — নিজের বক্স সাজান</p>
                        <div className="flex items-center gap-2">
                          <span className={cn("text-[11px] font-bold", inBox[p.slug] ?? true ? "text-brand" : "text-stone-warm")}>
                            {inBox[p.slug] ?? true ? "চালু" : "বন্ধ"}
                          </span>
                          <Switch
                            checked={inBox[p.slug] ?? true}
                            onCheckedChange={(v) => setInBox((s) => ({ ...s, [p.slug]: v }))}
                            aria-label={`${p.nameBn} বক্স বিল্ডারে দেখাবে`}
                          />
                        </div>
                      </div>
                      <div className="grid grid-cols-[1fr_84px] gap-2">
                        <div className="space-y-1">
                          <Label htmlFor={`origin-${p.slug}`} className="text-[11px] text-stone-warm">
                            উৎস
                          </Label>
                          <Input
                            id={`origin-${p.slug}`}
                            value={origins[p.slug] ?? ""}
                            onChange={(e) => setOrigins((s) => ({ ...s, [p.slug]: e.target.value.slice(0, 40) }))}
                            placeholder="যেমন: মদিনা"
                            className="h-9 font-bengali text-sm"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor={`price-${p.slug}`} className="text-[11px] text-stone-warm">
                            দাম/কেজি ৳
                          </Label>
                          <Input
                            id={`price-${p.slug}`}
                            inputMode="numeric"
                            value={prices[p.slug] ?? ""}
                            onChange={(e) =>
                              setPrices((s) => ({ ...s, [p.slug]: e.target.value.replace(/[^0-9]/g, "").slice(0, 7) }))
                            }
                            placeholder="900"
                            className="h-9 text-sm"
                          />
                        </div>
                      </div>
                      <div className="mt-1.5 flex items-center gap-2">
                        <Label htmlFor={`color-${p.slug}`} className="shrink-0 text-[11px] text-stone-warm">
                          রঙ (বক্স প্রিভিউ)
                        </Label>
                        <input
                          id={`color-${p.slug}`}
                          type="color"
                          value={/^#[0-9a-fA-F]{6}$/.test(colors[p.slug] ?? "") ? colors[p.slug] : "#6b4423"}
                          onChange={(e) => setColors((s) => ({ ...s, [p.slug]: e.target.value }))}
                          className="h-6 w-8 cursor-pointer rounded"
                          aria-label={`${p.nameBn} রঙ`}
                        />
                        <p className="ml-auto text-right text-[10px] leading-tight text-stone-warm">
                          দাম শুধু বক্স বিল্ডারে দেখাবে — কোটেশনে যাবে না
                        </p>
                      </div>
                    </div>
                  </div>
                ))}

                {/* ── product management ─────────────────────────────────── */}
                <div className="rounded-2xl border border-brand/25 bg-white/60 p-4">
                  {!showAdd ? (
                    <button
                      type="button"
                      onClick={() => setShowAdd(true)}
                      className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-brand/30 font-bengali text-sm font-bold text-brand transition hover:bg-brand/10 active:scale-[0.99]"
                    >
                      <Plus size={16} />
                      নতুন পণ্য যোগ করুন
                    </button>
                  ) : (
                    <form onSubmit={handleAddProduct} className="space-y-3">
                      <p className="font-bengali text-sm font-bold text-brand">নতুন পণ্য</p>
                      <div className="space-y-1.5">
                        <Label htmlFor="add-name-bn" className="text-xs">
                          বাংলা নাম <span className="text-brick">*</span>
                        </Label>
                        <Input
                          id="add-name-bn"
                          value={addNameBn}
                          onChange={(e) => setAddNameBn(e.target.value)}
                          placeholder="যেমন: আজওয়া"
                          className="h-11 font-bengali"
                          autoFocus
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1.5">
                          <Label htmlFor="add-name-en" className="text-xs">
                            English নাম
                          </Label>
                          <Input
                            id="add-name-en"
                            value={addNameEn}
                            onChange={(e) => setAddNameEn(e.target.value)}
                            placeholder="Ajwa"
                            className="h-11"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="add-grade" className="text-xs">
                            গ্রেড / ধরন
                          </Label>
                          <Input
                            id="add-grade"
                            value={addGradeBn}
                            onChange={(e) => setAddGradeBn(e.target.value)}
                            placeholder="প্রিমিয়াম"
                            className="h-11 font-bengali"
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">ক্যাটাগরি</Label>
                        <div className="flex flex-wrap gap-2">
                          {categories.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => setAddCategory(c.id)}
                              aria-pressed={effectiveAddCat === c.id}
                              className={cn(
                                "min-h-10 rounded-xl border px-3 font-bengali text-xs font-bold transition active:scale-[0.98]",
                                effectiveAddCat === c.id
                                  ? "border-brand bg-brand text-cream"
                                  : "border-brand/30 text-brand hover:bg-brand/10"
                              )}
                            >
                              {c.labelBn}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1.5">
                          <Label htmlFor="add-type-bn" className="text-xs">
                            ধরন — বাংলা (ঐচ্ছিক)
                          </Label>
                          <Input
                            id="add-type-bn"
                            value={addTypeBn}
                            onChange={(e) => setAddTypeBn(e.target.value.slice(0, 40))}
                            placeholder="যেমন: সুক্কারি"
                            className="h-11 font-bengali"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="add-type-en" className="text-xs">
                            Type — English (ঐচ্ছিক)
                          </Label>
                          <Input
                            id="add-type-en"
                            value={addTypeEn}
                            onChange={(e) => setAddTypeEn(e.target.value.slice(0, 40))}
                            placeholder="Sukkari"
                            className="h-11"
                          />
                        </div>
                      </div>
                      <p className="text-[10px] leading-relaxed text-stone-warm">
                        ধরন দিলে Quotation পেজের বাম পাশে ওই নামে আলাদা গ্রুপ হবে — ফাঁকা রাখলে ক্যাটাগরি অনুযায়ী দেখাবে।
                      </p>
                      <div className="space-y-1.5">
                        <Label htmlFor="add-kg" className="text-xs">
                          প্রতি বক্সে কেজি (ঐচ্ছিক — ডিফল্ট ৩)
                        </Label>
                        <Input
                          id="add-kg"
                          inputMode="decimal"
                          value={addKgPerBox}
                          onChange={(e) => setAddKgPerBox(e.target.value.replace(/[^0-9.]/g, "").slice(0, 5))}
                          placeholder="3"
                          className="h-11"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div className="space-y-1.5">
                          <Label htmlFor="add-origin" className="text-xs">
                            উৎস (ঐচ্ছিক)
                          </Label>
                          <Input
                            id="add-origin"
                            value={addOriginBn}
                            onChange={(e) => setAddOriginBn(e.target.value.slice(0, 40))}
                            placeholder="যেমন: মদিনা"
                            className="h-11 font-bengali"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="add-price" className="text-xs">
                            দাম/কেজি ৳ (বক্স বিল্ডার)
                          </Label>
                          <Input
                            id="add-price"
                            inputMode="numeric"
                            value={addPricePerKg}
                            onChange={(e) => setAddPricePerKg(e.target.value.replace(/[^0-9]/g, "").slice(0, 7))}
                            placeholder="900"
                            className="h-11"
                          />
                        </div>
                      </div>
                      <p className="text-[10px] leading-relaxed text-stone-warm">
                        দামটি শুধু বক্স বিল্ডার পেজে দেখাবে — কোটেশনে কোনো দাম যাবে না।
                      </p>
                      <div className="space-y-1.5">
                        <Label htmlFor="add-desc" className="text-xs">
                          ছোট বর্ণনা (ঐচ্ছিক)
                        </Label>
                        <Input
                          id="add-desc"
                          value={addDescBn}
                          onChange={(e) => setAddDescBn(e.target.value)}
                          placeholder="যেমন: গাঢ় কালো, নরম ও তিল-তেল দানা"
                          className="h-11 font-bengali"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="add-pack" className="text-xs">
                          প্যাকেট মাপ (ঐচ্ছিক — ডিফল্ট ৩ কেজি)
                        </Label>
                        <Input
                          id="add-pack"
                          value={addPackSize}
                          onChange={(e) => setAddPackSize(e.target.value.slice(0, 30))}
                          placeholder="৩ কেজি"
                          className="h-11 font-bengali"
                        />
                      </div>
                      <div className="flex gap-2 pt-0.5">
                        <Button
                          type="submit"
                          disabled={adding || !addNameBn.trim()}
                          className="h-11 flex-1 bg-brand text-cream hover:bg-brand-soft font-bold"
                        >
                          {adding ? <Loader2 className="animate-spin" size={17} /> : "যোগ করুন"}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={resetAddForm}
                          disabled={adding}
                          className="h-11 font-bengali"
                        >
                          বাতিল
                        </Button>
                      </div>
                    </form>
                  )}
                </div>

                {/* ── category management ─────────────────────────────────── */}
                <div className="rounded-2xl border border-gold/40 bg-white/60 p-4">
                  <div className="flex items-center gap-1.5 pb-1">
                    <Shapes size={15} className="text-brand" />
                    <h3 className="font-bengali text-sm font-bold text-brand">ক্যাটাগরি ম্যানেজমেন্ট</h3>
                  </div>
                  <p className="pb-3 text-[10px] leading-relaxed text-stone-warm">
                    নতুন ক্যাটাগরি বানালে হোমপেজের ক্যাটালগে সাথে সাথে দেখা যাবে — পণ্য যোগ করলেই তালিকায় চলে আসবে।
                  </p>

                  {/* category rows */}
                  <div className="space-y-2">
                    {categories.map((c) => {
                      const count = catProductCounts[c.id] ?? 0;
                      const imgSrc = categoryImageSrc(c);
                      return (
                        <div
                          key={c.id}
                          className="flex items-center gap-3 rounded-xl border border-gold/25 bg-cream/70 p-2.5"
                        >
                          <label
                            htmlFor={`cat-img-${c.id}`}
                            className="relative block h-11 w-11 shrink-0 cursor-pointer overflow-hidden rounded-full bg-brand-deep ring-1 ring-gold/40 transition hover:ring-gold"
                            title="ক্যাটাগরির ছবি আপলোড করুন"
                          >
                            {imgSrc ? (
                              <img
                                src={imgSrc}
                                alt={`${c.labelBn} ছবি`}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="flex h-full w-full items-center justify-center font-bengali text-[10px] font-bold leading-tight text-cream">
                                {c.labelBn.slice(0, 4)}
                              </span>
                            )}
                            {uploadingCatId === c.id && (
                              <span className="absolute inset-0 flex items-center justify-center bg-brand-deep/60">
                                <Loader2 size={14} className="animate-spin text-cream" />
                              </span>
                            )}
                          </label>
                          <input
                            id={`cat-img-${c.id}`}
                            type="file"
                            accept="image/*"
                            className="sr-only"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleUploadCategoryImage(c.id, f);
                              e.target.value = "";
                            }}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-bengali text-sm font-bold text-ink">
                              {c.labelBn}
                            </p>
                            <p className="text-[10px] text-stone-warm">
                              {toBn(count)} টি পণ্য
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <label
                              htmlFor={`cat-img-${c.id}`}
                              className={cn(
                                "inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg border border-brand/30 px-2.5 text-[11px] font-bold text-brand transition hover:bg-brand/10 active:scale-95",
                                uploadingCatId !== null && "pointer-events-none opacity-50"
                              )}
                            >
                              <ImagePlus size={12} />
                              {c.hasImage ? "বদলান" : "ছবি"}
                            </label>
                            {c.hasImage && (
                              <button
                                type="button"
                                onClick={() => handleRemoveCategoryImage(c.id)}
                                disabled={uploadingCatId !== null}
                                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-brick/30 px-2.5 text-[11px] font-bold text-brick transition hover:bg-brick/10 active:scale-95 disabled:opacity-50"
                              >
                                <Trash2 size={11} />
                                মুছুন
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDeleteCategory(c.id, c.labelBn)}
                              disabled={deletingCatId !== null}
                              className="flex h-8 w-8 items-center justify-center rounded-full text-brick/70 transition hover:bg-brick/10 hover:text-brick disabled:opacity-40"
                              aria-label={`${c.labelBn} ক্যাটাগরি মুছে ফেলুন`}
                              title="ক্যাটাগরি মুছে ফেলুন (পণ্য থাকলে আগে সরাতে হবে)"
                            >
                              {deletingCatId === c.id ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <Trash2 size={14} />
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* add category */}
                  <div className="pt-3">
                    {!showAddCat ? (
                      <button
                        type="button"
                        onClick={() => setShowAddCat(true)}
                        className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-gold/50 bg-gold/10 font-bengali text-sm font-bold text-brand-deep transition hover:bg-gold/20 active:scale-[0.99]"
                      >
                        <Plus size={16} />
                        নতুন ক্যাটাগরি বানান
                      </button>
                    ) : (
                      <form onSubmit={handleAddCategory} className="space-y-3 rounded-xl border border-gold/40 bg-cream/80 p-3">
                        <p className="font-bengali text-xs font-bold text-brand">নতুন ক্যাটাগরি</p>
                        <div className="space-y-1.5">
                          <Label htmlFor="add-cat-bn" className="text-xs">
                            বাংলা নাম <span className="text-brick">*</span>
                          </Label>
                          <Input
                            id="add-cat-bn"
                            value={addCatLabelBn}
                            onChange={(e) => setAddCatLabelBn(e.target.value.slice(0, 30))}
                            placeholder="যেমন: বাদাম ও ফল"
                            className="h-11 font-bengali"
                            autoFocus
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="add-cat-en" className="text-xs">
                            English নাম (ঐচ্ছিক — আইডি তৈরি হবে এ থেকে)
                          </Label>
                          <Input
                            id="add-cat-en"
                            value={addCatNameEn}
                            onChange={(e) => setAddCatNameEn(e.target.value.slice(0, 40))}
                            placeholder="Nuts & Fruits"
                            className="h-11"
                          />
                        </div>
                        <p className="text-[10px] leading-relaxed text-stone-warm">
                          ছবি না দিলে MENU-তে নাম দেখাবে — পরে ছবি আপলোড করতে পারবেন।
                        </p>
                        <div className="flex gap-2">
                          <Button
                            type="submit"
                            disabled={addingCat || !addCatLabelBn.trim()}
                            className="h-10 flex-1 bg-brand text-cream hover:bg-brand-soft font-bold"
                          >
                            {addingCat ? <Loader2 className="animate-spin" size={16} /> : "বানান"}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={resetAddCatForm}
                            disabled={addingCat}
                            className="h-10 font-bengali"
                          >
                            বাতিল
                          </Button>
                        </div>
                      </form>
                    )}
                  </div>
                </div>

                {/* ── quotation settings ────────────────────────── */}
                <div className="rounded-2xl border border-brand/25 bg-white/60 p-4">
                  <div className="flex items-center gap-1.5 pb-1">
                    <Settings2 size={15} className="text-brand" />
                    <h3 className="font-bengali text-sm font-bold text-brand">কোটেশন সেটিংস</h3>
                  </div>
                  <p className="pb-3 text-[10px] leading-relaxed text-stone-warm">
                    হোমপেজের Quotation বাটন থেকে পাঠানো তালিকা এই WhatsApp নম্বরে এবং ইমেইলে যাবে।
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="q-wa" className="text-[11px] text-stone-warm">
                        WhatsApp নম্বর (কান্ট্রি কোডসহ)
                      </Label>
                      <Input
                        id="q-wa"
                        inputMode="numeric"
                        value={quoteWhatsapp}
                        onChange={(e) => setQuoteWhatsapp(e.target.value.replace(/[^0-9]/g, "").slice(0, 20))}
                        placeholder="8801731779724"
                        className="h-10 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="q-mail" className="text-[11px] text-stone-warm">
                        ইমেইল
                      </Label>
                      <Input
                        id="q-mail"
                        type="email"
                        value={quoteEmail}
                        onChange={(e) => setQuoteEmail(e.target.value.slice(0, 120))}
                        placeholder="sajidchowdhury35@gmail.com"
                        className="h-10 text-sm"
                      />
                    </div>
                  </div>
                  <Button
                    type="button"
                    onClick={handleSaveSettings}
                    disabled={savingSettings}
                    className="mt-3 h-10 w-full bg-brand text-cream hover:bg-brand-soft font-bold"
                  >
                    {savingSettings ? <Loader2 className="animate-spin" size={16} /> : "কোটেশন সেটিংস সেভ করুন"}
                  </Button>
                </div>

                {/* ── box builder ────────────────────────── */}
                <div className="rounded-2xl border border-gold/40 bg-white/60 p-4">
                  <div className="flex items-center gap-1.5 pb-1">
                    <Package size={15} className="text-gold-deep" />
                    <h3 className="font-bengali text-sm font-bold text-brand">বক্স বিল্ডার — নিজের বক্স সাজান</h3>
                  </div>
                  <p className="pb-3 text-[10px] leading-relaxed text-stone-warm">
                    হিরোর &quot;নিজের বক্স সাজান&quot; বাটনের পুরো অভিজ্ঞতা — প্যাকেজিং, রিবন, ফি ও ডেলিভারি চার্জ বদলান, আর নতুন বক্স অর্ডার দেখুন। বক্সে ভরানোর খেজুর আসে উপরের পণ্যগুলো থেকেই — স্টকে থাকা ও &quot;বক্স বিল্ডার&quot; চালু পণ্যই সেখানে দেখা যাবে।
                  </p>
                  <Button
                    type="button"
                    onClick={() => setBbOpen(true)}
                    className="h-11 w-full bg-gold text-brand-deep hover:bg-gold-light font-bold"
                  >
                    <Package size={16} />
                    বক্স বিল্ডার ম্যানেজ করুন
                  </Button>
                </div>

                <Button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || productsInGrid.length === 0}
                  className="w-full h-12 bg-gold text-brand-deep hover:bg-gold-light font-bold text-base"
                >
                  {saving ? <Loader2 className="animate-spin" size={18} /> : "সেভ করুন"}
                </Button>

                {savedCount !== null && savedCount > 0 && (
                  <p className="flex items-center justify-center gap-1.5 text-xs font-semibold text-brand">
                    <CheckCircle2 size={14} />
                    {toBn(savedCount)} টি পরিবর্তন সংরক্ষিত হয়েছে
                  </p>
                )}

                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 text-xs text-stone-warm transition hover:text-brick"
                  >
                    <LogOut size={13} />
                    লগআউট
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
      {/* Box Builder management overlay — lives above the owner panel */}
      <BoxBuilderAdmin open={bbOpen} onClose={() => setBbOpen(false)} />
    </AnimatePresence>
  );
}
