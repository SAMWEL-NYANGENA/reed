import { useEffect, useState } from "react";
import { Heart, AlertCircle } from "lucide-react";
import { WorkerCard } from "@/components/WorkerCard";
import { PageHeader } from "@/layouts/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabaseClient";
import type { WorkerDirectoryEntry } from "@/types";

export function EmployerSaved() {
  const { profile } = useAuth();
  const [workers, setWorkers] = useState<WorkerDirectoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;

    async function load() {
      setLoading(true);
      const { data, error } = await supabase
        .from("saved_workers")
        .select("worker_profiles(*, profiles!id(full_name))")
        .eq("employer_id", profile!.id);

      if (error) {
        setError(error.message);
      } else {
        const rows = (data ?? [])
          .map((row) => {
            const wp = row.worker_profiles as unknown as
              | (WorkerDirectoryEntry & { profiles: { full_name: string } | null })
              | null;
            if (!wp) return null;
            const { profiles, ...rest } = wp;
            return { ...rest, full_name: profiles?.full_name ?? "Unnamed worker" } as WorkerDirectoryEntry;
          })
          .filter((w): w is WorkerDirectoryEntry => w !== null);
        setWorkers(rows);
      }
      setLoading(false);
    }
    load();
  }, [profile]);

  return (
    <div>
      <PageHeader title="Saved" description="Workers you've bookmarked for later." />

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
            <Heart className="h-6 w-6 text-slate-400" />
          </div>
          <p className="font-medium text-slate-700">No saved workers yet</p>
          <p className="text-sm text-slate-400 mt-1">Bookmark a worker from Browse to see them here.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {workers.map((worker) => (
            <WorkerCard key={worker.id} worker={worker} />
          ))}
        </div>
      )}
    </div>
  );
}
