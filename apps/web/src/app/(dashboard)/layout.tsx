import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import Link from "next/link";
import { prisma } from "@ims/db";
import { UserButton } from "@clerk/nextjs";
import {
  LayoutDashboard,
  Package,
  Warehouse,
  ArrowLeftRight,
  ShoppingCart,
  Truck,
  ClipboardList,
  Users,
  Bell,
  BarChart2,
  Settings,
  BoxIcon,
} from "lucide-react";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/products", label: "Products", icon: Package },
  { href: "/warehouses", label: "Warehouses", icon: Warehouse },
  { href: "/stock/movements", label: "Stock Movements", icon: ArrowLeftRight },
  { href: "/purchase-orders", label: "Purchase Orders", icon: ShoppingCart },
  { href: "/transfers", label: "Transfers", icon: Truck },
  { href: "/stocktakes", label: "Stocktakes", icon: ClipboardList },
  { href: "/suppliers", label: "Suppliers", icon: BoxIcon },
  { href: "/alerts", label: "Alerts", icon: Bell },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { userId: clerkUserId } = await auth();
  if (!clerkUserId) redirect("/sign-in");

  const headersList = await headers();
  const tenantId = headersList.get("x-tenant-id");
  const tenantSlug = headersList.get("x-tenant-slug");

  if (!tenantId) redirect("/sign-in");

  const [clerkUser, dbUser, tenant] = await Promise.all([
    currentUser(),
    prisma.user.findUnique({
      where: { tenantId_clerkUserId: { tenantId, clerkUserId } },
      select: { id: true, name: true, role: true, email: true },
    }),
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { id: true, name: true, logoUrl: true, primaryColor: true },
    }),
  ]);

  if (!dbUser || !tenant) redirect("/sign-in");

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <aside className="flex w-64 flex-col bg-white shadow-md">
        {/* Logo / Tenant Name */}
        <div className="flex items-center gap-3 border-b px-6 py-5">
          {tenant.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={tenant.logoUrl} alt={tenant.name} className="h-8 w-8 rounded object-cover" />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded bg-indigo-600 text-sm font-bold text-white">
              {tenant.name.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-gray-900">{tenant.name}</p>
            <p className="text-xs text-gray-500">{tenantSlug}</p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4">
          <ul className="space-y-1">
            {navItems.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-gray-700 transition-colors hover:bg-indigo-50 hover:text-indigo-700"
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* User section */}
        <div className="border-t px-4 py-4">
          <div className="flex items-center gap-3">
            <UserButton afterSignOutUrl="/sign-in" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-gray-900">
                {dbUser.name || clerkUser?.firstName}
              </p>
              <p className="truncate text-xs text-gray-500 capitalize">{dbUser.role.toLowerCase()}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top bar */}
        <header className="flex h-14 items-center justify-between border-b bg-white px-6 shadow-sm">
          <div />
          <div className="flex items-center gap-4">
            <Link
              href="/alerts"
              className="relative flex h-8 w-8 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100"
            >
              <Bell className="h-4 w-4" />
            </Link>
            <Link
              href="/settings"
              className="flex h-8 w-8 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100"
            >
              <Settings className="h-4 w-4" />
            </Link>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
