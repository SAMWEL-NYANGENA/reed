import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { useAuth } from "@/hooks/useAuth";

export function ForgotPassword() {
  const { requestPasswordReset } = useAuth();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const { error } = await requestPasswordReset(email);
    setSubmitting(false);
    if (error) {
      setError(error);
      return;
    }
    setSent(true);
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-6">
      <div className="w-full max-w-sm">
        <Link to="/" className="flex items-center gap-2 mb-10 justify-center">
          <div className="h-9 w-9 rounded-xl bg-emerald-500 flex items-center justify-center text-white font-bold">
            R
          </div>
          <span className="font-display font-semibold text-lg text-slate-900">ReedSay</span>
        </Link>

        <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm shadow-slate-200/60 p-8">
          <h1 className="font-display text-2xl font-semibold text-slate-900">Reset your password</h1>
          <p className="mt-2 text-slate-500 text-sm">
            Enter your account email and we'll send you a link to set a new password.
          </p>

          {sent ? (
            <div className="mt-6 flex items-start gap-2 rounded-2xl bg-emerald-50 text-emerald-700 px-4 py-3 text-sm">
              <Check className="h-4 w-4 mt-0.5 shrink-0" />
              If an account exists for {email}, a reset link is on its way. Check your inbox.
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
              {error && (
                <div className="flex items-start gap-2 rounded-2xl bg-red-50 text-red-600 px-4 py-3 text-sm">
                  <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                  {error}
                </div>
              )}
              <Input
                label="Email address"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
              <Button type="submit" size="lg" disabled={submitting}>
                {submitting ? "Sending..." : "Send reset link"}
              </Button>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-slate-500">
            <Link to="/login" className="text-emerald-600 font-medium hover:text-emerald-700">
              Back to log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
