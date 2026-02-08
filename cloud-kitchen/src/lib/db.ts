/**
 * Database type helpers.
 * Supabase auto-generates types, but since we have the schema defined,
 * we define row types here for type-safe queries.
 */

export type Kitchen = {
  id: string;
  owner_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  phone: string | null;
  email: string | null;
  address: Record<string, unknown>;
  geo: unknown;
  open_hours: Record<string, unknown> | null;
  tax_percent: number;
  currency: string;
  status: string;
  settings: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type Category = {
  id: string;
  kitchen_id: string;
  name: string;
  description: string | null;
  position: number;
  is_active: boolean;
  created_at: string;
};

export type Item = {
  id: string;
  kitchen_id: string;
  category_id: string | null;
  name: string;
  slug: string | null;
  description: string | null;
  base_price_cents: number;
  currency: string;
  is_veg: boolean | null;
  is_available: boolean;
  prep_time_min: number | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

export type ItemVariant = {
  id: string;
  item_id: string;
  name: string | null;
  price_delta_cents: number;
  is_default: boolean;
  created_at: string;
};

export type Addon = {
  id: string;
  kitchen_id: string;
  name: string;
  price_cents: number;
  is_active: boolean;
};

export type ItemAddon = {
  item_id: string;
  addon_id: string;
};

export type ItemImage = {
  id: string;
  item_id: string;
  url: string;
  position: number;
};

export type QrCode = {
  code: string;
  kitchen_id: string;
  table_label: string | null;
  meta: Record<string, unknown>;
  created_at: string;
};

export type KitchenStaff = {
  id: string;
  kitchen_id: string;
  user_id: string;
  role: string;
  permissions: Record<string, unknown>;
  created_at: string;
};

export type Order = {
  id: string;
  order_number: number;
  kitchen_id: string;
  user_id: string | null;
  status: string;
  payment_status: string;
  subtotal_cents: number;
  tax_cents: number;
  total_cents: number;
  currency: string;
  items_snapshot: unknown;
  customer_note: string | null;
  source: string;
  created_at: string;
  updated_at: string;
};
