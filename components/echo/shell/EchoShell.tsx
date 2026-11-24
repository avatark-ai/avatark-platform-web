"use client";

// The one place that decides whether a given path/host combination gets
// the Echo shell (header, footer, bottom nav) at all. Institutional pages
// (/, when the resolved site is institutional; /founder and its sub-routes;
// /foundation; /canon; /ecosystem; /roadmap), the admin surface
// (/admin/*, which renders its own AdminNav), the unlinked developer
// tooling under /dev/* (Integration Sprint RC1's dashboard/simulator --
// a developer tool, not a participant-facing Echo page), and the
// Integration Dashboard under /integration/* (an ecosystem-status view,
// same "not a participant journey page" reasoning as /dev) render only
// their own children, exactly like the old components/SiteHeader.tsx's
// self-exclusion -- generalized here to be host-aware for `/`, since that
// path alone can be either experience depending on the resolved site.
import { usePathname } from "next/navigation";
import type { SiteId } from "@/lib/sites/registry";
import { PageEnter } from "@avatark/motion";
import dynamic from "next/dynamic";

// AVK-FACE-V2-C03-0 PF-1: EchoHeader (with EchoAvatarMenu) and EchoBottomNav are the only shell parts that
// resolve the signed-in principal, which pulls the Supabase browser client into the bundle. EchoShell is
// mounted by the ROOT layout, so a static import shipped that client to every page -- V1-I institutional and
// Face consumer pages included, where this shell renders only {children}. Loading them with next/dynamic
// keeps server rendering (the default; identical HTML) and moves their code into chunks that are requested
// only where an Echo route actually renders them. Behaviour on Echo routes is unchanged.
// AVK-FACE-V2-C03-0 PF-1b: the remaining Echo-only shell parts (context nav, footer) carry the Echo link
// table (lib/echo/links -> @avatark/product-registry), which shipped in the root chunk to every page.
// Same mechanism and gate as PF-1; separate commit.
// AVK-FACE-V2-C03-1A PF-1c: all four load from ONE module (./EchoShellParts) so they share one async chunk
// group; separate imports duplicated the shared link table and registry into each part's chunk.
const EchoHeader = dynamic(() => import("./EchoShellParts").then((m) => m.EchoHeader));
const EchoBottomNav = dynamic(() => import("./EchoShellParts").then((m) => m.EchoBottomNav));
const EchoContextNav = dynamic(() => import("./EchoShellParts").then((m) => m.EchoContextNav));
const EchoFooter = dynamic(() => import("./EchoShellParts").then((m) => m.EchoFooter));
import { EchoMobileMenuProvider } from "./EchoShellState";
// AVK-FACE-V2-C02-3: Face V2 consumer routes render their own ConsumerShell, never the Echo shell.
import { isFaceConsumerPath } from "@/lib/face/navigation";

function isInstitutionalOnlyPath(pathname: string): boolean {
  return (
    pathname === "/founder" ||
    pathname.startsWith("/founder/") ||
    pathname === "/foundation" ||
    pathname === "/canon" ||
    pathname.startsWith("/canon/") ||
    pathname === "/ecosystem" ||
    pathname === "/living-worlds" ||
    pathname === "/roadmap" ||
    // AVK-PROD-03C-02a: approval-gated institutional legal pages.
    pathname === "/privacy" ||
    pathname === "/terms" ||
    pathname === "/contact"
  );
}

export function EchoShell({ site, children }: { site: SiteId; children: React.ReactNode }) {
  const pathname = usePathname();

  const isEchoRoute =
    !pathname.startsWith("/admin") &&
    !pathname.startsWith("/dev") &&
    !pathname.startsWith("/integration") &&
    !isInstitutionalOnlyPath(pathname) &&
    !isFaceConsumerPath(pathname) &&
    !(pathname === "/" && site === "institutional");

  if (!isEchoRoute) return <>{children}</>;

  return (
    <EchoMobileMenuProvider>
      <a
        href="#echo-main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:px-4 focus:py-2 focus:text-sm focus:font-semibold"
        style={{ background: "var(--gold)", color: "var(--midnight)" }}
      >
        Skip to content
      </a>
      <EchoHeader />
      <EchoContextNav />
      <div
        id="echo-main-content"
        className="flex flex-1 flex-col pb-16 lg:pb-0"
        style={{ background: "var(--midnight)" }}
      >
        {/* Subtle page-entry settle -- the same EMERGE primitive/component
            institutional pages use, re-keyed per pathname so it also
            doubles as a small transition between sibling Echo routes.
            This wrapper (unlike its {children}) never unmounts between
            Echo routes, so its own midnight background -- not just each
            page's own <main> -- covers any gap during that swap. */}
        <PageEnter>{children}</PageEnter>
      </div>
      <EchoFooter />
      <EchoBottomNav />
    </EchoMobileMenuProvider>
  );
}
