import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@ims/db";

const isPublicRoute = createRouteMatcher([
  "/sign-in(.*)",
  "/sign-up(.*)",
  "/api/inngest(.*)",
  "/api/v1(.*)",
  "/_next(.*)",
  "/favicon.ico",
]);

async function resolveTenant(request: NextRequest): Promise<{
  tenantId: string | null;
  tenantSlug: string | null;
}> {
  const host = request.headers.get("host") ?? "";
  const appDomain = process.env.NEXT_PUBLIC_APP_DOMAIN ?? "yoursaas.com";

  const hostname = host.split(":")[0] ?? "";

  if (hostname.endsWith(`.${appDomain}`)) {
    const slug = hostname.replace(`.${appDomain}`, "");
    if (slug && slug !== "www" && slug !== "app") {
      const tenant = await prisma.tenant
        .findUnique({
          where: { slug, isActive: true, isSuspended: false },
          select: { id: true, slug: true },
        })
        .catch(() => null);

      if (tenant) {
        return { tenantId: tenant.id, tenantSlug: tenant.slug };
      }
    }
  }

  const domainRecord = await prisma.domain
    .findFirst({
      where: { domain: hostname, status: "VERIFIED" },
      select: {
        tenantId: true,
        tenant: { select: { slug: true, isActive: true, isSuspended: true } },
      },
    })
    .catch(() => null);

  if (domainRecord?.tenant && domainRecord.tenant.isActive && !domainRecord.tenant.isSuspended) {
    return { tenantId: domainRecord.tenantId, tenantSlug: domainRecord.tenant.slug };
  }

  return { tenantId: null, tenantSlug: null };
}

export default clerkMiddleware(async (auth, request) => {
  const { tenantId, tenantSlug } = await resolveTenant(request);

  const requestHeaders = new Headers(request.headers);

  if (tenantId) {
    requestHeaders.set("x-tenant-id", tenantId);
    requestHeaders.set("x-tenant-slug", tenantSlug ?? "");
  }

  if (!isPublicRoute(request)) {
    await auth.protect();
  }

  if (
    !tenantId &&
    !isPublicRoute(request) &&
    !request.nextUrl.pathname.startsWith("/_next")
  ) {
    return NextResponse.json({ error: "Tenant not found" }, { status: 404 });
  }

  return NextResponse.next({
    request: { headers: requestHeaders },
  });
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
