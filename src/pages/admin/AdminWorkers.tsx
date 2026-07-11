import { useEffect, useState } from "react";
import { AlertCircle, Phone } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { VerificationBadge } from "@/components/ui/VerificationBadge";
import { Table, TableHead, TableBody, TableRow, TableHeadCell, TableCell } from "@/components/ui/Table";
import { PageHeader } from "@/layouts/DashboardLayout";
import { supabase } from "@/lib/supabaseClient";
import { formatKsh } from "@/lib/utils";
import type { WorkerDirectoryEntry } from "@/types";

interface WorkerRowWithPhone extends WorkerDirectoryEntry {
  phone: string | null;
}

export function AdminWorkers() {
  const [workers, setWorkers] = useState<WorkerRowWithPhone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const { data, error } = await supabase
        .from("worker_profiles")
        .select("*, profiles!id(full_name)")
        .order("updated_at", { ascending: false });
      if (error) {
        setError(error.message);
        setLoading(false);
        return;
      }
      const rows = (data ?? []).map((row) => {
        const { profiles, ...rest } = row as typeof row & { profiles: { full_name: string } | null };
        return { ...rest, full_name: profiles?.full_name ?? "Unnamed worker" } as WorkerDirectoryEntry;
      });

      const { data: contacts } = await supabase
        .from("contact_info")
        .select("id, phone")
        .in("id", rows.map((r) => r.id));
      const phoneById = new Map((contacts ?? []).map((c) => [c.id, c.phone]));

      setWorkers(rows.map((r) => ({ ...r, phone: phoneById.get(r.id) ?? null })));
      setLoading(false);
    }
    load();
  }, []);

  return (
    <div>
      <PageHeader title="All Workers" description={`${workers.length} workers registered on the platform`} />

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-2xl bg-red-50 text-red-600 px-5 py-3 text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <Card className="p-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="h-8 w-8 rounded-full border-2 border-slate-200 border-t-emerald-500 animate-spin" />
          </div>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeadCell>Worker</TableHeadCell>
                <TableHeadCell>Phone</TableHeadCell>
                <TableHeadCell>County</TableHeadCell>
                <TableHeadCell>Skills</TableHeadCell>
                <TableHeadCell>Rate</TableHeadCell>
                <TableHeadCell>Impressions</TableHeadCell>
                <TableHeadCell>Clicks</TableHeadCell>
                <TableHeadCell>Status</TableHeadCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {workers.map((worker) => (
                <TableRow key={worker.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-xl bg-slate-100 overflow-hidden shrink-0">
                        {worker.photo_url && (
                          <img src={worker.photo_url} alt={worker.full_name} className="h-full w-full object-cover" />
                        )}
                      </div>
                      <span className="font-medium text-slate-900">{worker.full_name}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    {worker.phone ? (
                      <a href={`tel:${worker.phone}`} className="inline-flex items-center gap-1.5 text-emerald-600 hover:text-emerald-700">
                        <Phone className="h-3.5 w-3.5" /> {worker.phone}
                      </a>
                    ) : (
                      <span className="text-red-500 text-xs">No phone</span>
                    )}
                  </TableCell>
                  <TableCell>{worker.county || "—"}</TableCell>
                  <TableCell>{worker.skills.join(", ") || "—"}</TableCell>
                  <TableCell>{formatKsh(worker.salary_ksh)}/mo</TableCell>
                  <TableCell>{worker.impressions_count.toLocaleString()}</TableCell>
                  <TableCell>{worker.clicks_count.toLocaleString()}</TableCell>
                  <TableCell>
                    <VerificationBadge status={worker.verification_status} />
                  </TableCell>
                </TableRow>
              ))}
              {workers.length === 0 && (
                <TableRow>
                  <TableCell className="text-slate-400 text-sm py-8" colSpan={8}>
                    No worker profiles yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
