import { useEffect, useState } from "react";
import { MapPin, Star, ShieldCheck, ImageOff, Heart, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { formatKsh } from "@/lib/utils";
import type { WorkerDirectoryEntry } from "@/types";

export function WorkerCard({
  worker,
  onHire,
  hiring = false,
  isSaved,
  onToggleSave,
  isSelf = false,
}: {
  worker: WorkerDirectoryEntry;
  onHire?: (worker: WorkerDirectoryEntry) => void;
  hiring?: boolean;
  isSaved?: boolean;
  onToggleSave?: (worker: WorkerDirectoryEntry) => void;
  /** This card is the signed-in worker's own listing — shows a "You" badge and hides the Hire button. */
  isSelf?: boolean;
}) {
  const [showFullPhoto, setShowFullPhoto] = useState(false);

  useEffect(() => {
    if (!showFullPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => e.key === "Escape" && setShowFullPhoto(false);
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showFullPhoto]);

  return (
    <>
    <div className="rounded-[2.5rem] bg-white border border-slate-100 shadow-sm shadow-slate-200/60 overflow-hidden flex flex-col">
      <div className="relative h-44 bg-slate-100">
        {worker.photo_url ? (
          <button
            type="button"
            onClick={() => setShowFullPhoto(true)}
            className="block w-full h-full cursor-zoom-in"
            title="View full photo"
          >
            <img src={worker.photo_url} alt={worker.full_name} className="w-full h-full object-cover" />
          </button>
        ) : (
          <div className="w-full h-full flex items-center justify-center text-slate-300">
            <ImageOff className="h-6 w-6" />
          </div>
        )}
        {worker.verification_status === "verified" && (
          <span className="absolute top-4 right-4 inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-xs font-medium text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5" /> Verified
          </span>
        )}
        {isSelf && (
          <span className="absolute top-4 left-4 inline-flex items-center gap-1 rounded-full bg-slate-900/90 px-3 py-1 text-xs font-medium text-white">
            You
          </span>
        )}
        {onToggleSave && (
          <button
            type="button"
            onClick={() => onToggleSave(worker)}
            className="absolute top-4 left-4 h-8 w-8 rounded-full bg-white/95 flex items-center justify-center hover:bg-white transition-colors"
            title={isSaved ? "Remove from saved" : "Save for later"}
          >
            <Heart className={cn("h-4 w-4", isSaved ? "fill-red-500 text-red-500" : "text-slate-400")} />
          </button>
        )}
      </div>
      <div className="p-6 flex flex-col flex-1">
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
          <MapPin className="h-3.5 w-3.5" /> {worker.county} · {worker.sub_county}
        </p>

        <div className="flex flex-wrap gap-1.5 mt-4">
          {worker.skills.map((skill) => (
            <span key={skill} className="rounded-full bg-slate-100 text-slate-600 text-xs px-2.5 py-1">
              {skill}
            </span>
          ))}
        </div>

        <div className="flex items-center justify-between mt-5 pt-5 border-t border-slate-50">
          <div>
            <p className="text-sm font-semibold text-slate-900">{formatKsh(worker.salary_ksh)}/mo</p>
            <p className="text-xs text-slate-400">
              {worker.experience_years} yrs exp · {worker.live_arrangement}
            </p>
          </div>
        </div>

        {onHire && (
          <Button className="mt-5 w-full" onClick={() => onHire(worker)} disabled={hiring}>
            {hiring ? "Sending request..." : `Hire ${worker.full_name.split(" ")[0]}`}
          </Button>
        )}
      </div>
    </div>

    {showFullPhoto && worker.photo_url && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 p-6"
        onClick={() => setShowFullPhoto(false)}
      >
        <button
          type="button"
          onClick={() => setShowFullPhoto(false)}
          className="absolute top-5 right-5 h-10 w-10 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20 transition-colors"
          title="Close"
        >
          <X className="h-5 w-5" />
        </button>
        <img
          src={worker.photo_url}
          alt={worker.full_name}
          className="max-h-[85vh] max-w-[90vw] rounded-2xl object-contain"
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    )}
    </>
  );
}
