import { useEffect, useState } from "react";
import { Check, X, AlertCircle, FileText, ChevronDown, ChevronUp, ExternalLink, ImageOff } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { VerificationBadge } from "@/components/ui/VerificationBadge";
import { Badge } from "@/components/ui/Badge";
import { Table, TableHead, TableBody, TableRow, TableHeadCell, TableCell } from "@/components/ui/Table";
import { PageHeader } from "@/layouts/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabaseClient";
import { cn } from "@/lib/utils";
import type { WorkerDirectoryEntry, VerificationStatus, DocumentRow } from "@/types";

const DOC_TYPE_LABEL: Record<DocumentRow["doc_type"], string> = {
  national_id: "National ID",
  reference_letter: "Reference letter",
};

const DOC_STATUS_TONE: Record<DocumentRow["status"], "emerald" | "amber" | "red"> = {
  verified: "emerald",
  uploaded: "amber",
  rejected: "red",
};

const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "webp", "gif", "heic"];

// Signed URLs are short-lived on purpose — they're fetched fresh each time
// an admin expands a worker's row rather than generated for every document
// on every page load, and don't need to outlive that viewing session.
const SIGNED_URL_TTL_SECONDS = 600;

interface DocumentWithUrl extends DocumentRow {
  signedUrl: string | null;
  urlError: string | null;
}

export function AdminVerifications() {
  const { profile } = useAuth();
  const [workers, setWorkers] = useState<WorkerDirectoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [expandedWorkerId, setExpandedWorkerId] = useState<string | null>(null);
  const [docsByWorker, setDocsByWorker] = useState<Record<string, DocumentWithUrl[]>>({});
  const [loadingDocsId, setLoadingDocsId] = useState<string | null>(null);
  const [docsError, setDocsError] = useState<string | null>(null);

  useEffect(() => {
    refresh();
  }, []);

  async function refresh() {
    setLoading(true);
    const { data, error } = await supabase
      .from("worker_profiles")
      .select("*, profiles!id(full_name)")
      .order("updated_at", { ascending: false });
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

  async function setStatus(id: string, status: VerificationStatus) {
    setUpdatingId(id);
    setError(null);
    const { error } = await supabase
      .from("worker_profiles")
      .update({
        verification_status: status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", id);

    // Also stamp who reviewed the worker's most recent documents, so the
    // audit trail (reviewed_by / reviewed_at) is populated on approve/reject.
    if (!error && profile) {
      await supabase
        .from("documents")
        .update({
          status: status === "verified" ? "verified" : status === "rejected" ? "rejected" : "uploaded",
          reviewed_by: profile.id,
          reviewed_at: new Date().toISOString(),
        })
        .eq("worker_id", id);
    }

    setUpdatingId(null);
    if (error) {
      setError(error.message);
      return;
    }
    setWorkers((prev) => prev.map((w) => (w.id === id ? { ...w, verification_status: status } : w)));
  }

  function isImagePath(path: string) {
    const ext = path.split(".").pop()?.toLowerCase();
    return !!ext && IMAGE_EXTENSIONS.includes(ext);
  }

  async function toggleDocuments(workerId: string) {
    if (expandedWorkerId === workerId) {
      setExpandedWorkerId(null);
      return;
    }
    setExpandedWorkerId(workerId);
    // Always fetch fresh rather than reusing a cached result — signed URLs
    // expire after SIGNED_URL_TTL_SECONDS, so a stale cache would eventually
    // hand back dead links on re-expand.
    setLoadingDocsId(workerId);
    setDocsError(null);
    const { data, error } = await supabase
      .from("documents")
      .select("*")
      .eq("worker_id", workerId)
      .order("created_at", { ascending: false });

    if (error) {
      setDocsError(error.message);
      setLoadingDocsId(null);
      return;
    }

    // Storage URLs are private (worker-documents bucket) — a signed URL has
    // to be minted per file, per viewing session. The bucket's storage
    // policy already grants admins read access (migration 0004), so this
    // succeeds for any admin without needing a service-role Edge Function.
    const docs = (data ?? []) as DocumentRow[];
    const withUrls = await Promise.all(
      docs.map(async (doc): Promise<DocumentWithUrl> => {
        const { data: signed, error: signError } = await supabase.storage
          .from("worker-documents")
          .createSignedUrl(doc.storage_path, SIGNED_URL_TTL_SECONDS);
        return { ...doc, signedUrl: signed?.signedUrl ?? null, urlError: signError?.message ?? null };
      })
    );

    setDocsByWorker((prev) => ({ ...prev, [workerId]: withUrls }));
    setLoadingDocsId(null);
  }

  return (
    <div>
      <PageHeader title="Verifications" description="Review documents and approve or reject worker profiles." />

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
                <TableHeadCell>County</TableHeadCell>
                <TableHeadCell>Primary skill</TableHeadCell>
                <TableHeadCell>Experience</TableHeadCell>
                <TableHeadCell>Status</TableHeadCell>
                <TableHeadCell className="text-right">Actions</TableHeadCell>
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
                  <TableCell>{worker.county || "—"}</TableCell>
                  <TableCell>{worker.skills[0] ?? "—"}</TableCell>
                  <TableCell>{worker.experience_years} yrs</TableCell>
                  <TableCell>
                    <VerificationBadge status={worker.verification_status} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="!px-3"
                        onClick={() => toggleDocuments(worker.id)}
                      >
                        {expandedWorkerId === worker.id ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                        Documents
                      </Button>
                      <Button
                        size="sm"
                        variant="primary"
                        className="!px-3"
                        disabled={worker.verification_status === "verified" || updatingId === worker.id}
                        onClick={() => setStatus(worker.id, "verified")}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        className="!px-3"
                        disabled={worker.verification_status === "rejected" || updatingId === worker.id}
                        onClick={() => setStatus(worker.id, "rejected")}
                      >
                        <X className="h-3.5 w-3.5" />
                        Reject
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {workers.map((worker) =>
                expandedWorkerId === worker.id ? (
                  <TableRow key={`${worker.id}-docs`} className="hover:bg-transparent">
                    <TableCell colSpan={6} className="bg-slate-50/60">
                      {loadingDocsId === worker.id ? (
                        <div className="flex items-center gap-2 text-sm text-slate-400 py-4">
                          <div className="h-4 w-4 rounded-full border-2 border-slate-200 border-t-emerald-500 animate-spin" />
                          Loading documents...
                        </div>
                      ) : docsError ? (
                        <p className="text-sm text-red-500 py-2">{docsError}</p>
                      ) : !docsByWorker[worker.id]?.length ? (
                        <p className="text-sm text-slate-400 py-2">No documents uploaded yet.</p>
                      ) : (
                        <div className="flex flex-wrap gap-4 py-2">
                          {docsByWorker[worker.id].map((doc) => (
                            <a
                              key={doc.id}
                              href={doc.signedUrl ?? undefined}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={cn(
                                "flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 w-64 transition-colors",
                                doc.signedUrl ? "hover:border-emerald-300" : "opacity-60 pointer-events-none"
                              )}
                              title={doc.signedUrl ? "Open in a new tab" : doc.urlError ?? "Couldn't load this file"}
                            >
                              <div className="h-12 w-12 rounded-xl bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                                {doc.signedUrl && isImagePath(doc.storage_path) ? (
                                  <img src={doc.signedUrl} alt={DOC_TYPE_LABEL[doc.doc_type]} className="h-full w-full object-cover" />
                                ) : doc.signedUrl ? (
                                  <FileText className="h-5 w-5 text-slate-400" />
                                ) : (
                                  <ImageOff className="h-5 w-5 text-slate-300" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium text-slate-900">{DOC_TYPE_LABEL[doc.doc_type]}</p>
                                <p className="text-xs text-slate-400 truncate">{doc.storage_path.split("/").pop()}</p>
                                <Badge tone={DOC_STATUS_TONE[doc.status]} className="mt-1.5">
                                  {doc.status}
                                </Badge>
                              </div>
                              {doc.signedUrl && <ExternalLink className="h-3.5 w-3.5 text-slate-300 shrink-0" />}
                            </a>
                          ))}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ) : null
              )}
              {workers.length === 0 && (
                <TableRow>
                  <TableCell className="text-slate-400 text-sm py-8" colSpan={6}>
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
