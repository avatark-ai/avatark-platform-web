"use client";

// AVK-FACE-V2-C03-1A (Track B, PF-1c): the one module the Echo shell loads lazily.
//
// PF-1 and PF-1b gave each Echo-only shell part its own next/dynamic import. The bundler then emitted four
// async chunks, and each one inlined its own copy of the shared code those parts import (the Echo link table
// lib/echo/links -> @avatark/product-registry), so Echo routes loaded the product registry five times
// (C03-1A-C). All four dynamic imports in EchoShell now point at this single module, so the parts share one
// async chunk group and the shared code is emitted once. The parts always render together on Echo routes,
// and non-Echo routes (institutional, Face consumer) still never request this chunk.
export { EchoHeader } from "./EchoHeader";
export { EchoBottomNav } from "./EchoBottomNav";
export { EchoContextNav } from "./EchoContextNav";
export { EchoFooter } from "./EchoFooter";
