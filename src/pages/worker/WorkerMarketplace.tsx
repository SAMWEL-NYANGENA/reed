import { useEffect, useState } from "react";
import { AlertCircle, Store } from "lucide-react";
import { WorkerCard } from "@/components/WorkerCard";
import { PageHeader } from "@/layouts/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabaseClient";
import type { WorkerDirectoryEntry } from "@/types";

export function WorkerMarketplace() {
  const { profile } = useAuth();
  const [workers, setWorkers] = useState<WorkerDirectoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      // No verification/availability filter here: RLS already limits what
      // comes back to "verified + available" workers plus the caller's own
      // row (see migration 0005), so a worker always sees themselves here
      // even while pending review or toggled unavailable.
      const { data, error } = await supabase.from("worker_profiles").select("*, profiles!id(full_name)");

      if (error) {
        setError(error.message);
      } else {
        const rows = (data ?? []).map((row) => {
          const { profiles, ...rest } = row as typeof row & { profiles: { full_name: string } | null };
          return { ...rest, full_name: profiles?.full_name ?? "Unnamed worker" } as WorkerDirectoryEntry;
        });
        setWorkers(rows);
      }
      setLoading(false);
    }
    load();
  }, []);

  return (
    <div>
      <PageHeader
        title="Marketplace"
        description="See how you appear alongside other workers employers are browsing."
      />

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
      ) : workers.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center py-24">
          <div className="h-14 w-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
            <Store className="h-6 w-6 text-slate-400" />
          </div>
          <p className="font-medium text-slate-700">No one's listed yet</p>
          <p className="text-sm text-slate-400 mt-1">Complete your profile to be the first employers see.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {workers.map((worker) => (
            <WorkerCard key={worker.id} worker={worker} isSelf={worker.id === profile?.id} />
          ))}
        </div>
      )}
    </div>
  );
}
