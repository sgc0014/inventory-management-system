import * as React from "react";
import { cn } from "../lib/utils";

// ---- Domain status types ----

export type POStatus =
  | "DRAFT"
  | "SENT"
  | "CONFIRMED"
  | "PARTIAL"
  | "RECEIVED"
  | "CLOSED"
  | "CANCELLED";

export type TransferStatus =
  | "DRAFT"
  | "IN_TRANSIT"
  | "RECEIVED"
  | "CANCELLED";

export type StocktakeStatus =
  | "DRAFT"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED";

export type AlertType =
  | "LOW_STOCK"
  | "OUT_OF_STOCK"
  | "EXPIRY_SOON"
  | "OVERSTOCK"
  | "REORDER_POINT";

export type UserRole =
  | "SUPER_ADMIN"
  | "ORG_ADMIN"
  | "WAREHOUSE_MANAGER"
  | "STAFF"
  | "VIEWER";

// ---- Base badge ----

interface StatusBadgeBaseProps {
  label: string;
  className?: string;
  colorClass: string;
  dotClass: string;
}

function StatusBadgeBase({ label, colorClass, dotClass, className }: StatusBadgeBaseProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
        colorClass,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", dotClass)} />
      {label}
    </span>
  );
}

// ---- PO Status Badge ----

const PO_STATUS_CONFIG: Record<POStatus, { label: string; colorClass: string; dotClass: string }> = {
  DRAFT: {
    label: "Draft",
    colorClass: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    dotClass: "bg-slate-500",
  },
  SENT: {
    label: "Sent",
    colorClass: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
    dotClass: "bg-blue-500",
  },
  CONFIRMED: {
    label: "Confirmed",
    colorClass: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300",
    dotClass: "bg-indigo-500",
  },
  PARTIAL: {
    label: "Partial",
    colorClass: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
    dotClass: "bg-amber-500",
  },
  RECEIVED: {
    label: "Received",
    colorClass: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
    dotClass: "bg-green-500",
  },
  CLOSED: {
    label: "Closed",
    colorClass: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400",
    dotClass: "bg-slate-400",
  },
  CANCELLED: {
    label: "Cancelled",
    colorClass: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
    dotClass: "bg-red-500",
  },
};

interface POStatusBadgeProps {
  status: POStatus;
  className?: string;
}

function POStatusBadge({ status, className }: POStatusBadgeProps) {
  const config = PO_STATUS_CONFIG[status];
  return <StatusBadgeBase {...config} className={className} />;
}

// ---- Transfer Status Badge ----

const TRANSFER_STATUS_CONFIG: Record<TransferStatus, { label: string; colorClass: string; dotClass: string }> = {
  DRAFT: {
    label: "Draft",
    colorClass: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    dotClass: "bg-slate-500",
  },
  IN_TRANSIT: {
    label: "In Transit",
    colorClass: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
    dotClass: "bg-blue-500",
  },
  RECEIVED: {
    label: "Received",
    colorClass: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
    dotClass: "bg-green-500",
  },
  CANCELLED: {
    label: "Cancelled",
    colorClass: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
    dotClass: "bg-red-500",
  },
};

interface TransferStatusBadgeProps {
  status: TransferStatus;
  className?: string;
}

function TransferStatusBadge({ status, className }: TransferStatusBadgeProps) {
  const config = TRANSFER_STATUS_CONFIG[status];
  return <StatusBadgeBase {...config} className={className} />;
}

// ---- Stocktake Status Badge ----

const STOCKTAKE_STATUS_CONFIG: Record<StocktakeStatus, { label: string; colorClass: string; dotClass: string }> = {
  DRAFT: {
    label: "Draft",
    colorClass: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    dotClass: "bg-slate-500",
  },
  IN_PROGRESS: {
    label: "In Progress",
    colorClass: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
    dotClass: "bg-blue-500",
  },
  COMPLETED: {
    label: "Completed",
    colorClass: "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300",
    dotClass: "bg-green-500",
  },
  CANCELLED: {
    label: "Cancelled",
    colorClass: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
    dotClass: "bg-red-500",
  },
};

interface StocktakeStatusBadgeProps {
  status: StocktakeStatus;
  className?: string;
}

function StocktakeStatusBadge({ status, className }: StocktakeStatusBadgeProps) {
  const config = STOCKTAKE_STATUS_CONFIG[status];
  return <StatusBadgeBase {...config} className={className} />;
}

// ---- Alert Type Badge ----

const ALERT_TYPE_CONFIG: Record<AlertType, { label: string; colorClass: string; dotClass: string }> = {
  LOW_STOCK: {
    label: "Low Stock",
    colorClass: "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
    dotClass: "bg-amber-500",
  },
  OUT_OF_STOCK: {
    label: "Out of Stock",
    colorClass: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
    dotClass: "bg-red-500",
  },
  EXPIRY_SOON: {
    label: "Expiry Soon",
    colorClass: "bg-orange-100 text-orange-700 dark:bg-orange-900/40 dark:text-orange-300",
    dotClass: "bg-orange-500",
  },
  OVERSTOCK: {
    label: "Overstock",
    colorClass: "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300",
    dotClass: "bg-purple-500",
  },
  REORDER_POINT: {
    label: "Reorder Point",
    colorClass: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-300",
    dotClass: "bg-yellow-500",
  },
};

interface AlertTypeBadgeProps {
  type: AlertType;
  className?: string;
}

function AlertTypeBadge({ type, className }: AlertTypeBadgeProps) {
  const config = ALERT_TYPE_CONFIG[type];
  return <StatusBadgeBase {...config} className={className} />;
}

// ---- User Role Badge ----

const USER_ROLE_CONFIG: Record<UserRole, { label: string; colorClass: string; dotClass: string }> = {
  SUPER_ADMIN: {
    label: "Super Admin",
    colorClass: "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300",
    dotClass: "bg-red-500",
  },
  ORG_ADMIN: {
    label: "Org Admin",
    colorClass: "bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300",
    dotClass: "bg-indigo-500",
  },
  WAREHOUSE_MANAGER: {
    label: "WH Manager",
    colorClass: "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300",
    dotClass: "bg-blue-500",
  },
  STAFF: {
    label: "Staff",
    colorClass: "bg-teal-100 text-teal-700 dark:bg-teal-900/40 dark:text-teal-300",
    dotClass: "bg-teal-500",
  },
  VIEWER: {
    label: "Viewer",
    colorClass: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
    dotClass: "bg-slate-500",
  },
};

interface UserRoleBadgeProps {
  role: UserRole;
  className?: string;
}

function UserRoleBadge({ role, className }: UserRoleBadgeProps) {
  const config = USER_ROLE_CONFIG[role];
  return <StatusBadgeBase {...config} className={className} />;
}

export {
  POStatusBadge,
  TransferStatusBadge,
  StocktakeStatusBadge,
  AlertTypeBadge,
  UserRoleBadge,
};
