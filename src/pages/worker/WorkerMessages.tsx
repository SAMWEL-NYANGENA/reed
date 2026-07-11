import { useEffect, useState } from "react";
import { MessageSquare, Send, AlertCircle, Lock } from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/layouts/DashboardLayout";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/lib/supabaseClient";
import { cn } from "@/lib/utils";
import type { HireRow, MessageRow } from "@/types";

interface ThreadRow extends HireRow {
  profiles: { full_name: string } | null; // the employer on this hire
}

const THREAD_STATUS_LABEL: Record<HireRow["status"], string> = {
  requested: "New request",
  worker_confirmed: "Waiting on employer payment",
  worker_declined: "Declined",
  active: "Chat open",
  ended: "Ended",
};

export function WorkerMessages() {
  const { profile } = useAuth();
  const [threads, setThreads] = useState<ThreadRow[]>([]);
  const [activeHireId, setActiveHireId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;

    async function load() {
      setLoading(true);
      const { data, error } = await supabase
        .from("hires")
        .select("*, profiles!hires_employer_id_fkey(full_name)")
        .eq("worker_id", profile!.id)
        .order("created_at", { ascending: false });
      if (error) setError(error.message);
      else {
        const rows = (data ?? []) as ThreadRow[];
        setThreads(rows);
        if (rows.length > 0) setActiveHireId(rows[0].id);
      }
      setLoading(false);
    }
    load();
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

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-8 w-8 rounded-full border-2 border-slate-200 border-t-emerald-500 animate-spin" />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Messages" description="Conversations with employers who've requested to hire you." />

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
          <p className="text-sm text-slate-400 mt-1">Employers will appear here once they request to hire you.</p>
        </Card>
      ) : (
        <Card className="p-0 overflow-hidden grid sm:grid-cols-[280px_1fr]">
          <div className="border-r border-slate-50 divide-y divide-slate-50 max-h-[240px] sm:max-h-[560px] overflow-y-auto">
            {threads.map((thread) => {
              const name = thread.profiles?.full_name ?? "Employer";
              return (
                <button
                  key={thread.id}
                  onClick={() => setActiveHireId(thread.id)}
                  className={cn(
                    "w-full flex items-center gap-3 px-5 py-4 text-left transition-colors",
                    activeHireId === thread.id ? "bg-emerald-50" : "hover:bg-slate-50/60"
                  )}
                >
                  <div className="h-10 w-10 rounded-xl bg-slate-100 shrink-0 flex items-center justify-center text-slate-500 text-sm font-semibold">
                    {name[0]}
                  </div>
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
              <div className="m-auto flex flex-col items-center text-center gap-2 max-w-xs">
                <div className="h-11 w-11 rounded-2xl bg-slate-100 flex items-center justify-center">
                  <Lock className="h-5 w-5 text-slate-400" />
                </div>
                <p className="text-sm font-medium text-slate-700">
                  {activeThread?.status === "requested" ? "New hire request" : "Chat is locked"}
                </p>
                <p className="text-xs text-slate-400">
                  {activeThread?.status === "requested"
                    ? "Our team will call you shortly to confirm you're available for this job."
                    : "This employer hasn't paid to unlock messaging yet. You'll be notified once they do."}
                </p>
              </div>
            ) : (
              <>
                <div className="flex-1 overflow-y-auto flex flex-col gap-3 pr-1">
                  {messages.length === 0 ? (
                    <p className="text-sm text-slate-400 m-auto">No messages yet.</p>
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
