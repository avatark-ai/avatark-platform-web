// AVK-FACE-V2-C02-3: the serialisable account view the consumer shell renders (pure; no secrets, no ids).
//
// G05 D-9 / C01-E §4: Face V2 builds NO account dashboard. The account menu only (a) starts sign-in
// through the Identity broker relying-party routes, and (b) links OUT to the AvatarK Identity application
// for Overview / Profile / Security / Privacy. Future Identity areas are listed as text, never linked.

export interface AccountLink {
  readonly label: string
  readonly href: string
}

export type ShellAccount =
  /** signInBase: the same-origin start route (the client appends ?next=<current path>); null = not offered. */
  | { readonly state: 'anonymous'; readonly signInBase: string | null }
  | { readonly state: 'authenticated'; readonly displayName: string | null; readonly accountLinks: readonly AccountLink[] }
  | { readonly state: 'expired'; readonly signInBase: string | null }

/** Planned Identity areas (owner brief): shown as "coming later" text only. */
export const FUTURE_ACCOUNT_SECTIONS: readonly string[] = Object.freeze(['Avatar', 'Friends & Family', 'Devices & VR'])
