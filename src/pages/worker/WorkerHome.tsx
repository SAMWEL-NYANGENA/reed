import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { UserCircle, FileText, ArrowRight, AlertCircle } from "lucide-react";
import { Card, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";
import { VerificationBadge } from "@/components/ui/VerificationBadge";
import { PageHeader } from "@/layouts/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabaseClient";
import type { WorkerProfileRow } from "@/types";

export function WorkerHome() {
  const { profile } = useAuth();
  const [worker, setWorker] = useState<WorkerProfileRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      const { data, error } = await supabase
        .from("worker_profiles")
        .select("*")
        .eq("id", profile!.id)
        .single();
      if (cancelled) return;
      if (error) setError(error.message);
      else setWorker(data as WorkerProfileRow);
      setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [profile]);

  async function handleAvailabilityChange(value: "available" | "unavailable") {
    if (!worker || !profile) return;
    const is_available = value === "available";
    setWorker({ ...worker, is_available });
    const { error } = await supabase.from("worker_profiles").update({ is_available }).eq("id", profile.id);
    if (error) setError(error.message);
  }

  return (
    <div>
      <PageHeader
        title={`Karibu, ${profile?.full_name.split(" ")[0] ?? "there"}`}
        description="Here's how your profile is doing today."
      />

      {loading && (
        <Card className="mb-6 flex items-center justify-center py-12">
          <div className="h-6 w-6 rounded-full border-2 border-slate-200 border-t-emerald-500 animate-spin" />
        </Card>
      )}

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-2xl bg-red-50 text-red-600 px-5 py-3 text-sm">
          <AlertCircle className="h-4 w-4" />
          Couldn't load your profile: {error}
        </div>
      )}

      {worker && (
        <Card className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Verification status</p>
            <VerificationBadge status={worker.verification_status} />
            <p className="text-sm text-slate-500 mt-3 max-w-md">
              {worker.verification_status === "pending"
                ? "We're reviewing your National ID and reference letters. This usually takes 1–2 business days."
                : worker.verification_status === "verified"
                  ? "Your profile is verified and visible to employers."
                  : "Your last submission was rejected. Please re-upload your documents."}
            </p>
          </div>
          <Link to="/worker/documents">
            <Button variant="outline">
              View documents <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </Card>
      )}

      {worker && (
        <Card className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Availability</p>
            <p className="text-sm text-slate-500 max-w-md">
              {worker.is_available
                ? "You're visible to employers in Browse."
                : "You're hidden from employers until you turn this back on."}
            </p>
          </div>
          <Toggle
            value={worker.is_available ? "available" : "unavailable"}
            onChange={handleAvailabilityChange}
            options={[
              { value: "available", label: "Available" },
              { value: "unavailable", label: "Unavailable" },
            ]}
          />
        </Card>
      )}

      <div className="grid sm:grid-cols-2 gap-6">
        <Card>
          <div className="flex items-center gap-3 mb-3">
            <div className="h-11 w-11 rounded-2xl bg-slate-100 flex items-center justify-center">
              <UserCircle className="h-5 w-5 text-slate-600" />
            </div>
            <CardTitle>Complete your profile</CardTitle>
          </div>
          <p className="text-sm text-slate-500 mb-5">
            A complete profile with your skills, experience, and rates gets 3x more views from employers.
          </p>
          <Link to="/worker/profile">
            <Button variant="secondary" size="sm">
              Edit profile
            </Button>
          </Link>
        </Card>
        <Card>
          <div className="flex items-center gap-3 mb-3">
            <div className="h-11 w-11 rounded-2xl bg-slate-100 flex items-center justify-center">
              <FileText className="h-5 w-5 text-slate-600" />
            </div>
            <CardTitle>Upload documents</CardTitle>
          </div>
          <p className="text-sm text-slate-500 mb-5">
            Add your National ID and reference letters to speed up verification.
          </p>
          <Link to="/worker/documents">
            <Button variant="outline" size="sm">
              Go to documents
            </Button>
          </Link>
        </Card>
      </div>
    </div>
  );
}
