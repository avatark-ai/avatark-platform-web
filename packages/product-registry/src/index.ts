export type {
  AvatarKProduct,
  ProductStatus,
  ProductCategory,
  ProductVisibility,
  ProductLink,
  ProductCapabilityKey,
  JourneyRole,
  IntegrationStatus,
  ProductExperience,
} from './types.ts'
export { CAPABILITY_KEYS } from './types.ts'

export { PRODUCT_REGISTRY, PRODUCT_IDS, NO_BILLING_SYSTEM_NOTE } from './registry.ts'

export {
  getProductById,
  getProductBySlug,
  isValidProductId,
  listProducts,
  filterProducts,
  getProductsByCategory,
  getProductsByStatus,
  getProductsByVisibility,
  getProductsWithCapability,
  sortProducts,
} from './helpers.ts'
export type { ProductSortField, SortDirection } from './helpers.ts'

export { validateProduct, validateRegistry } from './validation.ts'
export type { RegistryValidationResult } from './validation.ts'

// C03-1A (F-C03-1): the React hooks are a 'use client' module. Re-exporting them from this barrel made every
// server-side import of the registry a client reference, so the whole PRODUCT_REGISTRY (descriptions and
// domains included) shipped to the browser on every page that imported it. They are now only available from
// the '@avatark/product-registry/hooks' subpath (no consumer in this repository imports them).
