import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, Search, Handshake, Star, MapPin, ArrowRight, CheckCircle2, ImageOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { supabase } from "@/lib/supabaseClient";
import { formatKsh } from "@/lib/utils";
import type { WorkerDirectoryEntry } from "@/types";

const STEPS = [
  {
    icon: Search,
    title: "Search & filter",
    description: "Browse verified workers by county, skill, and budget until you find the right match.",
  },
  {
    icon: ShieldCheck,
    title: "Review verification",
    description: "Every profile shows ID checks and reference status, so you know who you're inviting home.",
  },
  {
    icon: Handshake,
    title: "Connect & hire",
    description: "Message directly, agree on terms, and bring your new household helper on board.",
  },
];

export function Landing() {
  const [featured, setFeatured] = useState<WorkerDirectoryEntry[]>([]);

  useEffect(() => {
    supabase
      .from("worker_profiles")
      .select("*, profiles(full_name)")
      .eq("verification_status", "verified")
      .order("rating", { ascending: false, nullsFirst: false })
      .limit(3)
      .then(({ data }) => {
        const rows = (data ?? []).map((row) => {
          const { profiles, ...rest } = row as typeof row & { profiles: { full_name: string } | null };
          return { ...rest, full_name: profiles?.full_name ?? "Verified worker" } as WorkerDirectoryEntry;
        });
        setFeatured(rows);
      });
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Nav */}
      <header className="max-w-7xl mx-auto px-6 lg:px-8 py-6 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-9 w-9 rounded-xl bg-emerald-500 flex items-center justify-center text-white font-bold">
            R
          </div>
          <span className="font-display font-semibold text-lg text-slate-900">ReedSay</span>
        </div>
        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-600">
          <a href="#how-it-works" className="hover:text-slate-900">How it works</a>
          <a href="#verified-workers" className="hover:text-slate-900">Verified workers</a>
        </nav>
        <div className="flex items-center gap-3">
          <Link to="/login">
            <Button variant="ghost" size="sm">Log in</Button>
          </Link>
          <Link to="/register">
            <Button size="sm">Get started</Button>
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-6 lg:px-8 pt-10 pb-20 lg:pt-16 lg:pb-28">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 text-emerald-700 px-4 py-1.5 text-xs font-medium mb-6">
              <ShieldCheck className="h-3.5 w-3.5" />
              ID-verified &amp; reference-checked
            </span>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-semibold text-slate-900 leading-[1.08] tracking-tight">
              Find Trusted Domestic Workers in Kenya
            </h1>
            <p className="mt-6 text-lg text-slate-500 max-w-lg">
              Nannies, house managers, cooks, and caregivers — vetted, rated, and ready to work across Nairobi,
              Mombasa, Kisumu, and beyond.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <Link to="/register">
                <Button size="lg" className="w-full sm:w-auto">
                  Hire a domestic worker
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/register">
                <Button size="lg" variant="outline" className="w-full sm:w-auto">
                  Sign up as a worker
                </Button>
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-6 sm:gap-8">
              <div>
                <p className="text-2xl font-semibold text-slate-900">1,284+</p>
                <p className="text-sm text-slate-400">Verified workers</p>
              </div>
              <div className="h-10 w-px bg-slate-200" />
              <div>
                <p className="text-2xl font-semibold text-slate-900">47</p>
                <p className="text-sm text-slate-400">Counties covered</p>
              </div>
            </div>
          </div>

          <div className="relative">
            <div className="absolute -inset-6 rounded-[3rem] bg-emerald-100/60 pattern-dots text-emerald-500/40 -z-10" />
            <div className="rounded-[2.5rem] overflow-hidden shadow-xl shadow-slate-900/10 border border-white">
              <img
                src="https://images.unsplash.com/photo-1581578731548-c64695cc6952?q=80&w=1200&auto=format&fit=crop"
                alt="A caregiver smiling with a family in a Kenyan home"
                className="w-full h-[420px] object-cover"
              />
            </div>
            <div className="absolute -bottom-6 -left-6 bg-white rounded-[2rem] shadow-lg shadow-slate-900/10 p-5 flex items-center gap-3 border border-slate-100">
              <div className="h-11 w-11 rounded-full bg-emerald-500 flex items-center justify-center">
                <CheckCircle2 className="h-5 w-5 text-white" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900">Grace W. — Verified</p>
                <p className="text-xs text-slate-400">Nairobi · Nanny / Childcare</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="bg-white py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="max-w-xl mb-14">
            <h2 className="font-display text-3xl font-semibold text-slate-900">How it works</h2>
            <p className="mt-3 text-slate-500">Three steps between you and a household helper you can trust.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {STEPS.map((step, i) => (
              <div key={step.title} className="rounded-[2.5rem] border border-slate-100 p-8 bg-slate-50/60">
                <div className="flex items-center justify-between mb-6">
                  <div className="h-12 w-12 rounded-2xl bg-emerald-500 flex items-center justify-center">
                    <step.icon className="h-5 w-5 text-white" />
                  </div>
                  <span className="font-display text-3xl font-semibold text-slate-200">{`0${i + 1}`}</span>
                </div>
                <h3 className="text-lg font-semibold text-slate-900">{step.title}</h3>
                <p className="mt-2 text-sm text-slate-500">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Verified workers */}
      <section id="verified-workers" className="py-20 lg:py-28">
        <div className="max-w-7xl mx-auto px-6 lg:px-8">
          <div className="flex items-end justify-between mb-14 flex-wrap gap-4">
            <div>
              <h2 className="font-display text-3xl font-semibold text-slate-900">Verified workers</h2>
              <p className="mt-3 text-slate-500">A glimpse of the people ready to work with your household.</p>
            </div>
            <Link to="/register" className="text-sm font-medium text-emerald-600 hover:text-emerald-700 flex items-center gap-1">
              Browse all workers <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {featured.length === 0 && (
              <div className="md:col-span-3 rounded-[2.5rem] border border-dashed border-slate-200 py-16 text-center text-slate-400 text-sm">
                Verified worker profiles will appear here once the first workers are approved.
              </div>
            )}
            {featured.map((worker) => (
              <div key={worker.id} className="rounded-[2.5rem] bg-white border border-slate-100 shadow-sm shadow-slate-200/60 overflow-hidden">
                <div className="relative h-48 bg-slate-100">
                  {worker.photo_url ? (
                    <img src={worker.photo_url} alt={worker.full_name} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-300">
                      <ImageOff className="h-6 w-6" />
                    </div>
                  )}
                  <span className="absolute top-4 right-4 inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-xs font-medium text-emerald-700">
                    <ShieldCheck className="h-3.5 w-3.5" /> Verified
                  </span>
                </div>
                <div className="p-6">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-slate-900">{worker.full_name}</h3>
                    {worker.rating != null && (
                      <span className="flex items-center gap-1 text-sm text-amber-500 font-medium">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        {worker.rating}
                      </span>
                    )}
                  </div>
                  <p className="flex items-center gap-1 text-xs text-slate-400 mt-1">
                    <MapPin className="h-3.5 w-3.5" /> {worker.county}
                  </p>
                  <div className="flex flex-wrap gap-1.5 mt-4">
                    {worker.skills.map((skill) => (
                      <span key={skill} className="rounded-full bg-slate-100 text-slate-600 text-xs px-2.5 py-1">
                        {skill}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center justify-between mt-5 pt-5 border-t border-slate-50">
                    <span className="text-sm font-semibold text-slate-900">{formatKsh(worker.salary_ksh)}/mo</span>
                    <span className="text-xs text-slate-400">{worker.experience_years} yrs exp</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-7xl mx-auto px-6 lg:px-8 pb-20 lg:pb-28">
        <div className="rounded-[2.5rem] bg-slate-900 px-8 py-14 lg:px-16 lg:py-16 text-center relative overflow-hidden">
          <div className="absolute inset-0 pattern-dots text-emerald-500/10" />
          <h2 className="font-display text-3xl lg:text-4xl font-semibold text-white relative">
            Ready to find your household helper?
          </h2>
          <p className="mt-3 text-slate-300 relative max-w-lg mx-auto">
            Join thousands of Kenyan families and workers already using ReedSay.
          </p>
          <Link to="/register" className="inline-block mt-8 relative">
            <Button size="lg">
              Create a free account <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-100 bg-white">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 py-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <div className="h-8 w-8 rounded-lg bg-emerald-500 flex items-center justify-center text-white font-bold text-sm">
                R
              </div>
              <span className="font-display font-semibold text-slate-900">ReedSay</span>
            </div>
            <p className="text-sm text-slate-400">Connecting Kenyan homes with trusted domestic workers.</p>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900 mb-3">For employers</p>
            <ul className="space-y-2 text-sm text-slate-500">
              <li><Link to="/register" className="hover:text-slate-800">Browse workers</Link></li>
              <li><Link to="/register" className="hover:text-slate-800">How verification works</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900 mb-3">For workers</p>
            <ul className="space-y-2 text-sm text-slate-500">
              <li><Link to="/register" className="hover:text-slate-800">Create a profile</Link></li>
              <li><Link to="/register" className="hover:text-slate-800">Upload documents</Link></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900 mb-3">Company</p>
            <ul className="space-y-2 text-sm text-slate-500">
              <li>Nairobi, Kenya</li>
              <li>hello@reedsay.com</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-50 py-6 text-center text-xs text-slate-400">
          © 2026 ReedSay. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
