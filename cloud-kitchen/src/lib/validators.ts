import { z } from "zod";

// ── Kitchen ──────────────────────────────────────────────────────────

export const kitchenCreateSchema = z.object({
  name: z.string().min(1, "Name is required").max(100),
  slug: z
    .string()
    .min(1, "Slug is required")
    .max(80)
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
  description: z.string().max(500).optional(),
  phone: z.string().max(20).optional(),
  email: z.string().email().optional(),
  address: z.object({
    line1: z.string().optional(),
    city: z.string().min(1, "City is required"),
    state: z.string().optional(),
    pincode: z.string().optional(),
  }),
  tax_percent: z.number().min(0).max(100).optional(),
  currency: z.string().default("INR"),
  status: z.enum(["active", "paused", "closed"]).default("active"),
});

export const kitchenUpdateSchema = kitchenCreateSchema.partial();

// ── Category ─────────────────────────────────────────────────────────

export const categoryCreateSchema = z.object({
  kitchen_id: z.string().uuid("Invalid kitchen ID"),
  name: z.string().min(1, "Name is required").max(100),
  description: z.string().max(300).optional(),
  position: z.number().int().min(0).optional(),
  is_active: z.boolean().default(true),
});

export const categoryUpdateSchema = categoryCreateSchema.partial().omit({
  kitchen_id: true,
});

// ── Item ─────────────────────────────────────────────────────────────

export const itemCreateSchema = z.object({
  kitchen_id: z.string().uuid("Invalid kitchen ID"),
  category_id: z.string().uuid("Invalid category ID").optional(),
  name: z.string().min(1, "Name is required").max(150),
  slug: z
    .string()
    .max(150)
    .regex(/^[a-z0-9-]*$/, "Slug must be lowercase alphanumeric with hyphens")
    .optional(),
  description: z.string().max(1000).optional(),
  base_price_cents: z.number().int().min(0, "Price must be non-negative"),
  currency: z.string().default("INR"),
  is_veg: z.boolean().optional(),
  is_available: z.boolean().default(true),
  prep_time_min: z.number().int().min(0).optional(),
});

export const itemUpdateSchema = itemCreateSchema.partial().omit({
  kitchen_id: true,
});

// ── Item Variant ─────────────────────────────────────────────────────

export const variantCreateSchema = z.object({
  item_id: z.string().uuid("Invalid item ID"),
  name: z.string().min(1, "Variant name is required").max(50),
  price_delta_cents: z.number().int().default(0),
  is_default: z.boolean().default(false),
});

export const variantUpdateSchema = variantCreateSchema.partial().omit({
  item_id: true,
});

// ── Addon ────────────────────────────────────────────────────────────

export const addonCreateSchema = z.object({
  kitchen_id: z.string().uuid("Invalid kitchen ID"),
  name: z.string().min(1, "Addon name is required").max(100),
  price_cents: z.number().int().min(0),
  is_active: z.boolean().default(true),
});

export const addonUpdateSchema = addonCreateSchema.partial().omit({
  kitchen_id: true,
});

// ── Item Addon Link ──────────────────────────────────────────────────

export const itemAddonLinkSchema = z.object({
  item_id: z.string().uuid(),
  addon_id: z.string().uuid(),
});

// ── QR Code ──────────────────────────────────────────────────────────

export const qrCodeCreateSchema = z.object({
  code: z.string().min(1, "Code is required").max(100),
  kitchen_id: z.string().uuid("Invalid kitchen ID"),
  table_label: z.string().max(50).optional(),
  meta: z.record(z.string(), z.unknown()).optional(),
});

// ── Staff Assignment ─────────────────────────────────────────────────

export const staffAssignSchema = z.object({
  kitchen_id: z.string().uuid(),
  user_id: z.string().uuid(),
  role: z.enum(["owner", "manager", "chef", "cashier", "viewer"]),
  permissions: z.record(z.string(), z.unknown()).optional(),
});

// ── Order Create (public) ────────────────────────────────────────────

export const orderCreateSchema = z.object({
  kitchen_id: z.string().uuid(),
  table_label: z.string().max(50).optional(),
  customer_name: z.string().min(1, "Name is required").max(100),
  customer_phone: z.string().min(6, "Phone is required").max(20),
  customer_address: z.string().max(500).optional(),
  customer_note: z.string().max(500).optional(),
  items: z.array(
    z.object({
      item_id: z.string().uuid(),
      variant_id: z.string().uuid().optional(),
      addon_ids: z.array(z.string().uuid()).optional(),
      quantity: z.number().int().min(1).max(99),
    })
  ).min(1, "At least one item required"),
});

// ── Order Action (admin) ─────────────────────────────────────────────

export const orderActionSchema = z.object({
  order_id: z.string().uuid(),
  action: z.enum(["accept", "reject"]),
});

// ── Staff Invite ────────────────────────────────────────────────────

export const staffInviteSchema = z.object({
  kitchen_id: z.string().uuid("Invalid kitchen ID"),
  email: z.string().email("Valid email is required"),
  role: z.enum(["owner", "manager", "chef", "cashier", "viewer"]),
});

// ── Generic ID param ─────────────────────────────────────────────────

export const uuidParamSchema = z.object({
  id: z.string().uuid("Invalid ID format"),
});

// ── Helper: parse or throw formatted error ───────────────────────────

export function parseOrError<T>(
  schema: z.ZodType<T>,
  data: unknown
): { success: true; data: T } | { success: false; errors: Record<string, string[]> } {
  const result = schema.safeParse(data);
  if (result.success) {
    return { success: true, data: result.data };
  }
  // Flatten Zod errors into { field: [messages] }
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of result.error.issues) {
    const key = issue.path.join(".") || "_root";
    if (!fieldErrors[key]) fieldErrors[key] = [];
    fieldErrors[key].push(issue.message);
  }
  return { success: false, errors: fieldErrors };
}
