import { cn } from "cn";
import {
  Check,
  CircleCheck,
  Clock,
  CircleX,
  CircleQuestionMark,
} from "lucide-react";
import { SupportStatus } from "@/db/schema/support";

interface StatusBadgeProps {
  status: SupportStatus;
  compact?: boolean;
}

const statusConfig: Record<
  SupportStatus,
  {
    label: string;
    icon: typeof Check;
    colorCSSVar: string;
  }
> = {
  supported: {
    label: "Supported",
    icon: CircleCheck,
    colorCSSVar: "--status-supported",
  },
  announced: {
    label: "Announced",
    icon: Clock,
    colorCSSVar: "--status-announced",
  },
  unsupported: {
    label: "Not Available",
    icon: CircleX,
    colorCSSVar: "--status-unsupported",
  },
  unknown: {
    label: "Unknown",
    icon: CircleQuestionMark,
    colorCSSVar: "--status-unknown",
  },
};

export function StatusBadge({ status, compact = false }: StatusBadgeProps) {
  const config = statusConfig[status];
  const Icon = config.icon;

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
        <Icon size={compact ? 12 : 14} />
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
