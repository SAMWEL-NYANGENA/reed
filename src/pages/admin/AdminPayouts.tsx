import { useEffect, useState } from "react";
import { HandCoins, AlertCircle } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Table, TableHead, TableBody, TableRow, TableHeadCell, TableCell } from "@/components/ui/Table";
import { PageHeader } from "@/layouts/DashboardLayout";
import { supabase } from "@/lib/supabaseClient";
import { formatKsh } from "@/lib/utils";
import type { PaymentRow } from "@/types";

interface PaymentWithNames extends PaymentRow {
  profiles: { full_name: string } | null; // employer
  hires: { worker_profiles: { profiles: { full_name: string } | null } | null } | null;
}

const STATUS_TONE: Record<PaymentRow["status"], "emerald" | "amber" | "red"> = {
  completed: "emerald",
  pending: "amber",
  failed: "red",
};

export function AdminPayouts() {
  const [payments, setPayments] = useState<PaymentWithNames[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const { data, error } = await supabase
        .from("payments")
        .select("*, profiles!id(full_name), hires(worker_profiles(profiles!id(full_name)))")
        .order("created_at", { ascending: false });
      if (error) setError(error.message);
      else setPayments((data ?? []) as PaymentWithNames[]);
      setLoading(false);
    }
    load();
  }, []);

  const totalCollected = payments
    .filter((p) => p.status === "completed")
    .reduce((sum, p) => sum + p.amount_ksh, 0);
  const pendingCount = payments.filter((p) => p.status === "pending").length;

  return (
    <div>
      <PageHeader title="Payments" description="Unlock-fee revenue collected from employers via M-Pesa." />

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-2xl bg-red-50 text-red-600 px-5 py-3 text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-6 mb-8">
        <Card className="p-6">
          <div className="h-11 w-11 rounded-2xl bg-emerald-50 flex items-center justify-center mb-4">
            <HandCoins className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="text-3xl font-semibold text-slate-900">{formatKsh(totalCollected)}</p>
          <p className="text-sm text-slate-400 mt-1">Total collected</p>
        </Card>
        <Card className="p-6">
          <div className="h-11 w-11 rounded-2xl bg-amber-50 flex items-center justify-center mb-4">
            <HandCoins className="h-5 w-5 text-amber-600" />
          </div>
          <p className="text-3xl font-semibold text-slate-900">{pendingCount}</p>
          <p className="text-sm text-slate-400 mt-1">Payments awaiting confirmation</p>
        </Card>
      </div>

      <Card className="p-0 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <div className="h-8 w-8 rounded-full border-2 border-slate-200 border-t-emerald-500 animate-spin" />
          </div>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeadCell>Employer</TableHeadCell>
                <TableHeadCell>Worker</TableHeadCell>
                <TableHeadCell>Amount</TableHeadCell>
                <TableHeadCell>Provider</TableHeadCell>
                <TableHeadCell>Status</TableHeadCell>
                <TableHeadCell>Date</TableHeadCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {payments.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium text-slate-900">{p.profiles?.full_name ?? "—"}</TableCell>
                  <TableCell>{p.hires?.worker_profiles?.profiles?.full_name ?? "—"}</TableCell>
                  <TableCell>{formatKsh(p.amount_ksh)}</TableCell>
                  <TableCell className="uppercase text-xs text-slate-400">{p.provider}</TableCell>
                  <TableCell>
                    <Badge tone={STATUS_TONE[p.status]}>{p.status}</Badge>
                  </TableCell>
                  <TableCell className="text-slate-400 text-xs">
                    {new Date(p.created_at).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}
                  </TableCell>
                </TableRow>
              ))}
              {payments.length === 0 && (
                <TableRow>
                  <TableCell className="text-slate-400 text-sm py-8" colSpan={6}>
                    No payments yet — they'll show up here once an employer unlocks a chat.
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
