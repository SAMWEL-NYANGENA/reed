import { cn } from "@/lib/utils";

interface ToggleOption<T extends string> {
  value: T;
  label: string;
}

interface ToggleProps<T extends string> {
  label?: string;
  options: [ToggleOption<T>, ToggleOption<T>];
  value: T;
  onChange: (value: T) => void;
}

export function Toggle<T extends string>({ label, options, value, onChange }: ToggleProps<T>) {
  return (
    <div className="w-full">
      {label && <p className="block text-sm font-medium text-slate-700 mb-1.5">{label}</p>}
      <div className="inline-flex rounded-full bg-slate-100 p-1">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={cn(
              "px-4 py-2 text-sm font-medium rounded-full transition-colors",
              value === option.value ? "bg-white text-emerald-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
