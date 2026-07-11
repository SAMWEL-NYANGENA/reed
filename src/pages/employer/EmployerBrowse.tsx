import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SlidersHorizontal, SearchX, AlertCircle } from "lucide-react";
import { Select } from "@/components/ui/Select";
import { Card } from "@/components/ui/Card";
import { WorkerCard } from "@/components/WorkerCard";
import { PageHeader } from "@/layouts/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabaseClient";
import { KENYAN_COUNTIES, COMMON_SKILLS } from "@/types";
import type { WorkerDirectoryEntry } from "@/types";

const SALARY_BANDS = [
  { label: "Any budget", max: Infinity },
  { label: "Up to Ksh 15,000", max: 15000 },
  { label: "Up to Ksh 20,000", max: 20000 },
  { label: "Up to Ksh 25,000", max: 25000 },
  { label: "Up to Ksh 30,000", max: 30000 },
];

export function EmployerBrowse() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [workers, setWorkers] = useState<WorkerDirectoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [county, setCounty] = useState("All counties");
  const [skill, setSkill] = useState("All skills");
  const [salaryIndex, setSalaryIndex] = useState(0);
  const [hiringId, setHiringId] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    async function load() {
      setLoading(true);
      // RLS already restricts employers to verified rows, but the explicit
      // filter here keeps the query self-documenting.
      const { data, error } = await supabase
        .from("worker_profiles")
        .select("*, profiles!id(full_name)")
        .eq("verification_status", "verified")
        .eq("is_available", true);

      if (error) {
        setError(error.message);
      } else {
        const rows = (data ?? []).map((row) => {
          const { profiles, ...rest } = row as typeof row & { profiles: { full_name: string } | null };
          return { ...rest, full_name: profiles?.full_name ?? "Unnamed worker" } as WorkerDirectoryEntry;
        });
        setWorkers(rows);
        // Fire-and-forget: counts as one impression per worker for this
        // browse session, not per filter change or re-render.
        if (rows.length > 0) {
          supabase.rpc("increment_worker_impressions", { worker_ids: rows.map((r) => r.id) });
        }
      }
      setLoading(false);
    }
    load();
  }, []);

  useEffect(() => {
    if (!profile) return;
    supabase
      .from("saved_workers")
      .select("worker_id")
      .eq("employer_id", profile.id)
      .then(({ data }) => setSavedIds(new Set((data ?? []).map((r) => r.worker_id))));
  }, [profile]);

  async function handleToggleSave(worker: WorkerDirectoryEntry) {
    if (!profile) return;
    const alreadySaved = savedIds.has(worker.id);
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (alreadySaved) next.delete(worker.id);
      else next.add(worker.id);
      return next;
    });

    if (alreadySaved) {
      await supabase.from("saved_workers").delete().eq("employer_id", profile.id).eq("worker_id", worker.id);
    } else {
      await supabase.from("saved_workers").insert({ employer_id: profile.id, worker_id: worker.id });
    }
  }

  const filtered = useMemo(() => {
    return workers.filter((w) => {
      if (county !== "All counties" && w.county !== county) return false;
      if (skill !== "All skills" && !w.skills.includes(skill)) return false;
      if (w.salary_ksh > SALARY_BANDS[salaryIndex].max) return false;
      return true;
    });
  }, [workers, county, skill, salaryIndex]);

  async function handleHire(worker: WorkerDirectoryEntry) {
    if (!profile) return;
    if (!profile.phone) {
      setError("Add a phone number in Account & Verification first — we call you to arrange payment once the worker confirms.");
      navigate("/employer/account");
      return;
    }
    setHiringId(worker.id);
    setError(null);
    supabase.rpc("increment_worker_click", { worker_id: worker.id });

    // If there's already a live conversation with this worker, reuse it rather
    // than stacking duplicate hire requests — either way we land in the inbox.
    const { data: existing } = await supabase
      .from("hires")
      .select("id")
      .eq("employer_id", profile.id)
      .eq("worker_id", worker.id)
      .not("status", "in", "(ended,worker_declined)")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    let hireId = existing?.id ?? null;
    if (!hireId) {
      const { data, error } = await supabase
        .from("hires")
        .insert({ employer_id: profile.id, worker_id: worker.id, status: "requested" })
        .select("id")
        .single();
      if (error) {
        setHiringId(null);
        setError(error.message);
        return;
      }
      hireId = data.id;
    }

    setHiringId(null);
    // Drop the employer straight into the worker's thread. It opens on the
    // "Confirming availability" state until an admin confirms the worker.
    navigate("/employer/messages", { state: { hireId } });
  }

  return (
    <div>
      <PageHeader title="Browse Workers" description={`${filtered.length} workers match your filters`} />

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-2xl bg-red-50 text-red-600 px-5 py-3 text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <Card className="mb-8 p-6">
        <div className="flex items-center gap-2 mb-4 text-slate-500">
          <SlidersHorizontal className="h-4 w-4" />
          <span className="text-sm font-medium">Filters</span>
        </div>
        <div className="grid sm:grid-cols-3 gap-4">
          <Select label="County" value={county} onChange={(e) => setCounty(e.target.value)}>
            <option>All counties</option>
            {KENYAN_COUNTIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Select label="Skill" value={skill} onChange={(e) => setSkill(e.target.value)}>
            <option>All skills</option>
            {COMMON_SKILLS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
          <Select label="Salary" value={salaryIndex} onChange={(e) => setSalaryIndex(Number(e.target.value))}>
            {SALARY_BANDS.map((band, i) => (
              <option key={band.label} value={i}>
                {band.label}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <div className="h-8 w-8 rounded-full border-2 border-slate-200 border-t-emerald-500 animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center py-24">
          <div className="h-14 w-14 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
            <SearchX className="h-6 w-6 text-slate-400" />
          </div>
          <p className="font-medium text-slate-700">No workers match those filters</p>
          <p className="text-sm text-slate-400 mt-1">Try widening your county, skill, or budget selection.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((worker) => (
            <WorkerCard
              key={worker.id}
              worker={worker}
              onHire={handleHire}
              hiring={hiringId === worker.id}
              isSaved={savedIds.has(worker.id)}
              onToggleSave={handleToggleSave}
            />
          ))}
        </div>
      )}
    </div>
  );
}
