import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle } from "lucide-react";
import { Card, CardTitle, CardDescription } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";
import { PageHeader } from "@/layouts/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabaseClient";

export function AdminSettings() {
  const { profile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [paymentsEnabled, setPaymentsEnabled] = useState(true);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [updatingPayments, setUpdatingPayments] = useState(false);

  useEffect(() => {
    supabase
      .from("app_settings")
      .select("payments_enabled")
      .eq("id", 1)
      .single()
      .then(({ data }) => {
        if (data) setPaymentsEnabled(data.payments_enabled);
        setLoadingSettings(false);
      });
  }, []);

  async function handlePaymentsToggle(value: "on" | "off") {
    const enabled = value === "on";
    setUpdatingPayments(true);
    setError(null);
    const { error } = await supabase.from("app_settings").update({ payments_enabled: enabled }).eq("id", 1);
    if (error) {
      setUpdatingPayments(false);
      setError(error.message);
      return;
    }
    setPaymentsEnabled(enabled);

    // Turning payments off: also open the chat for hires that are already
    // sitting on "worker confirmed, awaiting payment" so nobody stays stuck
    // behind a fee we're no longer collecting.
    if (!enabled) {
      const { error: unlockError } = await supabase
        .from("hires")
        .update({ status: "active", payment_status: "paid" })
        .eq("status", "worker_confirmed");
      if (unlockError) setError(unlockError.message);
    }
    setUpdatingPayments(false);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError(null);
    const [{ error }, { error: phoneError }] = await Promise.all([
      supabase.from("profiles").update({ full_name: fullName }).eq("id", profile.id),
      supabase.from("contact_info").upsert({ id: profile.id, phone, updated_at: new Date().toISOString() }),
    ]);
    setSaving(false);
    if (error || phoneError) {
      setError((error ?? phoneError)!.message);
      return;
    }
    await refreshProfile();
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }

  return (
    <div>
      <PageHeader title="Settings" description="Manage your admin account details." />

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-2xl bg-red-50 text-red-600 px-5 py-3 text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <Card className="max-w-xl mb-6">
        <CardTitle>Payment collection</CardTitle>
        <CardDescription>
          When off, confirming a worker as available opens the chat immediately — no M-Pesa fee is charged or
          collected. Turn this back on once you're ready to collect payments again.
        </CardDescription>
        <div className="mt-6">
          {loadingSettings ? (
            <p className="text-sm text-slate-400">Loading...</p>
          ) : (
            <Toggle
              label="Require payment to unlock chat"
              options={[
                { value: "on", label: "On" },
                { value: "off", label: "Off" },
              ]}
              value={paymentsEnabled ? "on" : "off"}
              onChange={handlePaymentsToggle}
            />
          )}
          {updatingPayments && <p className="text-xs text-slate-400 mt-2">Saving...</p>}
        </div>
      </Card>

      <Card className="max-w-xl">
        <CardTitle>Account details</CardTitle>
        <CardDescription>Your email is managed through Supabase Auth and can't be changed here.</CardDescription>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-6">
          <Input label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="07xx xxx xxx" />
          <div className="flex items-center gap-3 mt-2">
            <Button type="submit" disabled={saving} className="self-start">
              {saving ? "Saving..." : "Save changes"}
            </Button>
            {saved && <span className="text-sm text-emerald-600 font-medium">Saved ✓</span>}
          </div>
        </form>
      </Card>
    </div>
  );
}
