import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Users, ShieldAlert, Handshake, PhoneCall, ArrowRight, AlertCircle, Briefcase } from "lucide-react";
import { Card, CardTitle } from "@/components/ui/Card";
import { VerificationBadge } from "@/components/ui/VerificationBadge";
import { PageHeader } from "@/layouts/DashboardLayout";
import { supabase } from "@/lib/supabaseClient";
import type { WorkerDirectoryEntry } from "@/types";

interface Stats {
  totalWorkers: number;
  totalEmployers: number;
  pendingVerifications: number;
  activeHires: number;
  needsCall: number;
}

export function AdminOverview() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [pending, setPending] = useState<WorkerDirectoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [totalWorkersRes, totalEmployersRes, pendingRes, activeHiresRes, needsCallRes, pendingListRes] =
        await Promise.all([
          supabase.from("worker_profiles").select("id", { count: "exact", head: true }),
          supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "employer"),
          supabase
            .from("worker_profiles")
            .select("id", { count: "exact", head: true })
            .eq("verification_status", "pending"),
          supabase.from("hires").select("id", { count: "exact", head: true }).eq("status", "active"),
          supabase.from("hires").select("id", { count: "exact", head: true }).eq("status", "requested"),
          supabase
            .from("worker_profiles")
            .select("*, profiles!id(full_name)")
            .eq("verification_status", "pending")
            .order("updated_at", { ascending: false })
            .limit(5),
        ]);

      const firstError =
        totalWorkersRes.error?.message ??
        totalEmployersRes.error?.message ??
        pendingRes.error?.message ??
        activeHiresRes.error?.message ??
        needsCallRes.error?.message ??
        pendingListRes.error?.message ??
        null;

      if (firstError) {
        setError(firstError);
      } else {
        setStats({
          totalWorkers: totalWorkersRes.count ?? 0,
          totalEmployers: totalEmployersRes.count ?? 0,
          pendingVerifications: pendingRes.count ?? 0,
          activeHires: activeHiresRes.count ?? 0,
          needsCall: needsCallRes.count ?? 0,
        });
        const rows = (pendingListRes.data ?? []).map((row) => {
          const { profiles, ...rest } = row as typeof row & { profiles: { full_name: string } | null };
          return { ...rest, full_name: profiles?.full_name ?? "Unnamed worker" } as WorkerDirectoryEntry;
        });
        setPending(rows);
      }
      setLoading(false);
    }
    load();
  }, []);

  const STAT_CARDS = stats
    ? [
        { label: "Total Workers", value: stats.totalWorkers, icon: Users },
        { label: "Total Employers", value: stats.totalEmployers, icon: Briefcase },
        { label: "Pending Verifications", value: stats.pendingVerifications, icon: ShieldAlert },
        { label: "Active Hires", value: stats.activeHires, icon: Handshake },
      ]
    : [];

  return (
    <div>
      <PageHeader title="Overview" description="Platform health at a glance." />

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
      ) : (
        <>
          {stats && stats.needsCall > 0 && (
            <Link
              to="/admin/hires"
              className="mb-6 flex items-center justify-between gap-4 rounded-[2rem] bg-slate-900 px-6 py-5 text-white hover:bg-slate-800 transition-colors"
            >
              <div className="flex items-center gap-4">
                <div className="h-11 w-11 rounded-2xl bg-emerald-500/20 flex items-center justify-center shrink-0">
                  <PhoneCall className="h-5 w-5 text-emerald-400" />
                </div>
                <div>
                  <p className="font-medium">
                    {stats.needsCall} hire{stats.needsCall === 1 ? "" : "s"} waiting on a call
                  </p>
                  <p className="text-sm text-slate-300">Confirm worker availability to keep these moving.</p>
                </div>
              </div>
              <ArrowRight className="h-5 w-5 shrink-0" />
            </Link>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
            {STAT_CARDS.map((stat) => (
              <Card key={stat.label} className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="h-11 w-11 rounded-2xl bg-emerald-50 flex items-center justify-center">
                    <stat.icon className="h-5 w-5 text-emerald-600" />
                  </div>
                </div>
                <p className="text-3xl font-semibold text-slate-900">{stat.value.toLocaleString()}</p>
                <p className="text-sm text-slate-400 mt-1">{stat.label}</p>
              </Card>
            ))}
          </div>

          <Card>
            <div className="flex items-center justify-between mb-5">
              <CardTitle>Recent pending verifications</CardTitle>
              <Link
                to="/admin/verifications"
                className="text-sm font-medium text-emerald-600 hover:text-emerald-700 flex items-center gap-1"
              >
                View all <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="divide-y divide-slate-50">
              {pending.map((worker) => (
                <div key={worker.id} className="flex items-center justify-between py-4">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-slate-100 overflow-hidden shrink-0">
                      {worker.photo_url && <img src={worker.photo_url} alt={worker.full_name} className="h-full w-full object-cover" />}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-slate-900">{worker.full_name}</p>
                      <p className="text-xs text-slate-400">
                        {worker.county} · {worker.skills[0] ?? "No skills listed"}
                      </p>
                    </div>
                  </div>
                  <VerificationBadge status={worker.verification_status} />
                </div>
              ))}
              {pending.length === 0 && <p className="text-sm text-slate-400 py-4">No pending verifications right now.</p>}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
