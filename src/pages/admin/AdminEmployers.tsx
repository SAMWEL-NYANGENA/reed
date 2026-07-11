import { useEffect, useState } from "react";
import { Check, X, AlertCircle, FileText } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Table, TableHead, TableBody, TableRow, TableHeadCell, TableCell } from "@/components/ui/Table";
import { PageHeader } from "@/layouts/DashboardLayout";
import { supabase } from "@/lib/supabaseClient";
import type { EmployerDocumentRow } from "@/types";

interface EmployerRow {
  id: string;
  full_name: string;
  created_at: string;
  phone: string | null;
  document: EmployerDocumentRow | null;
}

const DOC_STATUS_TONE: Record<EmployerDocumentRow["status"], "emerald" | "amber" | "red"> = {
  verified: "emerald",
  uploaded: "amber",
  rejected: "red",
};

export function AdminEmployers() {
  const [employers, setEmployers] = useState<EmployerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    const [{ data: profiles, error: profilesError }, { data: docs }, { data: contacts }] = await Promise.all([
      supabase.from("profiles").select("id, full_name, created_at").eq("role", "employer"),
      supabase.from("employer_documents").select("*").order("created_at", { ascending: false }),
      supabase.from("contact_info").select("id, phone"),
    ]);

    if (profilesError) {
      setError(profilesError.message);
      setLoading(false);
      return;
    }

    const phoneById = new Map((contacts ?? []).map((c) => [c.id, c.phone]));
    // Most recent document per employer wins.
    const latestDocByEmployer = new Map<string, EmployerDocumentRow>();
    for (const doc of (docs ?? []) as EmployerDocumentRow[]) {
      if (!latestDocByEmployer.has(doc.employer_id)) latestDocByEmployer.set(doc.employer_id, doc);
    }

    const rows: EmployerRow[] = (profiles ?? []).map((p) => ({
      id: p.id,
      full_name: p.full_name,
      created_at: p.created_at,
      phone: phoneById.get(p.id) ?? null,
      document: latestDocByEmployer.get(p.id) ?? null,
    }));

    setEmployers(rows);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  async function reviewDocument(docId: string, status: "verified" | "rejected") {
    setUpdatingId(docId);
    setError(null);
    const { error } = await supabase
      .from("employer_documents")
      .update({ status, reviewed_at: new Date().toISOString() })
      .eq("id", docId);
    setUpdatingId(null);
    if (error) {
      setError(error.message);
      return;
    }
    setEmployers((prev) =>
      prev.map((e) => (e.document?.id === docId ? { ...e, document: { ...e.document!, status } } : e))
    );
  }

  return (
    <div>
      <PageHeader title="Employers" description="Employer directory and ID verification." />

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
                <TableHeadCell>Employer</TableHeadCell>
                <TableHeadCell>Phone</TableHeadCell>
                <TableHeadCell>ID document</TableHeadCell>
                <TableHeadCell className="text-right">Actions</TableHeadCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {employers.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="font-medium text-slate-900">{e.full_name}</TableCell>
                  <TableCell>{e.phone ?? <span className="text-red-500 text-xs">No phone on file</span>}</TableCell>
                  <TableCell>
                    {e.document ? (
                      <Badge tone={DOC_STATUS_TONE[e.document.status]}>
                        <FileText className="h-3.5 w-3.5" />
                        {e.document.status}
                      </Badge>
                    ) : (
                      <span className="text-slate-400 text-xs">Not uploaded</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {e.document && e.document.status === "uploaded" && (
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          size="sm"
                          variant="primary"
                          className="!px-3"
                          disabled={updatingId === e.document.id}
                          onClick={() => reviewDocument(e.document!.id, "verified")}
                        >
                          <Check className="h-3.5 w-3.5" /> Approve
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          className="!px-3"
                          disabled={updatingId === e.document.id}
                          onClick={() => reviewDocument(e.document!.id, "rejected")}
                        >
                          <X className="h-3.5 w-3.5" /> Reject
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {employers.length === 0 && (
                <TableRow>
                  <TableCell className="text-slate-400 text-sm py-8" colSpan={4}>
                    No employers registered yet.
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
