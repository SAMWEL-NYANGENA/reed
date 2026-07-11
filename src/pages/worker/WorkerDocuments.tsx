import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { UploadCloud, FileCheck2, Clock, AlertCircle } from "lucide-react";
import { Card, CardTitle, CardDescription } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/layouts/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabaseClient";
import type { DocumentRow } from "@/types";

const DOC_TYPES: { type: DocumentRow["doc_type"]; label: string; description: string }[] = [
  { type: "national_id", label: "National ID", description: "Front and back of your Kenyan national ID card." },
  {
    type: "reference_letter",
    label: "Reference Letters",
    description: "A recent letter from a past employer or community leader.",
  },
];

const STATUS_CONFIG: Record<
  DocumentRow["status"],
  { label: string; tone: "emerald" | "amber" | "red" | "slate"; icon: typeof FileCheck2 }
> = {
  uploaded: { label: "Awaiting review", tone: "amber", icon: Clock },
  verified: { label: "Verified", tone: "emerald", icon: FileCheck2 },
  rejected: { label: "Rejected — reupload", tone: "red", icon: AlertCircle },
};

export function WorkerDocuments() {
  const { profile } = useAuth();
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingType, setUploadingType] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  async function refresh() {
    if (!profile) return;
    const { data, error } = await supabase
      .from("documents")
      .select("*")
      .eq("worker_id", profile.id)
      .order("created_at", { ascending: false });
    if (error) setError(error.message);
    else setDocuments(data as DocumentRow[]);
    setLoading(false);
  }

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  async function handleUpload(e: ChangeEvent<HTMLInputElement>, docType: DocumentRow["doc_type"]) {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    setUploadingType(docType);
    setError(null);

    const storagePath = `${profile.id}/${docType}-${Date.now()}-${file.name}`;
    const { error: uploadError } = await supabase.storage.from("worker-documents").upload(storagePath, file);
    if (uploadError) {
      setError(uploadError.message);
      setUploadingType(null);
      return;
    }

    const { error: insertError } = await supabase.from("documents").insert({
      worker_id: profile.id,
      doc_type: docType,
      storage_path: storagePath,
      status: "uploaded",
    });
    if (insertError) setError(insertError.message);

    setUploadingType(null);
    refresh();
  }

  return (
    <div>
      <PageHeader title="Documents" description="Upload your National ID and reference letters to get verified." />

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
        <div className="grid sm:grid-cols-2 gap-6">
          {DOC_TYPES.map(({ type, label, description }) => {
            // Most recent upload of this type wins for display purposes.
            const latest = documents.find((d) => d.doc_type === type);
            const config = latest ? STATUS_CONFIG[latest.status] : null;

            return (
              <Card key={type}>
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <CardTitle>{label}</CardTitle>
                    <CardDescription>{description}</CardDescription>
                  </div>
                  {config && (
                    <Badge tone={config.tone}>
                      <config.icon className="h-3.5 w-3.5" />
                      {config.label}
                    </Badge>
                  )}
                </div>

                <div className="rounded-3xl border-2 border-dashed border-slate-200 p-8 flex flex-col items-center text-center gap-3 bg-slate-50/60">
                  <div className="h-12 w-12 rounded-2xl bg-white border border-slate-100 flex items-center justify-center">
                    <UploadCloud className="h-5 w-5 text-slate-400" />
                  </div>
                  {!latest ? (
                    <>
                      <p className="text-sm text-slate-500">Click to choose a file to upload</p>
                      <p className="text-xs text-slate-400">PNG, JPG or PDF, up to 10MB</p>
                    </>
                  ) : (
                    <p className="text-sm font-medium text-slate-700 break-all">
                      {latest.storage_path.split("/").pop()}
                    </p>
                  )}
                  <input
                    ref={(el) => {
                      fileInputRefs.current[type] = el;
                    }}
                    type="file"
                    accept="image/*,application/pdf"
                    className="hidden"
                    onChange={(e) => handleUpload(e, type)}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant={latest ? "ghost" : "outline"}
                    className="mt-1"
                    disabled={uploadingType === type}
                    onClick={() => fileInputRefs.current[type]?.click()}
                  >
                    {uploadingType === type ? "Uploading..." : latest ? "Replace file" : "Choose file"}
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
