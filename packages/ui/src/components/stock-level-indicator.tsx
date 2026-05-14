import * as React from "react";
import { cn } from "../lib/utils";

interface StockLevelIndicatorProps {
  qtyOnHand: number;
  qtyReserved: number;
  reorderPoint: number;
  unit?: string;
  className?: string;
}

function StockLevelIndicator({
  qtyOnHand,
  qtyReserved,
  reorderPoint,
  unit = "units",
  className,
}: StockLevelIndicatorProps) {
  const available = Math.max(0, qtyOnHand - qtyReserved);

  // Determine color based on stock relative to reorder point
  const isOutOfStock = available <= 0;
  const isBelowReorder = available < reorderPoint;
  const isNearReorder = available < reorderPoint * 1.2 && available >= reorderPoint;

  const statusColor = isOutOfStock || isBelowReorder
    ? "text-red-600 dark:text-red-400"
    : isNearReorder
    ? "text-amber-600 dark:text-amber-400"
    : "text-green-600 dark:text-green-400";

  const statusLabel = isOutOfStock
    ? "Out of Stock"
    : isBelowReorder
    ? "Below Reorder Point"
    : isNearReorder
    ? "Near Reorder Point"
    : "In Stock";

  // Progress bar: 0-100% relative to 2x reorder point (so reorder point is at 50%)
  const maxDisplay = Math.max(reorderPoint * 2, qtyOnHand, 1);
  const progressPercent = Math.min(100, (available / maxDisplay) * 100);
  const reorderLinePercent = Math.min(100, (reorderPoint / maxDisplay) * 100);

  const progressBarColor = isOutOfStock || isBelowReorder
    ? "bg-red-500"
    : isNearReorder
    ? "bg-amber-500"
    : "bg-green-500";

  return (
    <div className={cn("space-y-2", className)}>
      {/* Available quantity display */}
      <div className="flex items-baseline gap-2">
        <span className={cn("text-2xl font-bold tabular-nums", statusColor)}>
          {available.toLocaleString()}
        </span>
        <span className="text-sm text-muted-foreground">{unit} available</span>
        <span
          className={cn(
            "ml-auto text-xs font-medium px-2 py-0.5 rounded-full",
            isOutOfStock || isBelowReorder
              ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
              : isNearReorder
              ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
              : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
          )}
        >
          {statusLabel}
        </span>
      </div>

      {/* Progress bar */}
      <div className="relative h-2.5 w-full rounded-full bg-secondary overflow-visible">
        <div
          className={cn(
            "absolute left-0 top-0 h-full rounded-full transition-all duration-500",
            progressBarColor
          )}
          style={{ width: `${progressPercent}%` }}
        />
        {/* Reorder point marker */}
        {reorderPoint > 0 && (
          <div
            className="absolute top-[-3px] h-[calc(100%+6px)] w-0.5 bg-foreground/40 rounded-full"
            style={{ left: `${reorderLinePercent}%` }}
            title={`Reorder point: ${reorderPoint} ${unit}`}
          />
        )}
      </div>

      {/* Stats row */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <div className="flex items-center gap-3">
          <span>
            On hand: <span className="font-medium text-foreground">{qtyOnHand.toLocaleString()}</span>
          </span>
          <span>
            Reserved: <span className="font-medium text-foreground">{qtyReserved.toLocaleString()}</span>
          </span>
        </div>
        <span>
          Reorder at: <span className="font-medium text-foreground">{reorderPoint.toLocaleString()} {unit}</span>
        </span>
      </div>
    </div>
  );
}

export { StockLevelIndicator, type StockLevelIndicatorProps };
