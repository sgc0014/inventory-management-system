"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface FastMovingDataPoint {
  name: string;
  movements: number;
  value: number;
}

interface FastMovingChartProps {
  data: FastMovingDataPoint[];
  height?: number;
  className?: string;
}

const COLORS = [
  "#2563eb",
  "#3b82f6",
  "#60a5fa",
  "#93c5fd",
  "#bfdbfe",
  "#1d4ed8",
  "#1e40af",
  "#1e3a8a",
  "#172554",
  "#dbeafe",
];

const CustomTooltip = ({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: FastMovingDataPoint }>;
}) => {
  if (active && payload && payload.length) {
    const item = payload[0]?.payload;
    if (!item) return null;
    return (
      <div className="rounded-lg border bg-background p-3 shadow-md text-sm">
        <p className="font-medium mb-1 truncate max-w-[200px]">{item.name}</p>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Movements:</span>
          <span className="font-medium">{item.movements.toLocaleString()}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Value:</span>
          <span className="font-medium">
            ${item.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </div>
      </div>
    );
  }
  return null;
};

export function FastMovingChart({
  data,
  height = 320,
  className,
}: FastMovingChartProps) {
  // Take top 10
  const chartData = data.slice(0, 10);

  return (
    <div className={className}>
      <ResponsiveContainer width="100%" height={height}>
        <BarChart
          layout="vertical"
          data={chartData}
          margin={{ top: 5, right: 30, left: 0, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" horizontal={false} className="stroke-border" />
          <XAxis
            type="number"
            tick={{ fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            className="text-muted-foreground"
            tickFormatter={(val: number) =>
              val >= 1000 ? `${(val / 1000).toFixed(1)}k` : String(val)
            }
          />
          <YAxis
            type="category"
            dataKey="name"
            width={140}
            tick={{ fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            className="text-muted-foreground"
            tickFormatter={(val: string) =>
              val.length > 20 ? `${val.substring(0, 20)}…` : val
            }
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: "hsl(var(--muted)/0.5)" }} />
          <Bar dataKey="movements" name="Movements" radius={[0, 4, 4, 0]}>
            {chartData.map((_entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export type { FastMovingDataPoint, FastMovingChartProps };
