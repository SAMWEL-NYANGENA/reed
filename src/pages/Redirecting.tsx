import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";

/**
 * Landed on right after sign-in/sign-up. AuthContext resolves the session
 * and profile asynchronously, so we wait here briefly rather than guessing
 * the role before it's known.
 */
export function Redirecting() {
  const { session, userRole, isLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (isLoading) return;
    if (!session) {
      navigate("/login", { replace: true });
      return;
    }
    if (userRole) {
      navigate(`/${userRole}`, { replace: true });
    }
  }, [isLoading, session, userRole, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="h-8 w-8 rounded-full border-2 border-slate-200 border-t-emerald-500 animate-spin" />
    </div>
  );
}
