import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Camera, Plus, X, Save, AlertCircle } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";
import { PageHeader } from "@/layouts/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabaseClient";
import { KENYAN_COUNTIES, COMMON_SKILLS, COMMON_LANGUAGES, type LiveArrangement, type WorkerProfileRow } from "@/types";

const EMPTY: Omit<WorkerProfileRow, "id" | "updated_at"> = {
  photo_url: null,
  bio: "",
  skills: [],
  experience_years: 0,
  salary_ksh: 0,
  county: KENYAN_COUNTIES[0],
  sub_county: "",
  languages: [],
  live_arrangement: "live-out",
  verification_status: "pending",
  is_available: true,
  rating: null,
  reviews_count: 0,
  impressions_count: 0,
  clicks_count: 0,
};

export function WorkerProfile() {
  const { profile, refreshProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [phone, setPhone] = useState(profile?.phone ?? "");

  const [skills, setSkills] = useState<string[]>(EMPTY.skills);
  const [languages, setLanguages] = useState<string[]>(EMPTY.languages);
  const [experienceYears, setExperienceYears] = useState(EMPTY.experience_years);
  const [salaryKsh, setSalaryKsh] = useState(EMPTY.salary_ksh);
  const [county, setCounty] = useState(EMPTY.county);
  const [subCounty, setSubCounty] = useState(EMPTY.sub_county);
  const [liveArrangement, setLiveArrangement] = useState<LiveArrangement>("live-out");
  const [bio, setBio] = useState(EMPTY.bio ?? "");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    if (profile?.phone) setPhone(profile.phone);
  }, [profile]);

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
      if (error) {
        setError(error.message);
      } else if (data) {
        const w = data as WorkerProfileRow;
        setSkills(w.skills);
        setLanguages(w.languages);
        setExperienceYears(w.experience_years);
        setSalaryKsh(w.salary_ksh);
        setCounty(w.county || KENYAN_COUNTIES[0]);
        setSubCounty(w.sub_county);
        setLiveArrangement(w.live_arrangement ?? "live-out");
        setBio(w.bio ?? "");
        setPhotoUrl(w.photo_url);
      }
      setLoading(false);
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [profile]);

  function toggleFromList(list: string[], setList: (v: string[]) => void, value: string) {
    setList(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError(null);
    const [{ error }, { error: phoneError }] = await Promise.all([
      supabase
        .from("worker_profiles")
        .update({
          skills,
          languages,
          experience_years: experienceYears,
          salary_ksh: salaryKsh,
          county,
          sub_county: subCounty,
          live_arrangement: liveArrangement,
          bio,
          updated_at: new Date().toISOString(),
        })
        .eq("id", profile.id),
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

  async function handlePhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    const path = `${profile.id}/photo-${Date.now()}-${file.name}`;
    const { error: uploadError } = await supabase.storage.from("worker-photos").upload(path, file, { upsert: true });
    if (uploadError) {
      setError(uploadError.message);
      return;
    }
    const { data } = supabase.storage.from("worker-photos").getPublicUrl(path);
    await supabase.from("worker_profiles").update({ photo_url: data.publicUrl }).eq("id", profile.id);
    setPhotoUrl(data.publicUrl);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-8 w-8 rounded-full border-2 border-slate-200 border-t-emerald-500 animate-spin" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="My Profile" description="Keep this up to date — it's what employers see first." />

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-2xl bg-red-50 text-red-600 px-5 py-3 text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Photo & bio</CardTitle>
            <CardDescription>A clear, friendly photo builds trust with employers.</CardDescription>
          </CardHeader>
          <div className="flex items-center gap-5">
            <div className="relative">
              <div className="h-20 w-20 rounded-3xl object-cover bg-slate-100 overflow-hidden flex items-center justify-center text-slate-400 text-xs">
                {photoUrl ? <img src={photoUrl} alt="Profile" className="h-full w-full object-cover" /> : "No photo"}
              </div>
              <label className="absolute -bottom-1.5 -right-1.5 h-7 w-7 rounded-full bg-emerald-500 flex items-center justify-center text-white shadow-sm cursor-pointer">
                <Camera className="h-3.5 w-3.5" />
                <input type="file" accept="image/*" className="hidden" onChange={handlePhotoUpload} />
              </label>
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Short bio</label>
              <textarea
                value={bio ?? ""}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                placeholder="Tell employers a bit about your experience..."
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
              />
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Skills</CardTitle>
            <CardDescription>Select everything you're experienced in.</CardDescription>
          </CardHeader>
          <div className="flex flex-wrap gap-2">
            {COMMON_SKILLS.map((skill) => {
              const active = skills.includes(skill);
              return (
                <button
                  type="button"
                  key={skill}
                  onClick={() => toggleFromList(skills, setSkills, skill)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium border transition-colors ${
                    active
                      ? "bg-emerald-500 text-white border-emerald-500"
                      : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                  }`}
                >
                  {active ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  {skill}
                </button>
              );
            })}
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Experience & rate</CardTitle>
          </CardHeader>
          <div className="grid sm:grid-cols-2 gap-5">
            <Input
              label="Years of experience"
              type="number"
              min={0}
              value={experienceYears}
              onChange={(e) => setExperienceYears(Number(e.target.value))}
            />
            <Input
              label="Expected salary (Ksh / month)"
              type="number"
              min={0}
              step={500}
              value={salaryKsh}
              onChange={(e) => setSalaryKsh(Number(e.target.value))}
            />
          </div>
          <div className="mt-5">
            <Toggle
              label="Work arrangement"
              value={liveArrangement}
              onChange={setLiveArrangement}
              options={[
                { value: "live-in", label: "Live-in" },
                { value: "live-out", label: "Live-out" },
              ]}
            />
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Contact</CardTitle>
            <CardDescription>Used for verification and account recovery — not shown publicly.</CardDescription>
          </CardHeader>
          <Input
            label="Phone number"
            type="tel"
            placeholder="07xx xxx xxx"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Location</CardTitle>
          </CardHeader>
          <div className="grid sm:grid-cols-2 gap-5">
            <Select label="County" value={county} onChange={(e) => setCounty(e.target.value)}>
              {KENYAN_COUNTIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
            <Input label="Sub-county" value={subCounty} onChange={(e) => setSubCounty(e.target.value)} />
          </div>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Languages</CardTitle>
            <CardDescription>Languages you can comfortably communicate in.</CardDescription>
          </CardHeader>
          <div className="flex flex-wrap gap-2">
            {COMMON_LANGUAGES.map((lang) => {
              const active = languages.includes(lang);
              return (
                <button
                  type="button"
                  key={lang}
                  onClick={() => toggleFromList(languages, setLanguages, lang)}
                  className={`rounded-full px-4 py-2 text-sm font-medium border transition-colors ${
                    active
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
                  }`}
                >
                  {lang}
                </button>
              );
            })}
          </div>
        </Card>

        <div className="flex items-center gap-3 sticky bottom-6">
          <Button type="submit" size="lg" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save changes"}
          </Button>
          {saved && <span className="text-sm text-emerald-600 font-medium">Profile saved ✓</span>}
        </div>
      </form>
    </div>
  );
}
