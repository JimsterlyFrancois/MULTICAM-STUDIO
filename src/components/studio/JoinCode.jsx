import { Check, Copy, KeyRound } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export default function JoinCode({ code, compact = false }) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        "group flex items-center gap-2 rounded-lg border border-border/80 bg-card/60 px-2.5 py-1.5 transition-colors hover:border-foreground/30",
        compact && "px-2 py-1",
      )}
      title="Copier le code d'accès"
    >
      <KeyRound className="h-3.5 w-3.5 text-muted-foreground" />
      <span className="font-mono text-xs font-medium tracking-[0.28em]">{code}</span>
      {copied ? (
        <Check className="h-3.5 w-3.5 text-live" />
      ) : (
        <Copy className="h-3.5 w-3.5 text-muted-foreground group-hover:text-foreground" />
      )}
    </button>
  );
}