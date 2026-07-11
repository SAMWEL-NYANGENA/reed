import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { UserRound, Briefcase, Check, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";

type RegisterRole = "worker" | "employer";

const ROLE_CARDS: { role: RegisterRole; title: string; description: string; icon: typeof UserRound }[] = [
  {
    role: "worker",
    title: "I'm a worker",
    description: "Create a profile, get verified, and find households to work with.",
    icon: UserRound,
  },
  {
    role: "employer",
    title: "I'm an employer",
    description: "Browse verified workers and hire the right fit for your home.",
    icon: Briefcase,
  },
];

export function Register() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [role, setRole] = useState<RegisterRole>("employer");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!agreedToTerms) {
      setError("Please accept the Terms of Service to continue.");
      return;
    }
    setError(null);
    setSubmitting(true);
    const { error } = await signUp({ email, password, fullName: name, role, phone });
    setSubmitting(false);
    if (error) {
      setError(error);
      return;
    }
    // If email confirmation is on in your Supabase project, there's no
    // session yet — ask the user to confirm before we can route them in.
    setCheckEmail(true);
    setTimeout(() => navigate("/redirecting"), 800);
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      {/* Left: visual */}
      <div className="hidden lg:block relative overflow-hidden bg-emerald-500 order-2 lg:order-1">
        <img
          src="https://images.unsplash.com/photo-1516534775068-ba3e7458af70?q=80&w=1200&auto=format&fit=crop"
          alt="A Kenyan family at home"
          className="absolute inset-0 h-full w-full object-cover mix-blend-multiply opacity-80"
        />
        <div className="absolute inset-0 pattern-dots text-white/10" />
        <div className="relative h-full flex flex-col justify-end p-14">
          <h2 className="font-display text-3xl font-semibold text-white leading-tight">
            Join a growing community of verified households and workers.
          </h2>
          <div className="flex items-center gap-6 mt-8">
            <div>
              <p className="text-2xl font-semibold text-white">1,284+</p>
              <p className="text-sm text-emerald-50">Workers</p>
            </div>
            <div>
              <p className="text-2xl font-semibold text-white">900+</p>
              <p className="text-sm text-emerald-50">Employers</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right: form */}
      <div className="flex flex-col justify-center px-6 sm:px-12 lg:px-20 py-16 order-1 lg:order-2">
        <Link to="/" className="flex items-center gap-2 mb-10">
          <div className="h-9 w-9 rounded-xl bg-emerald-500 flex items-center justify-center text-white font-bold">
            R
          </div>
          <span className="font-display font-semibold text-lg text-slate-900">ReedSay</span>
        </Link>

        <div className="max-w-sm w-full mx-auto lg:mx-0">
          <h1 className="font-display text-3xl font-semibold text-slate-900">Create your account</h1>
          <p className="mt-2 text-slate-500 text-sm">Tell us who you are to get started.</p>

          {checkEmail ? (
            <div className="mt-6 flex items-start gap-2 rounded-2xl bg-emerald-50 text-emerald-700 px-4 py-3 text-sm">
              <Check className="h-4 w-4 mt-0.5 shrink-0" />
              Account created. If email confirmation is required, check your inbox — otherwise we're taking you
              to your dashboard now.
            </div>
          ) : (
            <>
              <div className="mt-6 grid grid-cols-2 gap-3">
                {ROLE_CARDS.map(({ role: r, title, description, icon: Icon }) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRole(r)}
                    className={cn(
                      "relative text-left rounded-3xl border p-4 transition-colors",
                      role === r ? "border-emerald-500 bg-emerald-50/60" : "border-slate-200 hover:border-slate-300"
                    )}
                  >
                    {role === r && (
                      <div className="absolute top-3 right-3 h-5 w-5 rounded-full bg-emerald-500 flex items-center justify-center">
                        <Check className="h-3 w-3 text-white" />
                      </div>
                    )}
                    <Icon className={cn("h-5 w-5 mb-3", role === r ? "text-emerald-600" : "text-slate-400")} />
                    <p className="text-sm font-semibold text-slate-900">{title}</p>
                    <p className="text-xs text-slate-500 mt-1">{description}</p>
                  </button>
                ))}
              </div>

              {error && (
                <div className="mt-6 flex items-start gap-2 rounded-2xl bg-red-50 text-red-600 px-4 py-3 text-sm">
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
                <Input
                  label="Full name"
                  placeholder="e.g. Wanjiru Kamau"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
                <Input
                  label="Phone number"
                  type="tel"
                  placeholder="07xx xxx xxx"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  hint="Used for verification and account recovery — not shown publicly."
                  required
                />
                <Input
                  label="Email address"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <Input
                  label="Password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="••••••••"
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <label className="flex items-start gap-2.5 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={agreedToTerms}
                    onChange={(e) => setAgreedToTerms(e.target.checked)}
                    required
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500/40"
                  />
                  <span>
                    I agree to the{" "}
                    <Link to="/terms" target="_blank" className="text-emerald-600 font-medium hover:text-emerald-700">
                      Terms of Service
                    </Link>
                  </span>
                </label>
                <Button type="submit" size="lg" className="mt-2" disabled={submitting || !agreedToTerms}>
                  {submitting ? "Creating account..." : `Create ${role} account`}
                </Button>
              </form>
            </>
          )}

          <p className="mt-6 text-center text-sm text-slate-500">
            Already have an account?{" "}
            <Link to="/login" className="text-emerald-600 font-medium hover:text-emerald-700">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
