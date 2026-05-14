import Pusher from "pusher";
import PusherClient from "pusher-js";

export const pusherServer = new Pusher({
  appId: process.env.PUSHER_APP_ID!,
  key: process.env.PUSHER_KEY!,
  secret: process.env.PUSHER_SECRET!,
  cluster: process.env.PUSHER_CLUSTER ?? "us2",
  useTLS: true,
});

export const pusherClient = new PusherClient(process.env.NEXT_PUBLIC_PUSHER_KEY!, {
  cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER ?? "us2",
});

export const CHANNELS = {
  tenantStock: (tenantId: string) => `private-tenant-${tenantId}-stock`,
  tenantAlerts: (tenantId: string) => `private-tenant-${tenantId}-alerts`,
};

export const EVENTS = {
  STOCK_UPDATED: "stock:updated",
  ALERT_CREATED: "alert:created",
  ALERT_RESOLVED: "alert:resolved",
  PO_STATUS_CHANGED: "po:status_changed",
  TRANSFER_STATUS_CHANGED: "transfer:status_changed",
};
