import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { MessageSquare, Send, AlertCircle, Lock } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/layouts/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabaseClient";
import { cn, formatKsh } from "@/lib/utils";
import type { HireRow, MessageRow } from "@/types";

interface ThreadRow extends HireRow {
  worker_profiles: { photo_url: string | null; profiles: { full_name: string } | null } | null;
}

const THREAD_STATUS_LABEL: Record<HireRow["status"], string> = {
  requested: "Confirming availability",
  worker_confirmed: "Ready to pay",
  worker_declined: "Not available",
  active: "Chat open",
  ended: "Ended",
};

export function EmployerMessages() {
  const { profile } = useAuth();
  // Set when the employer arrives here straight from clicking "Hire" on Browse —
  // we open that worker's thread instead of defaulting to the most recent one.
  const location = useLocation();
  const requestedHireId = (location.state as { hireId?: string } | null)?.hireId ?? null;
  const [threads, setThreads] = useState<ThreadRow[]>([]);
  const [activeHireId, setActiveHireId] = useState<string | null>(requestedHireId);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refreshThreads() {
    if (!profile) return;
    const { data, error } = await supabase
      .from("hires")
      .select("*, worker_profiles(photo_url, profiles!id(full_name))")
      .eq("employer_id", profile.id)
      .order("created_at", { ascending: false });
    if (error) setError(error.message);
    else {
      const rows = (data ?? []) as ThreadRow[];
      setThreads(rows);
      setActiveHireId((prev) => prev ?? (rows.length > 0 ? rows[0].id : null));
    }
    setLoading(false);
  }

  useEffect(() => {
    setLoading(true);
    refreshThreads();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const activeThread = threads.find((t) => t.id === activeHireId) ?? null;

  useEffect(() => {
    if (!activeHireId || activeThread?.payment_status !== "paid") {
      setMessages([]);
      return;
    }
    supabase
      .from("messages")
      .select("*")
      .eq("hire_id", activeHireId)
      .order("created_at", { ascending: true })
      .then(({ data, error }) => {
        if (error) setError(error.message);
        else setMessages((data ?? []) as MessageRow[]);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeHireId, activeThread?.payment_status]);

  async function sendMessage() {
    if (!draft.trim() || !activeHireId || !profile) return;
    const content = draft.trim();
    setDraft("");
    const { data, error } = await supabase
      .from("messages")
      .insert({ hire_id: activeHireId, sender_id: profile.id, content })
      .select()
      .single();
    if (error) setError(error.message);
    else setMessages((prev) => [...prev, data as MessageRow]);
  }

  async function handleUnlock() {
    if (!activeThread) return;
    setUnlocking(true);
    setError(null);
    // Calls the mpesa-stk-push Edge Function, which prompts an M-Pesa
    // payment on the employer's phone; mpesa-callback marks the hire paid
    // once Safaricom confirms. See supabase/functions/README.md.
    const { error } = await supabase.functions.invoke("mpesa-stk-push", {
      body: { hire_id: activeThread.id },
    });
    setUnlocking(false);
    if (error) {
      setError(error.message ?? "Couldn't start the payment. Please try again.");
      return;
    }
    await refreshThreads();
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
      <PageHeader title="Messages" description="Conversations tied to your hire requests." />

      {error && (
        <div className="mb-6 flex items-center gap-2 rounded-2xl bg-red-50 text-red-600 px-5 py-3 text-sm">
          <AlertCircle className="h-4 w-4" />
          {error}
        </div>
      )}

      {threads.length === 0 ? (
        <Card className="flex flex-col items-center justify-center text-center py-24">
          <MessageSquare className="h-6 w-6 text-slate-400 mb-4" />
          <p className="font-medium text-slate-700">No conversations yet</p>
          <p className="text-sm text-slate-400 mt-1">Send a hire request from Browse to start one.</p>
        </Card>
      ) : (
        <Card className="p-0 overflow-hidden grid sm:grid-cols-[280px_1fr]">
          <div className="border-r border-slate-50 divide-y divide-slate-50 max-h-[240px] sm:max-h-[560px] overflow-y-auto">
            {threads.map((thread) => {
              const name = thread.worker_profiles?.profiles?.full_name ?? "Worker";
              return (
                <button
                  key={thread.id}
                  onClick={() => setActiveHireId(thread.id)}
                  className={cn(
                    "w-full flex items-center gap-3 px-5 py-4 text-left transition-colors",
                    activeHireId === thread.id ? "bg-emerald-50" : "hover:bg-slate-50/60"
                  )}
                >
                  {thread.worker_profiles?.photo_url ? (
                    <img src={thread.worker_profiles.photo_url} alt={name} className="h-10 w-10 rounded-xl object-cover shrink-0" />
                  ) : (
                    <div className="h-10 w-10 rounded-xl bg-slate-100 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{name}</p>
                    <p className="text-xs text-slate-400 capitalize">
                      {THREAD_STATUS_LABEL[thread.status] ?? thread.status}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col p-5 h-[70vh] max-h-[420px] sm:h-[560px] sm:max-h-none">
            {activeThread?.payment_status !== "paid" ? (
              <div className="m-auto flex flex-col items-center text-center gap-3 max-w-xs">
                <div className="h-11 w-11 rounded-2xl bg-slate-100 flex items-center justify-center">
                  <Lock className="h-5 w-5 text-slate-400" />
                </div>
                {activeThread?.status === "requested" && (
                  <>
                    <p className="text-sm font-medium text-slate-700">Confirming availability</p>
                    <p className="text-xs text-slate-400">
                      Our team is calling this worker to confirm they're genuinely available. We'll be in touch
                      once they've responded — usually within a few hours.
                    </p>
                  </>
                )}
                {activeThread?.status === "worker_declined" && (
                  <>
                    <p className="text-sm font-medium text-slate-700">Not available right now</p>
                    <p className="text-xs text-slate-400">
                      This worker isn't available at the moment. Head back to Browse to find someone else.
                    </p>
                  </>
                )}
                {activeThread?.status === "worker_confirmed" && (
                  <>
                    <p className="text-sm font-medium text-slate-700">Worker confirmed — unlock the chat</p>
                    <p className="text-xs text-slate-400">
                      Pay a one-time fee of {formatKsh(activeThread?.unlock_fee_ksh ?? 300)} to start messaging
                      directly.
                    </p>
                    <Button type="button" size="sm" disabled={unlocking} onClick={handleUnlock}>
                      {unlocking ? "Starting payment..." : `Pay ${formatKsh(activeThread?.unlock_fee_ksh ?? 300)} via M-Pesa`}
                    </Button>
                  </>
                )}
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto flex flex-col gap-3 pr-1">
                  {messages.length === 0 ? (
                    <p className="text-sm text-slate-400 m-auto">No messages yet — say hello.</p>
                  ) : (
                    messages.map((m) => (
                      <div
                        key={m.id}
                        className={cn(
                          "max-w-[75%] rounded-2xl px-4 py-2.5 text-sm",
                          m.sender_id === profile?.id
                            ? "bg-emerald-500 text-white self-end"
                            : "bg-slate-100 text-slate-700 self-start"
                        )}
                      >
                        {m.content}
                      </div>
                    ))
                  )}
                </div>
                <div className="flex items-center gap-2 mt-4 pt-4 border-t border-slate-50">
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && sendMessage()}
                    placeholder="Write a message..."
                    className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
                  />
                  <Button type="button" onClick={sendMessage}>
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
