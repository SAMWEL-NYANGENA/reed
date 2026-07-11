import { useEffect, useState } from "react";
import { Phone, Check, X, AlertCircle, StickyNote, RotateCcw } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/layouts/DashboardLayout";
import { supabase } from "@/lib/supabaseClient";
import { formatKsh } from "@/lib/utils";
import type { HireRow } from "@/types";

interface HireQueueRow extends HireRow {
  employer: { full_name: string; phone: string | null } | null;
  worker: { full_name: string; phone: string | null; county: string; skills: string[] } | null;
}

const STATUS_CONFIG: Record<HireRow["status"], { label: string; tone: "amber" | "emerald" | "red" | "slate" }> = {
  requested: { label: "Needs a call", tone: "amber" },
  worker_confirmed: { label: "Awaiting employer payment", tone: "slate" },
  worker_declined: { label: "Worker declined", tone: "red" },
  active: { label: "Chat open", tone: "emerald" },
  ended: { label: "Ended", tone: "slate" },
};

// Requests needing action float to the top; settled ones sink down.
const STATUS_ORDER: HireRow["status"][] = ["requested", "worker_confirmed", "active", "worker_declined", "ended"];

export function AdminHires() {
  const [hires, setHires] = useState<HireQueueRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  // Controlled from Admin > Settings. When off, confirming a worker as
  // available opens the chat immediately instead of waiting on M-Pesa.
  const [paymentsEnabled, setPaymentsEnabled] = useState(true);

  async function refresh() {
    setLoading(true);
    const { data: settings } = await supabase.from("app_settings").select("payments_enabled").eq("id", 1).single();
    if (settings) setPaymentsEnabled(settings.payments_enabled);

    const { data, error } = await supabase
      .from("hires")
      .select(
        "*, employer:profiles!hires_employer_id_fkey(full_name), worker:worker_profiles(county, skills, profiles!id(full_name))"
      )
      .order("created_at", { ascending: false });

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    // Contact numbers live in their own table (see migration 0002), so a
    // second query fills them in — admin RLS allows reading any row there.
    const ids = Array.from(
      new Set((data ?? []).flatMap((h: any) => [h.employer_id, h.worker_id]))
    );
    const { data: contacts } = await supabase.from("contact_info").select("id, phone").in("id", ids);
    const phoneById = new Map((contacts ?? []).map((c) => [c.id, c.phone]));

    const rows: HireQueueRow[] = (data ?? []).map((h: any) => ({
      ...h,
      employer: h.employer ? { full_name: h.employer.full_name, phone: phoneById.get(h.employer_id) ?? null } : null,
      worker: h.worker
        ? {
            full_name: h.worker.profiles?.full_name ?? "Worker",
            phone: phoneById.get(h.worker_id) ?? null,
            county: h.worker.county,
            skills: h.worker.skills,
          }
        : null,
    }));

    rows.sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status));
    setHires(rows);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  async function setStatus(id: string, status: HireRow["status"]) {
    setUpdatingId(id);
    setError(null);
    // With payment collection off, "worker available" should open the chat
    // right away rather than parking the hire on "awaiting employer payment".
    const skipPayment = status === "worker_confirmed" && !paymentsEnabled;
    const patch = skipPayment ? { status: "active" as const, payment_status: "paid" as const } : { status };
    const { error } = await supabase.from("hires").update(patch).eq("id", id);
    setUpdatingId(null);
    if (error) {
      setError(error.message);
      return;
    }
    setHires((prev) =>
      prev
        .map((h) => (h.id === id ? { ...h, ...patch } : h))
        .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status))
    );
  }

  // Manual override for the automatic 24h expiry (migration 0007): re-locks
  // the chat immediately and sends the hire back to "awaiting payment"
  // rather than waiting for the scheduled job or a quiet 24h window.
  async function resetPayment(id: string) {
    setUpdatingId(id);
    setError(null);
    const patch = { status: "worker_confirmed" as const, payment_status: "unpaid" as const };
    const { error } = await supabase.from("hires").update(patch).eq("id", id);
    setUpdatingId(null);
    if (error) {
      setError(error.message);
      return;
    }
    setHires((prev) =>
      prev
        .map((h) => (h.id === id ? { ...h, ...patch, paid_at: null } : h))
        .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status))
    );
  }

  async function saveNote(id: string) {
    const note = noteDrafts[id];
    if (note === undefined) return;
    setUpdatingId(id);
    const { error } = await supabase.from("hires").update({ admin_notes: note }).eq("id", id);
    setUpdatingId(null);
    if (error) {
      setError(error.message);
      return;
    }
    setHires((prev) => prev.map((h) => (h.id === id ? { ...h, admin_notes: note } : h)));
  }

  return (
    <div>
      <PageHeader
        title="Hires"
        description="Call the worker first to confirm availability, then the employer to arrange payment. No contacts are shared in-app — this is the only place they're visible."
      />

      {!paymentsEnabled && (
        <div className="mb-6 flex items-center gap-2 rounded-2xl bg-amber-50 text-amber-700 px-5 py-3 text-sm">
          <AlertCircle className="h-4 w-4" />
          Payment collection is off (Admin &gt; Settings). Confirming a worker as available opens the chat
          immediately, skipping M-Pesa.
        </div>
      )}

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-2xl bg-red-50 text-red-600 px-5 py-3 text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <div className="h-8 w-8 rounded-full border-2 border-slate-200 border-t-emerald-500 animate-spin" />
        </div>
      ) : hires.length === 0 ? (
        <Card className="text-center py-16 text-sm text-slate-400">No hire requests yet.</Card>
      ) : (
        <div className="flex flex-col gap-4">
          {hires.map((hire) => {
            const config = STATUS_CONFIG[hire.status];
            return (
              <Card key={hire.id} className="p-6">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                  <div className="grid sm:grid-cols-2 gap-6 flex-1">
                    <div>
                      <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1.5">Employer</p>
                      <p className="text-sm font-semibold text-slate-900">{hire.employer?.full_name ?? "—"}</p>
                      {hire.employer?.phone ? (
                        <a
                          href={`tel:${hire.employer.phone}`}
                          className="mt-1 inline-flex items-center gap-1.5 text-sm text-emerald-600 hover:text-emerald-700"
                        >
                          <Phone className="h-3.5 w-3.5" /> {hire.employer.phone}
                        </a>
                      ) : (
                        <p className="mt-1 text-xs text-red-500">No phone on file</p>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1.5">Worker</p>
                      <p className="text-sm font-semibold text-slate-900">{hire.worker?.full_name ?? "—"}</p>
                      {hire.worker?.phone ? (
                        <a
                          href={`tel:${hire.worker.phone}`}
                          className="mt-1 inline-flex items-center gap-1.5 text-sm text-emerald-600 hover:text-emerald-700"
                        >
                          <Phone className="h-3.5 w-3.5" /> {hire.worker.phone}
                        </a>
                      ) : (
                        <p className="mt-1 text-xs text-red-500">No phone on file</p>
                      )}
                      <p className="mt-1 text-xs text-slate-400">
                        {hire.worker?.county} · {hire.worker?.skills?.[0] ?? "—"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-start lg:items-end gap-3 shrink-0">
                    <Badge tone={config.tone}>{config.label}</Badge>
                    <p className="text-xs text-slate-400">
                      Fee {formatKsh(hire.unlock_fee_ksh)} · {hire.payment_status}
                    </p>
                    {hire.status === "active" && hire.payment_status === "paid" && (
                      <>
                        {hire.paid_at && (
                          <p className="text-xs text-slate-400">Paid {new Date(hire.paid_at).toLocaleString()}</p>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={updatingId === hire.id}
                          onClick={() => resetPayment(hire.id)}
                          title="Re-lock this chat now and send the hire back to awaiting payment. Otherwise it auto-expires 24h after payment if the conversation goes quiet."
                        >
                          <RotateCcw className="h-3.5 w-3.5" /> Reset payment
                        </Button>
                      </>
                    )}
                    {hire.status === "requested" && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={updatingId === hire.id}
                          onClick={() => setStatus(hire.id, "worker_confirmed")}
                        >
                          <Check className="h-3.5 w-3.5" /> Worker available
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          disabled={updatingId === hire.id}
                          onClick={() => setStatus(hire.id, "worker_declined")}
                        >
                          <X className="h-3.5 w-3.5" /> Not available
                        </Button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-5 pt-5 border-t border-slate-50 flex items-start gap-2">
                  <StickyNote className="h-4 w-4 text-slate-300 mt-2.5 shrink-0" />
                  <input
                    value={noteDrafts[hire.id] ?? hire.admin_notes ?? ""}
                    onChange={(e) => setNoteDrafts((prev) => ({ ...prev, [hire.id]: e.target.value }))}
                    onBlur={() => saveNote(hire.id)}
                    placeholder="Call notes (e.g. 'worker confirmed, starts Monday')..."
                    className="flex-1 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 text-xs text-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-400"
                  />
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
