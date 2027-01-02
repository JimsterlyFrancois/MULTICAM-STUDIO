import { Camera, Monitor } from "lucide-react";
import { cn } from "@/lib/utils";

const OPTIONS = [
  {
    id: "director",
    label: "Ordinateur",
    subtitle: "Régie · réalisateur",
    icon: Monitor,
    hint: "Vous créez la session et composez les plans.",
  },
  {
    id: "camera",
    label: "Téléphone",
    subtitle: "Caméra",
    icon: Camera,
    hint: "Vous rejoignez une session avec un code.",
  },
];

export default function DeviceModePicker({ value, onChange }) {
  return (
    <div>
      <p className="label-xs">Cet appareil sert de</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {OPTIONS.map((option) => {
          const Icon = option.icon;
          const active = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(option.id)}
              className={cn(
                "flex min-h-[84px] flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active
                  ? "border-foreground bg-accent text-foreground"
                  : "border-border text-muted-foreground hover:bg-accent/50",
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span className="text-sm font-semibold">{option.label}</span>
              <span className="label-xs">{option.subtitle}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
        {OPTIONS.find((option) => option.id === value)?.hint}
      </p>
    </div>
  );
}