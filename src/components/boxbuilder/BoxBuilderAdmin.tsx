"use client";

// ─── Box Builder owner management ────────────────────────────────────────────
// Full-screen overlay opened from the admin panel. Everything the customer
// wizard shows is editable here: packaging, date varieties, ribbons, fees,
// delivery tiers, order WhatsApp number — plus incoming box orders.

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Download,
  ImagePlus,
  Loader2,
  Package,
  Phone,
  Plus,
  Save,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { withBasePath } from "@/lib/base-path";
import { fileToCompressedDataUrl } from "@/lib/images";
import { toBn, formatBnDateTime } from "@/lib/bn";
import { cn } from "@/lib/utils";
import { weightLabelBn } from "@/lib/box-types";
import type { BoxCartLine, BoxOrderPublic } from "@/lib/box-types";

type AdminPackage = {
  id: string;
  nameBn: string;
  descBn: string;
  icon: string;
  chambers: number;
  sizes: { kg: number; price: number }[];
  sortOrder: number;
  active: boolean;
};

type AdminDate = {
  id: string;
  nameBn: string;
  originBn: string;
  pricePerKg: number;
  color: string;
  descBn: string;
  hasImage: boolean;
  imageVersion: number;
  sortOrder: number;
  active: boolean;
};

type AdminRibbon = {
  id: string;
  nameBn: string;
  color: string;
  price: number;
  sortOrder: number;
  active: boolean;
};

type AdminConfig = {
  enabled: boolean;
  titleBn: string;
  subtitleBn: string;
  stepKg: number;
  ribbonCardFee: number;
  deliveryTiers: [number, number][];
  paymentNoteBn: string;
  whatsapp: string;
  effectiveWhatsapp: string;
};

type AdminData = {
  config: AdminConfig;
  packages: AdminPackage[];
  dates: AdminDate[];
  ribbons: AdminRibbon[];
  orders: BoxOrderPublic[];
};

type Tab = "settings" | "packages" | "dates" | "ribbons" | "orders";

const money = (n: number) => `৳${Math.round(n).toLocaleString("en-IN")}`;

export default function BoxBuilderAdmin({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("settings");
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState(false);

  // config form state
  const [cfg, setCfg] = useState<AdminConfig | null>(null);
  const [savingCfg, setSavingCfg] = useState(false);
  const [savingEntity, setSavingEntity] = useState(false);

  // add forms
  const [showAddPkg, setShowAddPkg] = useState(false);
  const [showAddDate, setShowAddDate] = useState(false);
  const [showAddRib, setShowAddRib] = useState(false);

  const load = useCallback(async () => {
    // silent refresh — `loading` starts true and flips once the first fetch lands
    try {
      const res = await fetch(withBasePath("/api/admin/box-builder"), { cache: "no-store" });
      const json = (await res.json()) as (AdminData & { ok?: boolean }) | null;
      if (res.ok && json?.ok) {
        setData(json);
        setCfg(json.config);
      } else {
        toast.error("বক্স বিল্ডার ডেটা লোড করা যায়নি");
      }
    } catch {
      toast.error("সংযোগ সমস্যা — আবার চেষ্টা করুন");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // reload everything each time the panel opens (tab selection is preserved
    // between opens — handy when the owner keeps checking the orders tab)
    if (!open) return;
    let alive = true;
    fetch(withBasePath("/api/admin/box-builder"), { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: (AdminData & { ok?: boolean }) | null) => {
        if (!alive) return;
        if (json?.ok) {
          setData(json);
          setCfg(json.config);
        } else {
          toast.error("বক্স বিল্ডার ডেটা লোড করা যায়নি");
        }
      })
      .catch(() => toast.error("সংযোগ সমস্যা — আবার চেষ্টা করুন"))
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [open]);

  async function saveConfig() {
    if (!cfg) return;
    setSavingCfg(true);
    try {
      const res = await fetch(withBasePath("/api/admin/box-builder"), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cfg),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && json.ok) {
        toast.success("বক্স বিল্ডার সেটিংস সেভ হয়েছে");
        load();
      } else {
        toast.error(json.error || "সেভ করা যায়নি");
      }
    } catch {
      toast.error("সংযোগ সমস্যা — আবার চেষ্টা করুন");
    } finally {
      setSavingCfg(false);
    }
  }

  async function entity(kind: "package" | "date" | "ribbon", action: "create" | "update" | "delete", payload: Record<string, unknown>) {
    setSavingEntity(true);
    try {
      const res = await fetch(withBasePath("/api/admin/box-builder"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, action, data: payload }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && json.ok) {
        load();
        return true;
      }
      toast.error(json.error || "পরিবর্তন করা যায়নি");
      return false;
    } catch {
      toast.error("সংযোগ সমস্যা — আবার চেষ্টা করুন");
      return false;
    } finally {
      setSavingEntity(false);
    }
  }

  async function uploadImage(id: string, file: File) {
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 700, 0.8);
      const res = await fetch(withBasePath("/api/admin/box-builder/date-image"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, dataUrl }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && json.ok) {
        toast.success("ছবি আপলোড হয়েছে");
        load();
      } else {
        toast.error(json.error || "আপলোড করা যায়নি");
      }
    } catch {
      toast.error("ছবি প্রসেস করা যায়নি");
    }
  }

  async function removeImage(id: string) {
    try {
      const res = await fetch(withBasePath(`/api/admin/box-builder/date-image?id=${encodeURIComponent(id)}`), { method: "DELETE" });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (res.ok && json.ok) {
        toast.success("ছবি মুছে ফেলা হয়েছে");
        load();
      } else {
        toast.error(json.error || "মুছে ফেলা যায়নি");
      }
    } catch {
      toast.error("সংযোগ সমস্যা — আবার চেষ্টা করুন");
    }
  }

  async function setOrderStatus(orderId: string, status: "new" | "done") {
    try {
      const res = await fetch(withBasePath("/api/admin/box-builder"), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, status }),
      });
      const json = (await res.json()) as { ok?: boolean };
      if (res.ok && json.ok) {
        setData((d) => (d ? { ...d, orders: d.orders.map((o) => (o.id === orderId ? { ...o, status } : o)) } : d));
      }
    } catch {
      toast.error("সংযোগ সমস্যা");
    }
  }

  async function deleteOrder(orderId: string) {
    if (!window.confirm(`অর্ডার ${orderId} মুছে ফেলবেন?`)) return;
    try {
      const res = await fetch(withBasePath(`/api/admin/box-builder?orderId=${encodeURIComponent(orderId)}`), { method: "DELETE" });
      const json = (await res.json()) as { ok?: boolean };
      if (res.ok && json.ok) {
        toast.success("অর্ডার মুছে ফেলা হয়েছে");
        load();
      }
    } catch {
      toast.error("সংযোগ সমস্যা");
    }
  }

  function downloadOrders() {
    if (!data || data.orders.length === 0) {
      toast.warning("ডাউনলোড করার অর্ডার নেই");
      return;
    }
    const lines: string[] = [`=== AL-KAWSAR বক্স বিল্ডার — অর্ডার তালিকা ===`, ""];
    for (const o of data.orders) {
      lines.push(`অর্ডার ${o.id} — ${formatBnDateTime(o.createdAt)} — ${o.status === "new" ? "নতুন" : "সম্পন্ন"}`);
      if (o.name) lines.push(`নাম: ${o.name}`);
      lines.push(`ফোন: ${o.phone}`);
      if (o.address) lines.push(`ঠিকানা: ${o.address}`);
      o.boxes.forEach((b, i) => {
        lines.push(` বক্স ${toBn(i + 1)}: ${b.packageName} ${weightLabelBn(b.sizeKg, toBn)}`);
        b.items.forEach((it) => lines.push(`  • ${it.name} — ${weightLabelBn(it.kg, toBn)} = ${money(it.total)}`));
        if (b.ribbonName || b.cardText) lines.push(`  🎀 ${b.ribbonName || "—"}${b.cardText ? ` · 💌 "${b.cardText}"` : ""}`);
      });
      lines.push(`বক্সসহ: ${money(o.boxTotal)} · ডেলিভারি: ${money(o.delivery)} · সর্বমোট: ${money(o.grandTotal)}`);
      lines.push("");
    }
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `box-orders-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  const newOrders = data?.orders.filter((o) => o.status === "new").length ?? 0;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] bg-brand-deep/90 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="বক্স বিল্ডার ম্যানেজমেন্ট"
        >
          <motion.div
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: "spring", stiffness: 280, damping: 30 }}
            className="absolute inset-2 sm:inset-6 flex flex-col overflow-hidden rounded-3xl bg-cream shadow-2xl"
          >
            {/* header */}
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gold/25 bg-cream/95 px-5 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <Package size={18} className="shrink-0 text-gold-deep" />
                <div className="min-w-0">
                  <h2 className="font-bengali text-base font-bold text-brand">বক্স বিল্ডার ম্যানেজমেন্ট</h2>
                  <p className="font-bengali text-[11px] text-stone-warm">নিজের বক্স সাজান — প্যাকেজিং, খেজুর, রিবন ও অর্ডার</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-stone-warm transition hover:bg-brand/10"
                aria-label="বন্ধ করুন"
              >
                <X size={18} />
              </button>
            </div>

            {/* tabs */}
            <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-gold/20 bg-linen px-4 py-2">
              {(
                [
                  { id: "settings", label: "সেটিংস" },
                  { id: "packages", label: "প্যাকেজিং" },
                  { id: "dates", label: "খেজুর" },
                  { id: "ribbons", label: "রিবন" },
                  { id: "orders", label: `অর্ডার${newOrders > 0 ? ` (${toBn(newOrders)})` : ""}` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={cn(
                    "shrink-0 rounded-full px-3.5 py-1.5 font-bengali text-xs font-bold transition",
                    tab === t.id ? "bg-brand text-cream" : "text-stone-warm hover:bg-brand/10 hover:text-brand"
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* body */}
            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              {loading ? (
                <div className="flex items-center justify-center py-16 text-stone-warm">
                  <Loader2 className="animate-spin" size={24} />
                </div>
              ) : !data || !cfg ? (
                <p className="py-16 text-center font-bengali text-sm text-stone-warm">ডেটা লোড করা যায়নি — আবার খুলুন।</p>
              ) : (
                <>
                  {/* ── settings tab ── */}
                  {tab === "settings" && (
                    <div className="mx-auto max-w-lg space-y-4">
                      <div className="flex items-center justify-between rounded-2xl border border-gold/30 bg-linen p-4">
                        <div>
                          <p className="font-bengali text-sm font-bold text-brand">বক্স বিল্ডার চালু</p>
                          <p className="font-bengali text-[11px] text-stone-warm">বন্ধ করলে হিরো বাটন ও পেজ দেখাবে &quot;এখন বন্ধ আছে&quot;</p>
                        </div>
                        <SwitchRow checked={cfg.enabled} onChange={(v) => setCfg({ ...cfg, enabled: v })} label="বক্স বিল্ডার চালু" />
                      </div>

                      <Field label="শিরোনাম (বাংলা)">
                        <input value={cfg.titleBn} onChange={(e) => setCfg({ ...cfg, titleBn: e.target.value })} className={inputCls} />
                      </Field>
                      <Field label="সাব-টাইটেল">
                        <input value={cfg.subtitleBn} onChange={(e) => setCfg({ ...cfg, subtitleBn: e.target.value })} className={inputCls} />
                      </Field>
                      <div className="grid grid-cols-2 gap-3">
                        <Field label="প্রতি চাপে যোগ (কেজি)">
                          <input
                            type="number"
                            step="0.05"
                            min="0.05"
                            value={cfg.stepKg}
                            onChange={(e) => setCfg({ ...cfg, stepKg: Number(e.target.value) })}
                            className={inputCls}
                          />
                        </Field>
                        <Field label="রিবন/কার্ড ফি (৳)">
                          <input
                            type="number"
                            min="0"
                            value={cfg.ribbonCardFee}
                            onChange={(e) => setCfg({ ...cfg, ribbonCardFee: Number(e.target.value) })}
                            className={inputCls}
                          />
                        </Field>
                      </div>
                      <Field label="অর্ডার WhatsApp নম্বর (কান্ট্রি কোডসহ, খালি = কোটেশন নম্বর)">
                        <input
                          inputMode="numeric"
                          value={cfg.whatsapp}
                          onChange={(e) => setCfg({ ...cfg, whatsapp: e.target.value.replace(/[^0-9]/g, "").slice(0, 20) })}
                          placeholder={cfg.effectiveWhatsapp || "8801731779724"}
                          className={inputCls}
                        />
                      </Field>
                      <Field label="চেকআউট নোট">
                        <textarea value={cfg.paymentNoteBn} rows={2} onChange={(e) => setCfg({ ...cfg, paymentNoteBn: e.target.value })} className={inputCls} />

                      </Field>

                      <div className="rounded-2xl border border-gold/30 bg-linen p-4">
                        <p className="pb-2 font-bengali text-sm font-bold text-brand">🚚 ডেলিভারি চার্জ (ওজন অনুযায়ী)</p>
                        <p className="pb-2.5 font-bengali text-[11px] text-stone-warm">প্রতি ধাপ: &quot;এই কেজি পর্যন্ত&quot; → &quot;চার্জ&quot;। শেষ ধাপ সবসময় ফলব্যাক।</p>
                        {cfg.deliveryTiers.map((t, i) => (
                          <div key={i} className="mb-2 flex items-center gap-2">
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              value={t[0]}
                              onChange={(e) => {
                                const tiers = cfg.deliveryTiers.map((x, xi) => (xi === i ? [Number(e.target.value), x[1]] : x));
                                setCfg({ ...cfg, deliveryTiers: tiers as [number, number][] });
                              }}
                              className={cn(inputCls, "w-28")}
                              aria-label="ওজন পর্যন্ত কেজি"
                            />
                            <span className="shrink-0 font-bengali text-xs text-stone-warm">কেজি পর্যন্ত →</span>
                            <input
                              type="number"
                              min="0"
                              value={t[1]}
                              onChange={(e) => {
                                const tiers = cfg.deliveryTiers.map((x, xi) => (xi === i ? [x[0], Number(e.target.value)] : x));
                                setCfg({ ...cfg, deliveryTiers: tiers as [number, number][] });
                              }}
                              className={cn(inputCls, "w-24")}
                              aria-label="ডেলিভারি চার্জ"
                            />
                            <span className="shrink-0 font-bengali text-xs text-stone-warm">৳</span>
                            <button
                              type="button"
                              onClick={() => setCfg({ ...cfg, deliveryTiers: cfg.deliveryTiers.filter((_, xi) => xi !== i) })}
                              className="ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-brick/70 transition hover:bg-brick/10 hover:text-brick"
                              aria-label="ধাপ মুছুন"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() => setCfg({ ...cfg, deliveryTiers: [...cfg.deliveryTiers, [999999, 460]] as [number, number][] })}
                          className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-brand/30 px-3 py-1.5 font-bengali text-xs font-bold text-brand transition hover:bg-brand/10"
                        >
                          <Plus size={13} />
                          নতুন ধাপ
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={saveConfig}
                        disabled={savingCfg}
                        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand font-bengali text-sm font-bold text-cream transition hover:bg-brand-soft disabled:opacity-60"
                      >
                        {savingCfg ? <Loader2 size={17} className="animate-spin" /> : <Save size={16} />}
                        সেটিংস সেভ করুন
                      </button>
                    </div>
                  )}

                  {/* ── packages tab ── */}
                  {tab === "packages" && (
                    <div className="mx-auto max-w-lg space-y-4">
                      {data.packages.map((p) => (
                        <PackageCard key={p.id} pkg={p} onSave={(payload) => entity("package", "update", payload)} onDelete={() => entity("package", "delete", { id: p.id })} disabled={savingEntity} />
                      ))}
                      {showAddPkg ? (
                        <PackageCard
                          pkg={null}
                          onSave={async (payload) => {
                            const ok = await entity("package", "create", payload);
                            if (ok) setShowAddPkg(false);
                            return ok;
                          }}
                          onCancel={() => setShowAddPkg(false)}
                          disabled={savingEntity}
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowAddPkg(true)}
                          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-gold/50 bg-gold/10 font-bengali text-sm font-bold text-brand-deep transition hover:bg-gold/20"
                        >
                          <Plus size={15} />
                          নতুন প্যাকেজিং
                        </button>
                      )}
                    </div>
                  )}

                  {/* ── dates tab ── */}
                  {tab === "dates" && (
                    <div className="mx-auto max-w-lg space-y-4">
                      {data.dates.map((d) => (
                        <DateCard key={d.id} d={d} onSave={(payload) => entity("date", "update", payload)} onDelete={() => entity("date", "delete", { id: d.id })} onUpload={(file) => uploadImage(d.id, file)} onRemoveImage={() => removeImage(d.id)} disabled={savingEntity} />
                      ))}
                      {showAddDate ? (
                        <DateCard
                          d={null}
                          onSave={async (payload) => {
                            const ok = await entity("date", "create", payload);
                            if (ok) setShowAddDate(false);
                            return ok;
                          }}
                          onCancel={() => setShowAddDate(false)}
                          disabled={savingEntity}
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowAddDate(true)}
                          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-gold/50 bg-gold/10 font-bengali text-sm font-bold text-brand-deep transition hover:bg-gold/20"
                        >
                          <Plus size={15} />
                          নতুন খেজুর
                        </button>
                      )}
                    </div>
                  )}

                  {/* ── ribbons tab ── */}
                  {tab === "ribbons" && (
                    <div className="mx-auto max-w-lg space-y-4">
                      <p className="font-bengali text-[11px] text-stone-warm">
                        &quot;রিবন লাগবে না&quot; অপশনটি সবসময় থাকে — এখানে শুধু আসল রিবনগুলো যোগ করুন।
                      </p>
                      {data.ribbons.map((r) => (
                        <RibbonCard key={r.id} r={r} onSave={(payload) => entity("ribbon", "update", payload)} onDelete={() => entity("ribbon", "delete", { id: r.id })} disabled={savingEntity} />
                      ))}
                      {showAddRib ? (
                        <RibbonCard
                          r={null}
                          onSave={async (payload) => {
                            const ok = await entity("ribbon", "create", payload);
                            if (ok) setShowAddRib(false);
                            return ok;
                          }}
                          onCancel={() => setShowAddRib(false)}
                          disabled={savingEntity}
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => setShowAddRib(true)}
                          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-gold/50 bg-gold/10 font-bengali text-sm font-bold text-brand-deep transition hover:bg-gold/20"
                        >
                          <Plus size={15} />
                          নতুন রিবন
                        </button>
                      )}
                    </div>
                  )}

                  {/* ── orders tab ── */}
                  {tab === "orders" && (
                    <div className="mx-auto max-w-lg space-y-4">
                      <div className="flex items-center gap-2">
                        <p className="font-bengali text-xs text-stone-warm">
                          {toBn(data.orders.length)}টি অর্ডার · {toBn(newOrders)}টি নতুন
                        </p>
                        <button
                          type="button"
                          onClick={downloadOrders}
                          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-brand/30 px-3 py-1.5 font-bengali text-xs font-bold text-brand transition hover:bg-brand/10"
                        >
                          <Download size={13} />
                          সব ডাউনলোড (.txt)
                        </button>
                      </div>
                      {data.orders.length === 0 && (
                        <p className="rounded-2xl border border-dashed border-gold/40 bg-linen py-10 text-center font-bengali text-sm text-stone-warm">
                          এখনো কোনো অর্ডার আসেনি।
                        </p>
                      )}
                      {data.orders.map((o) => (
                        <OrderCard key={o.id} o={o} onStatus={(s) => setOrderStatus(o.id, s)} onDelete={() => deleteOrder(o.id)} />
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ── small building blocks ─────────────────────────────────────────────────────

const inputCls =
  "h-10 w-full rounded-xl border border-brand/30 bg-white px-3 font-bengali text-sm outline-none transition focus:border-gold";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="font-bengali text-[11px] font-semibold text-stone-warm">{label}</label>
      {children}
    </div>
  );
}

function SwitchRow({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative h-7 w-12 shrink-0 rounded-full transition",
        checked ? "bg-brand" : "bg-stone-warm/40"
      )}
    >
      <span
        className={cn(
          "absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all",
          checked ? "left-6" : "left-1"
        )}
      />
    </button>
  );
}

function CardShell({ children, dim }: { children: React.ReactNode; dim?: boolean }) {
  return <div className={cn("rounded-2xl border border-gold/30 bg-linen p-4", dim && "opacity-60")}>{children}</div>;
}

/** Package editor — p=null means "add new". */
function PackageCard({
  pkg,
  onSave,
  onCancel,
  onDelete,
  disabled,
}: {
  pkg: AdminPackage | null;
  onSave: (payload: Record<string, unknown>) => Promise<boolean>;
  onCancel?: () => void;
  onDelete?: () => void;
  disabled: boolean;
}) {
  const [nameBn, setNameBn] = useState(pkg?.nameBn ?? "");
  const [descBn, setDescBn] = useState(pkg?.descBn ?? "");
  const [icon, setIcon] = useState(pkg?.icon ?? "paper");
  const [chambers, setChambers] = useState(String(pkg?.chambers ?? 0));
  const [sizes, setSizes] = useState<{ kg: string; price: string }[]>(
    (pkg?.sizes ?? [{ kg: "1", price: "0" }]).map((s) => ({ kg: String(s.kg), price: String(s.price) }))
  );
  const [active, setActive] = useState(pkg?.active ?? true);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!nameBn.trim()) {
      toast.warning("প্যাকেজিংয়ের নাম দিন");
      return;
    }
    setBusy(true);
    const ok = await onSave({
      ...(pkg ? { id: pkg.id } : {}),
      nameBn,
      descBn,
      icon,
      chambers: Number(chambers) || 0,
      sizes: sizes.map((s) => ({ kg: Number(s.kg), price: Number(s.price) || 0 })),
      active,
    });
    setBusy(false);
    if (ok && !pkg) onCancel?.();
  }

  return (
    <CardShell dim={disabled || (pkg ? !active : false)}>
      <div className="flex items-center justify-between gap-2 pb-2">
        <p className="font-bengali text-sm font-bold text-brand">{pkg ? pkg.nameBn : "নতুন প্যাকেজিং"}</p>
        <div className="flex items-center gap-2">
          {pkg && (
            <>
              <span className={cn("text-[11px] font-bold", active ? "text-brand" : "text-stone-warm")}>{active ? "চালু" : "বন্ধ"}</span>
              <SwitchRow checked={active} onChange={setActive} label="প্যাকেজিং চালু" />
              {onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm(`${pkg.nameBn} মুছে ফেলবেন?`)) onDelete();
                  }}
                  className="flex h-8 w-8 items-center justify-center rounded-full text-brick/70 transition hover:bg-brick/10 hover:text-brick"
                  aria-label="মুছে ফেলুন"
                >
                  <Trash2 size={15} />
                </button>
              )}
            </>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="নাম (বাংলা)">
          <input value={nameBn} onChange={(e) => setNameBn(e.target.value)} className={inputCls} placeholder="যেমন: কার্টন" />
        </Field>
        <Field label="আইকন">
          <select value={icon} onChange={(e) => setIcon(e.target.value)} className={cn(inputCls, "cursor-pointer")}>
            <option value="paper">সাধারণ ব্যাগ</option>
            <option value="carton">কার্টন</option>
            <option value="plastic">প্লাস্টিক বক্স</option>
          </select>
        </Field>
        <Field label="বর্ণনা">
          <input value={descBn} onChange={(e) => setDescBn(e.target.value)} className={inputCls} placeholder="ছোট বর্ণনা" />
        </Field>
        <Field label="চেম্বার সংখ্যা (০ = সাধারণ)">
          <input type="number" min="0" max="24" value={chambers} onChange={(e) => setChambers(e.target.value)} className={inputCls} />
        </Field>
      </div>
      <div className="mt-3">
        <p className="pb-1.5 font-bengali text-[11px] font-semibold text-stone-warm">সাইজসমূহ (কেজি · প্যাকেজিং মূল্য ৳)</p>
        {sizes.map((s, i) => (
          <div key={i} className="mb-2 flex items-center gap-2">
            <input
              type="number"
              step="0.5"
              min="0.25"
              value={s.kg}
              onChange={(e) => setSizes(sizes.map((x, xi) => (xi === i ? { ...x, kg: e.target.value } : x)))}
              className={cn(inputCls, "w-24")}
              aria-label="সাইজ কেজি"
            />
            <span className="shrink-0 font-bengali text-xs text-stone-warm">কেজি ·</span>
            <input
              type="number"
              min="0"
              value={s.price}
              onChange={(e) => setSizes(sizes.map((x, xi) => (xi === i ? { ...x, price: e.target.value } : x)))}
              className={cn(inputCls, "w-24")}
              aria-label="প্যাকেজিং মূল্য"
            />
            <span className="shrink-0 font-bengali text-xs text-stone-warm">৳</span>
            {sizes.length > 1 && (
              <button
                type="button"
                onClick={() => setSizes(sizes.filter((_, xi) => xi !== i))}
                className="ml-auto flex h-8 w-8 items-center justify-center rounded-full text-brick/70 transition hover:bg-brick/10 hover:text-brick"
                aria-label="সাইজ মুছুন"
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={() => setSizes([...sizes, { kg: "1", price: "0" }])}
          className="inline-flex items-center gap-1.5 rounded-lg border border-brand/30 px-3 py-1.5 font-bengali text-xs font-bold text-brand transition hover:bg-brand/10"
        >
          <Plus size={13} />
          সাইজ যোগ করুন
        </button>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={save}
          disabled={busy || disabled}
          className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-brand font-bengali text-sm font-bold text-cream transition hover:bg-brand-soft disabled:opacity-60"
        >
          {busy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
          সেভ করুন
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="h-10 rounded-xl border border-brand/30 px-4 font-bengali text-sm font-bold text-brand transition hover:bg-brand/10">
            বাতিল
          </button>
        )}
      </div>
    </CardShell>
  );
}

/** Date variety editor — d=null means "add new". */
function DateCard({
  d,
  onSave,
  onCancel,
  onDelete,
  onUpload,
  onRemoveImage,
  disabled,
}: {
  d: AdminDate | null;
  onSave: (payload: Record<string, unknown>) => Promise<boolean>;
  onCancel?: () => void;
  onDelete?: () => void;
  onUpload?: (file: File) => void;
  onRemoveImage?: () => void;
  disabled: boolean;
}) {
  const [nameBn, setNameBn] = useState(d?.nameBn ?? "");
  const [originBn, setOriginBn] = useState(d?.originBn ?? "");
  const [price, setPrice] = useState(String(d?.pricePerKg ?? 0));
  const [color, setColor] = useState(d?.color ?? "#6b4423");
  const [descBn, setDescBn] = useState(d?.descBn ?? "");
  const [active, setActive] = useState(d?.active ?? true);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!nameBn.trim()) {
      toast.warning("খেজুরের নাম দিন");
      return;
    }
    setBusy(true);
    const ok = await onSave({
      ...(d ? { id: d.id } : {}),
      nameBn,
      originBn,
      pricePerKg: Number(price) || 0,
      color,
      descBn,
      active,
    });
    setBusy(false);
    if (ok && !d) onCancel?.();
  }

  return (
    <CardShell dim={disabled || (d ? !active : false)}>
      <div className="flex items-center gap-3 pb-2">
        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-[#f2e2c4] to-[#e2c793]">
          {d?.hasImage ? (
            <img
              src={withBasePath(`/api/box-builder/date-image/${encodeURIComponent(d.id)}?v=${d.imageVersion}`)}
              alt={d.nameBn}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-lg" style={{ background: color }} />
          )}
        </div>
        <p className="min-w-0 flex-1 truncate font-bengali text-sm font-bold text-brand">{d ? d.nameBn : "নতুন খেজুর"}</p>
        {d && (
          <div className="flex items-center gap-2">
            <span className={cn("text-[11px] font-bold", active ? "text-brand" : "text-stone-warm")}>{active ? "চালু" : "বন্ধ"}</span>
            <SwitchRow checked={active} onChange={setActive} label="খেজুর চালু" />
            {onDelete && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`${d.nameBn} মুছে ফেলবেন?`)) onDelete();
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full text-brick/70 transition hover:bg-brick/10 hover:text-brick"
                aria-label="মুছে ফেলুন"
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        )}
      </div>
      {d && onUpload && (
        <div className="flex items-center gap-2 pb-2.5">
          <label className="inline-flex min-h-8 cursor-pointer items-center gap-1 rounded-lg border border-brand/30 px-2.5 font-bengali text-[11px] font-bold text-brand transition hover:bg-brand/10">
            <ImagePlus size={13} />
            {d.hasImage ? "ছবি বদলান" : "ছবি দিন"}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUpload(f);
                e.target.value = "";
              }}
            />
          </label>
          {d.hasImage && onRemoveImage && (
            <button
              type="button"
              onClick={onRemoveImage}
              className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-brick/30 px-2.5 font-bengali text-[11px] font-bold text-brick transition hover:bg-brick/10"
            >
              <X size={13} />
              ছবি সরান
            </button>
          )}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="নাম (বাংলা)">
          <input value={nameBn} onChange={(e) => setNameBn(e.target.value)} className={inputCls} placeholder="যেমন: আজওয়া" />
        </Field>
        <Field label="উৎস">
          <input value={originBn} onChange={(e) => setOriginBn(e.target.value)} className={inputCls} placeholder="মদিনা" />
        </Field>
        <Field label="দাম / কেজি (৳)">
          <input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} />
        </Field>
        <Field label="রঙ (SVG প্রিভিউ)">
          <div className="flex h-10 items-center gap-2 rounded-xl border border-brand/30 bg-white px-2">
            <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : "#6b4423"} onChange={(e) => setColor(e.target.value)} className="h-6 w-8 cursor-pointer rounded" aria-label="রঙ বাছুন" />
            <input value={color} onChange={(e) => setColor(e.target.value)} className="w-full bg-transparent font-mono text-xs outline-none" />
          </div>
        </Field>
      </div>
      <div className="mt-2.5">
        <Field label="বর্ণনা">
          <textarea value={descBn} rows={2} onChange={(e) => setDescBn(e.target.value)} className={cn(inputCls, "h-auto py-2")} />
        </Field>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={save}
          disabled={busy || disabled}
          className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-brand font-bengali text-sm font-bold text-cream transition hover:bg-brand-soft disabled:opacity-60"
        >
          {busy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
          সেভ করুন
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="h-10 rounded-xl border border-brand/30 px-4 font-bengali text-sm font-bold text-brand transition hover:bg-brand/10">
            বাতিল
          </button>
        )}
      </div>
    </CardShell>
  );
}

/** Ribbon editor — r=null means "add new". */
function RibbonCard({
  r,
  onSave,
  onCancel,
  onDelete,
  disabled,
}: {
  r: AdminRibbon | null;
  onSave: (payload: Record<string, unknown>) => Promise<boolean>;
  onCancel?: () => void;
  onDelete?: () => void;
  disabled: boolean;
}) {
  const [nameBn, setNameBn] = useState(r?.nameBn ?? "");
  const [color, setColor] = useState(r?.color ?? "#c9972b");
  const [price, setPrice] = useState(String(r?.price ?? 0));
  const [active, setActive] = useState(r?.active ?? true);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!nameBn.trim()) {
      toast.warning("রিবনের নাম দিন");
      return;
    }
    setBusy(true);
    const ok = await onSave({
      ...(r ? { id: r.id } : {}),
      nameBn,
      color,
      price: Number(price) || 0,
      active,
    });
    setBusy(false);
    if (ok && !r) onCancel?.();
  }

  return (
    <CardShell dim={disabled || (r ? !active : false)}>
      <div className="flex items-center justify-between gap-2 pb-2">
        <div className="flex items-center gap-2">
          <i className="h-5 w-5 rounded-full border border-black/10" style={{ background: color }} aria-hidden />
          <p className="font-bengali text-sm font-bold text-brand">{r ? r.nameBn : "নতুন রিবন"}</p>
        </div>
        {r && (
          <div className="flex items-center gap-2">
            <span className={cn("text-[11px] font-bold", active ? "text-brand" : "text-stone-warm")}>{active ? "চালু" : "বন্ধ"}</span>
            <SwitchRow checked={active} onChange={setActive} label="রিবন চালু" />
            {onDelete && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`${r.nameBn} মুছে ফেলবেন?`)) onDelete();
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full text-brick/70 transition hover:bg-brick/10 hover:text-brick"
                aria-label="মুছে ফেলুন"
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        <Field label="নাম">
          <input value={nameBn} onChange={(e) => setNameBn(e.target.value)} className={inputCls} placeholder="সোনালি রিবন" />
        </Field>
        <Field label="রঙ">
          <div className="flex h-10 items-center gap-1.5 rounded-xl border border-brand/30 bg-white px-2">
            <input type="color" value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : "#c9972b"} onChange={(e) => setColor(e.target.value)} className="h-6 w-7 cursor-pointer rounded" aria-label="রঙ বাছুন" />
            <input value={color} onChange={(e) => setColor(e.target.value)} className="w-full bg-transparent font-mono text-xs outline-none" />
          </div>
        </Field>
        <Field label="ফি (৳)">
          <input type="number" min="0" value={price} onChange={(e) => setPrice(e.target.value)} className={inputCls} />
        </Field>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={save}
          disabled={busy || disabled}
          className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-brand font-bengali text-sm font-bold text-cream transition hover:bg-brand-soft disabled:opacity-60"
        >
          {busy ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
          সেভ করুন
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="h-10 rounded-xl border border-brand/30 px-4 font-bengali text-sm font-bold text-brand transition hover:bg-brand/10">
            বাতিল
          </button>
        )}
      </div>
    </CardShell>
  );
}

/** One incoming box order. */
function OrderCard({ o, onStatus, onDelete }: { o: BoxOrderPublic; onStatus: (s: "new" | "done") => void; onDelete: () => void }) {
  const boxes = o.boxes as BoxCartLine[];
  return (
    <div className="rounded-2xl border border-gold/30 bg-white p-4">
      <div className="flex items-center gap-2 flex-wrap">
        <span className="font-bengali text-sm font-extrabold text-brand">{o.id}</span>
        <span className="font-bengali text-[11px] text-stone-warm">{formatBnDateTime(o.createdAt)}</span>
        <span className={cn("ml-auto rounded-full px-2.5 py-0.5 text-[11px] font-bold", o.status === "new" ? "bg-[#fdeef5] text-[#8c2f57]" : "bg-[#eef7f0] text-brand")}>
          {o.status === "new" ? "নতুন" : "সম্পন্ন"}
        </span>
      </div>
      <div className="mt-2 space-y-0.5 font-bengali text-[13px]">
        <p>
          📞 <b>{o.phone}</b>
          {o.name ? ` · ${o.name}` : ""}
        </p>
        {o.address && <p className="text-stone-warm">📍 {o.address}</p>}
        {boxes.map((b, i) => (
          <div key={i} className="pt-1.5">
            <p className="font-bold">
              বক্স {toBn(i + 1)}: {b.packageName} {weightLabelBn(b.sizeKg, toBn)}
            </p>
            {b.items.map((it, j) => (
              <p key={j} className="pl-4 text-[#5d4c3a]">
                • {it.name} — {weightLabelBn(it.kg, toBn)} = {money(it.total)}
              </p>
            ))}
            {(b.ribbonName || b.cardText) && (
              <p className="pl-4 text-xs text-gold-deep">
                🎀 {b.ribbonName || "—"}
                {b.cardText ? ` · 💌 "${b.cardText}"` : ""}
              </p>
            )}
          </div>
        ))}
        <p className="pt-1.5 font-bold">
          বক্সসহ: {money(o.boxTotal)} · ডেলিভারি: {money(o.delivery)} · সর্বমোট: {money(o.grandTotal)}
        </p>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={`tel:+88${o.phone}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-brand px-3.5 font-bengali text-xs font-bold text-cream transition hover:bg-brand-soft">
          <Phone size={13} />
          কল
        </a>
        <a
          href={`https://wa.me/88${o.phone}?text=${encodeURIComponent(`আসসালামু আলাইকুম! আপনার অর্ডার ${o.id} (${money(o.grandTotal)}) পেয়েছি। ডেলিভারি ও পেমেন্ট (বিকাশ / ক্যাশ অন ডেলিভারি) নিশ্চিত করতে আমরা কল করব। — AL-KAWSAR`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#e2136e] px-3.5 font-bengali text-xs font-bold text-white transition hover:brightness-105"
        >
          হোয়াটসঅ্যাপ
        </a>
        <button
          type="button"
          onClick={() => onStatus(o.status === "new" ? "done" : "new")}
          className="inline-flex min-h-9 items-center rounded-full border border-brand/30 bg-white px-3.5 font-bengali text-xs font-bold text-brand transition hover:bg-brand/10"
        >
          {o.status === "new" ? "সম্পন্ন হিসেবে দাখিল" : "আবার খুলুন"}
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="ml-auto inline-flex min-h-9 items-center rounded-full border border-brick/40 bg-white px-3.5 font-bengali text-xs font-bold text-brick transition hover:bg-brick/10"
        >
          মুছুন
        </button>
      </div>
    </div>
  );
}
