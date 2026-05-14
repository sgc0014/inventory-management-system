"use client";

import * as React from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface ValuationDataPoint {
  date: string;
  value: number;
}

interface ValuationChartProps {
  data: ValuationDataPoint[];
  height?: number;
  currency?: string;
  className?: string;
}

const CustomTooltip = ({
  active,
  payload,
  label,
  currency = "$",
}: {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
  currency?: string;
}) => {
  if (active && payload && payload.length) {
    const val = payload[0]?.value ?? 0;
    return (
      <div className="rounded-lg border bg-background p-3 shadow-md text-sm">
        <p className="font-medium mb-1">{label}</p>
        <div className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-primary" />
          <span className="text-muted-foreground">Valuation:</span>
          <span className="font-medium">
            {currency}
            {val.toLocaleString(undefined, {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </span>
        </div>
      </div>
    );
  }
  return null;
};

export function ValuationChart({
  data,
  height = 300,
  currency = "$",
  className,
}: ValuationChartProps) {
  return (
    <div className={className}>
      <ResponsiveContainer width="100%" height={height}>
        <LineChart
          data={data}
          margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
        >
          <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
          <XAxis
            dataKey="date"
            tick={{ fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            className="text-muted-foreground"
          />
          <YAxis
            tick={{ fontSize: 12 }}
            tickLine={false}
            axisLine={false}
            className="text-muted-foreground"
            tickFormatter={(val: number) => {
              if (val >= 1_000_000)
                return `${currency}${(val / 1_000_000).toFixed(1)}M`;
              if (val >= 1_000)
                return `${currency}${(val / 1_000).toFixed(0)}k`;
              return `${currency}${val}`;
            }}
          />
          <Tooltip content={<CustomTooltip currency={currency} />} />
          <Legend
            iconType="circle"
            iconSize={8}
            wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
          />
          <Line
            type="monotone"
            dataKey="value"
            name="Inventory Value"
            stroke="hsl(var(--primary))"
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 5, strokeWidth: 0 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export type { ValuationDataPoint, ValuationChartProps };
