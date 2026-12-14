"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Plus, Edit2, Trash2, Download, Search, Layers, Loader2, ArrowRight } from "lucide-react";
import { useConfirm } from "@/context/ConfirmDialogContext";

export default function AdminFloorPlansPage() {
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const confirm = useConfirm();

  const fetchPlans = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/floor-plans");
      const json = await res.json();
      if (json.success) {
        setPlans(json.data || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  const handleDelete = async (id: string, title: string) => {
    const ok = await confirm({
      title: "Delete Floor Plan?",
      message: `Are you sure you want to delete floor plan "${title}"? This action cannot be undone.`,
      confirmText: "Delete Plan",
      cancelText: "Cancel",
      type: "danger",
      icon: "trash",
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/admin/floor-plans/${id}`, { method: "DELETE" });
      const json = await res.json();
      if (json.success) {
        setPlans(plans.filter((p) => p.id !== id));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filtered = plans.filter((p) => {
    if (selectedCategory !== "ALL" && p.category !== selectedCategory) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return p.title?.toLowerCase().includes(q) || p.slug?.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#e2e8f0] pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0f172a] font-serif">
            Digital Floor Plan Kits
          </h1>
          <p className="text-xs sm:text-sm text-[#475569] mt-1 font-medium">
            Manage downloadable architectural CAD/PDF blueprint packages, dimensions, and customer licenses.
          </p>
        </div>
        <Link
          href="/admin/floor-plans/new"
          className="px-5 py-3 bg-[#38bdf8] hover:bg-[#0ea5e9] text-[#0f172a] rounded-xl text-xs font-black uppercase tracking-wider shadow-sm transition-all inline-flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Floor Plan</span>
        </Link>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 sm:p-5 rounded-[20px] border border-[#e2e8f0] shadow-[0_12px_35px_rgba(16,24,40,0.04)] flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        <div className="relative w-full lg:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#475569]" />
          <input
            type="text"
            placeholder="Search blueprints by name, slug..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-[#f8f9fa] border border-[#d5d9e0] rounded-xl text-xs text-[#0f172a] font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#38bdf8]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {["ALL", "Cabins", "ADUs", "Barndominiums", "Modern Residential", "Duplex & Multi-Family"].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                selectedCategory === cat
                  ? "bg-[#0f172a] text-white shadow-xs"
                  : "bg-[#f8f9fa] text-[#475569] hover:text-[#0f172a] hover:bg-[#e2e8f0] border border-[#d5d9e0]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Plans Table */}
      <div className="bg-white rounded-[20px] border border-[#e2e8f0] shadow-[0_12px_35px_rgba(16,24,40,0.04)] overflow-hidden">
        {loading ? (
          <div className="py-20 text-center text-xs text-[#475569] flex flex-col items-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-[#38bdf8]" />
            <span>Loading floor plan packages...</span>
          </div>
        ) : filtered.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[700px]">
              <thead className="bg-[#f8f9fa] text-[#475569] uppercase text-[10px] font-bold border-b border-[#e2e8f0] tracking-wider font-mono">
                <tr>
                  <th className="px-5 py-4">Blueprint Model</th>
                  <th className="px-5 py-4">Category</th>
                  <th className="px-5 py-4">Specifications</th>
                  <th className="px-5 py-4">Price</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e2e8f0]">
                {filtered.map((plan) => (
                  <tr key={plan.id} className="hover:bg-[#f8f9fa]/70 transition-colors">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3.5">
                        <div className="relative w-14 h-14 rounded-xl bg-[#f8f9fa] overflow-hidden shrink-0 border border-[#e2e8f0]">
                          <Image
                            src={plan.preview_image || plan.previewImage || "https://images.unsplash.com/photo-1510798831971-661eb04b3739?q=80&w=600&auto=format&fit=crop"}
                            alt={plan.title}
                            fill
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-[#0f172a] text-sm font-sans">{plan.title}</div>
                          <div className="text-[#475569] text-[11px] font-mono mt-0.5">/{plan.slug}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="px-2.5 py-1 rounded-lg bg-[#f8f9fa] border border-[#d5d9e0] text-[#0f172a] text-[11px] font-bold">
                        {plan.category}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-[#0f172a]">
                      <div className="font-medium">
                        {plan.square_feet || plan.squareFeet} sqft • {plan.bedrooms} Bed / {plan.bathrooms} Bath
                      </div>
                      <div className="text-[11px] text-[#475569]">{plan.dimensions}</div>
                    </td>
                    <td className="px-5 py-4 font-bold text-[#0f172a] text-sm font-serif">
                      ${plan.sale_price || plan.salePrice || plan.price}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase ${
                          plan.status === "PUBLISHED"
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : "bg-amber-50 text-amber-800 border border-amber-200"
                        }`}
                      >
                        {plan.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right space-x-2">
                      <Link
                        href={`/admin/floor-plans/${plan.id}`}
                        className="p-2 rounded-xl text-[#0f172a] hover:bg-white hover:border-[#d5d9e0] border border-transparent inline-block transition-all shadow-2xs"
                        title="Edit Blueprint Kit"
                      >
                        <Edit2 className="w-4 h-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleDelete(plan.id, plan.title)}
                        className="p-2 rounded-xl text-[#475569] hover:text-[#1d4ed8] hover:bg-red-50 border border-transparent hover:border-red-200 inline-block transition-all cursor-pointer"
                        title="Delete Blueprint Kit"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-20 text-center text-xs text-[#475569] font-medium">
            No floor plan blueprint kits found matching your query.
          </div>
        )}
      </div>
    </div>
  );
}
