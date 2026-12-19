import { StatusDot } from "./status-badge";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SupportStatus } from "@/db/schema/support";
import { supportStatusOptions } from "@/lib/constants";

export function Legend({
  selectedStatuses,
  onStatusChange,
}: {
  selectedStatuses: SupportStatus[];
  onStatusChange: (statuses: SupportStatus[]) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-card px-4 py-3">
      <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
        Status:
      </span>
      <ToggleGroup
        type="multiple"
        variant="outline"
        size="sm"
        value={selectedStatuses}
        onValueChange={(value) => onStatusChange(value as SupportStatus[])}
        className="flex-wrap"
        aria-label="Filter by status"
      >
        {Object.values(supportStatusOptions).map((o) => (
          <ToggleGroupItem
            key={o.status}
            value={o.status}
            className="gap-2 text-muted-foreground data-[state=on]:text-foreground"
          >
            <StatusDot status={o.status} />
            {o.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
}
