import { useState } from "react";
import { Info } from "lucide-react";
import { cn } from "cn";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";

interface InfoHoverCardProps {
  ariaLabel: string;
  label?: string;
  className?: string;
  children: React.ReactNode;
}

/**
 * Renders an info icon (with an optional label) that shows its children in a
 * hover card.
 */
export function InfoHoverCard({
  ariaLabel,
  label,
  className,
  children,
}: InfoHoverCardProps) {
  const [open, setOpen] = useState(false);

  return (
    <HoverCard open={open} onOpenChange={setOpen} openDelay={150}>
      <HoverCardTrigger asChild>
        <button
          type="button"
          className={cn(
            "inline-flex items-center gap-1 rounded-full p-1 text-muted-foreground hover:text-foreground transition-colors cursor-pointer",
            className,
          )}
          aria-label={ariaLabel}
          // Hover cards don't open on touch, so allow tapping as well
          onClick={() => setOpen((o) => !o)}
        >
          <Info size={14} />
          {label && (
            <span className="text-xs leading-none translate-y-px">{label}</span>
          )}
        </button>
      </HoverCardTrigger>
      <HoverCardContent side="top" className="w-auto max-w-xs md:max-w-md">
        {children}
      </HoverCardContent>
    </HoverCard>
  );
}
