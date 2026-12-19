import { cn } from "cn";
import { SupportStatus } from "@/db/schema/support";
import { supportStatusOptions } from "@/lib/constants";

interface StatusBadgeProps {
  status: SupportStatus;
  compact?: boolean;
}

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  const config = supportStatusOptions[status];

  return (
    <div
      className="flex flex-col outline rounded-md overflow-hidden my-px"
      style={{
        outlineColor: `var(${config.colorCSSVar})`,
        backgroundColor: `var(${config.colorCSSVar})`,
      }}
    >
      <div
        className={cn(
          "inline-flex items-center gap-1.5 px-2 py-1 outline rounded-md",
          compact ? "min-w-5 h-5 text-xs" : "min-w-6 h-6 text-sm",
        )}
        style={{
          outlineColor: `var(${config.colorCSSVar})`,
          backgroundColor: `color-mix(in oklab, var(${config.colorCSSVar}) 37%, black)`,
          color: `var(${config.colorCSSVar})`,
        }}
      >
        <config.icon size={compact ? 12 : 14} />
        {!compact && <span>{config.label}</span>}
      </div>
    </div>
  );
}

export function StatusDot({
  status,
  className,
}: {
  status: SupportStatus;
  className?: string;
}) {
  const colorClasses: Record<SupportStatus, string> = {
    supported: "bg-status-supported",
    announced: "bg-status-announced",
    unsupported: "bg-status-unsupported",
    unknown: "bg-status-unknown",
  };

  return (
    <span
      className={cn(
        "inline-block size-2 rounded-full",
        colorClasses[status],
        className,
      )}
    />
  );
}
