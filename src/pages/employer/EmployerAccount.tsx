import { useEffect, useRef, useState, type FormEvent } from "react";
import { UploadCloud, FileCheck2, Clock, AlertCircle, ShieldCheck } from "lucide-react";
import { Card, CardTitle, CardDescription, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { PageHeader } from "@/layouts/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabaseClient";
import type { EmployerDocumentRow } from "@/types";

const STATUS_CONFIG: Record<
  EmployerDocumentRow["status"],
  { label: string; tone: "emerald" | "amber" | "red"; icon: typeof FileCheck2 }
> = {
  uploaded: { label: "Awaiting review", tone: "amber", icon: Clock },
  verified: { label: "Verified", tone: "emerald", icon: FileCheck2 },
  rejected: { label: "Rejected — reupload", tone: "red", icon: AlertCircle },
};

export function EmployerAccount() {
  const { profile, refreshProfile } = useAuth();
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [document, setDocument] = useState<EmployerDocumentRow | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (profile?.phone) setPhone(profile.phone);
  }, [profile]);

  useEffect(() => {
    if (!profile) return;
    supabase
      .from("employer_documents")
      .select("*")
      .eq("employer_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setDocument(data as EmployerDocumentRow | null);
      });
  }, [profile]);

  async function handleSaveDetails(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError(null);
    const { error } = await supabase
      .from("contact_info")
      .upsert({ id: profile.id, phone, updated_at: new Date().toISOString() });
    setSaving(false);
    if (error) {
      setError(error.message);
      return;
    }
    await refreshProfile();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  async function handleUpload() {
    const file = fileInputRef.current?.files?.[0];
    if (!file || !profile) return;
    setUploading(true);
    setError(null);

    const storagePath = `${profile.id}/national-id-${Date.now()}-${file.name}`;
    const { error: uploadError } = await supabase.storage.from("employer-documents").upload(storagePath, file);
    if (uploadError) {
      setError(uploadError.message);
      setUploading(false);
      return;
    }

    const { data, error: insertError } = await supabase
      .from("employer_documents")
      .insert({ employer_id: profile.id, storage_path: storagePath, status: "uploaded" })
      .select()
      .single();

    setUploading(false);
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setDocument(data as EmployerDocumentRow);
  }

  const config = document ? STATUS_CONFIG[document.status] : null;

  return (
    <div>
      <PageHeader title="Account & Verification" description="Verified employers get priority responses from workers." />

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-2xl bg-red-50 text-red-600 px-5 py-3 text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <div className="flex flex-col gap-6">
        <Card className="max-w-xl">
          <CardTitle>Contact details</CardTitle>
          <CardDescription>Your email is managed through Supabase Auth and can't be changed here.</CardDescription>
          <form onSubmit={handleSaveDetails} className="flex flex-col gap-4 mt-6">
            <Input
              label="Phone number"
              type="tel"
              placeholder="07xx xxx xxx"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              hint="Required — this is how we reach you to confirm a hire and arrange payment. It's never shown to workers directly."
            />
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={saving} className="self-start">
                {saving ? "Saving..." : "Save changes"}
              </Button>
              {saved && <span className="text-sm text-emerald-600 font-medium">Saved ✓</span>}
            </div>
          </form>
        </Card>

        <Card className="max-w-xl">
          <div className="flex items-start justify-between mb-4">
            <div>
              <CardHeader className="mb-0">
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Identity verification
                </CardTitle>
              </CardHeader>
              <CardDescription>Upload your National ID so workers know you're a genuine employer.</CardDescription>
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
            {!document ? (
              <>
                <p className="text-sm text-slate-500">Click to choose a file to upload</p>
                <p className="text-xs text-slate-400">PNG, JPG or PDF, up to 10MB</p>
              </>
            ) : (
              <p className="text-sm font-medium text-slate-700 break-all">{document.storage_path.split("/").pop()}</p>
            )}
            <input ref={fileInputRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={handleUpload} />
            <Button type="button" size="sm" variant={document ? "ghost" : "outline"} className="mt-1" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
              {uploading ? "Uploading..." : document ? "Replace file" : "Choose file"}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
