import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShieldCheck, Star, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useAuth } from "@/hooks/useAuth";

export function Login() {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const { error } = await signIn(email, password);
    setSubmitting(false);
    if (error) {
      setError(error);
      return;
    }
    // AuthContext loads the profile async; land on a neutral route that
    // redirects once the role is known. DashboardLayout guards handle the rest.
    navigate("/redirecting");
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      {/* Left: form */}
      <div className="flex flex-col justify-center px-6 sm:px-12 lg:px-20 py-16">
        <Link to="/" className="flex items-center gap-2 mb-12">
          <div className="h-9 w-9 rounded-xl bg-emerald-500 flex items-center justify-center text-white font-bold">
            R
          </div>
          <span className="font-display font-semibold text-lg text-slate-900">ReedSay</span>
        </Link>

        <div className="max-w-sm w-full mx-auto lg:mx-0">
          <h1 className="font-display text-3xl font-semibold text-slate-900">Welcome back</h1>
          <p className="mt-2 text-slate-500 text-sm">Log in to continue to your dashboard.</p>

          {error && (
            <div className="mt-6 flex items-start gap-2 rounded-2xl bg-red-50 text-red-600 px-4 py-3 text-sm">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
            <Input
              label="Email address"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                  Password
                </label>
                <Link to="/forgot-password" className="text-xs font-medium text-emerald-600 hover:text-emerald-700">
                  Forgot password?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" size="lg" className="mt-2" disabled={submitting}>
              {submitting ? "Logging in..." : "Log in"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-500">
            Don't have an account?{" "}
            <Link to="/register" className="text-emerald-600 font-medium hover:text-emerald-700">
              Sign up
            </Link>
          </p>
        </div>
      </div>

      {/* Right: visual */}
      <div className="hidden lg:block relative overflow-hidden bg-slate-900">
        <img
          src="https://images.unsplash.com/photo-1594751543129-6701ad444259?q=80&w=1200&auto=format&fit=crop"
          alt="A domestic worker organizing a bright Kenyan kitchen"
          className="absolute inset-0 h-full w-full object-cover opacity-70"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent" />
        <div className="relative h-full flex flex-col justify-end p-14">
          <div className="rounded-[2rem] bg-white/95 backdrop-blur p-6 max-w-sm">
            <div className="flex items-center gap-1 text-amber-500 mb-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />
              ))}
            </div>
            <p className="text-sm text-slate-700">
              "We found a nanny within a week, fully verified. ReedSay made the whole process feel safe."
            </p>
            <div className="flex items-center gap-2 mt-4">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <p className="text-xs font-medium text-slate-500">Wambui K. — Employer in Karen, Nairobi</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
