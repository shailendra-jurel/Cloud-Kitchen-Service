# Cloud Kitchen — Reference

## What This System Does

A QR-based cloud kitchen menu and ordering platform.

- Users scan QR code → see public menu → browse items by category → add to cart → checkout → order placed (COD)
- Google OAuth login required before placing orders (menu browsing is public)
- WhatsApp notification sent to kitchen after order placement
- Admin portal manages kitchens, categories, items, variants, addons, images, staff, QR codes, and orders
- Multi-tenant: each kitchen is isolated, staff see only their kitchen, platform admins see all

## Stack

- Next.js 14 (App Router)
- TypeScript (strict mode)
- TailwindCSS (mobile-first)
- Supabase (Postgres + Auth + Storage + RLS)
- Zod (input validation)
- qrcode.react (QR image rendering)

## Database Schema (in Supabase — DO NOT recreate)

| Table | Purpose |
|---|---|
| user_profiles | Extends auth.users — display_name, phone, global_role |
| kitchens | Multi-tenant core — name, slug, address, status |
| kitchen_staff | Many-to-many users↔kitchens with role |
| categories | Menu categories per kitchen |
| items | Sellable menu items with tsvector search |
| item_variants | Size/portion variants per item |
| addons | Kitchen-level extras |
| item_addons | Link table: item ↔ addon |
| item_images | Image URLs per item |
| qr_codes | QR code → kitchen mapping with table label |
| orders | Immutable order records |
| order_items | Normalized order line items |
| transactions | Payment records |
| events | Analytics (qr_scan, item_view, etc.) |
| coupons | Discount codes per kitchen |
| audit_logs | Admin-only audit trail |

### Helper SQL Functions

- `is_platform_admin()` — checks user_profiles.global_role
- `is_kitchen_staff(uuid)` — checks kitchen_staff membership
- `is_kitchen_manager(uuid)` — checks owner/manager role

### RLS

All tables have RLS enabled. Public tables (kitchens, categories, items, qr_codes) allow SELECT for all. Write operations restricted to admin/manager roles.

## Modules Created

### Core Libraries (`src/lib/`)

| File | Purpose |
|---|---|
| env.ts | Zod-validated getPublicEnv() and getServerEnv() |
| supabaseClient.ts | Browser client (anon key, RLS-bound) |
| supabaseServer.ts | Server client (cookie-based session) + Service role client (bypasses RLS) |
| auth.ts | getCurrentUser, requireAuth, isPlatformAdmin, getKitchenStaffRole, isKitchenManager |
| rls-guards.ts | Route handler guards: requireAdminOrManager, requirePlatformAdmin, isErrorResponse |
| validators.ts | Zod schemas for all entities (kitchen, category, item, variant, addon, QR, staff, order create, order action) + parseOrError helper |
| db.ts | TypeScript types for all DB tables |

### Context (`src/context/`)

| File | Purpose |
|---|---|
| cart-context.tsx | React cart context — addItem, removeItem, updateQty, clearCart, computeTotal. Supports variants + addons. Persists in localStorage. Clears on kitchen switch. |

### API Routes

| Route | Methods | Purpose |
|---|---|---|
| /api/admin/kitchens | GET, POST, PATCH, DELETE | Kitchen CRUD + staff management + QR management |
| /api/admin/categories | GET, POST, PATCH, DELETE | Category CRUD by kitchen |
| /api/admin/items | GET, POST, PATCH, DELETE | Item CRUD + variant CRUD + addon CRUD + link/unlink |
| /api/admin/upload | POST, DELETE | Image upload to Supabase Storage |
| /api/admin/orders/action | GET, POST | List orders for kitchen + accept/reject orders |
| /api/admin/staff/invite | POST | Invite user by email (magic link) + auto-assign as kitchen staff |
| /api/public/orders | POST | Place order — validates, recomputes totals from DB, inserts orders + order_items, returns WhatsApp link |

### Admin Pages (`src/app/(admin)/admin/`)

| Page | Purpose |
|---|---|
| /admin | Dashboard with summary stats |
| /admin/kitchens | Kitchen list (cards), create new |
| /admin/kitchens/[id] | Edit kitchen + QR codes (with visual QR images) + Orders table (accept/reject) |
| /admin/categories | Category management with kitchen selector |
| /admin/items | Item management with kitchen selector, inline edit |
| /admin/staff | Staff assignment by email, role management, magic link invite for new users |

### Public Pages

| Page | Purpose |
|---|---|
| /k/[slug] | Public kitchen menu (force-dynamic) — categories, items, images, inline [-] qty [+] controls, variant/addon modal, sticky cart bar |
| /k/[slug]/checkout | Checkout page — cart review with qty controls, customer form (name, phone, address, note), localStorage draft persistence, profile prefill, COD order placement |
| /k/[slug]/order-success | Order confirmation with order number + total |
| /qr/[code] | QR redirect route → resolves to /k/[slug] |
| /login | "Sign in or Create Account" — Google OAuth button + email/password, supports `next` param for post-login redirect |
| /auth/callback | OAuth callback — exchanges code for Supabase session |
| /unauthorized | Access denied page |

### Components

| Component | Purpose |
|---|---|
| AdminNav | Responsive nav bar (desktop + mobile) |
| Button | Reusable button (primary/secondary/danger/ghost, loading) |
| Input | Labeled input with error display |
| StatusBadge | Color-coded status pill |
| EmptyState | Empty state placeholder |
| ErrorMessage | Error alert |
| KitchenForm | Kitchen create/edit form |
| KitchenDeleteButton | Two-step confirm delete |
| CategoryForm | Category create/edit form |
| ItemForm | Item create/edit form |
| ImageUpload | Image upload with preview + delete |
| QrManager | QR code CRUD with visual QR images (qrcode.react) + URL copy |
| AdminOrdersTable | Order list with status badges + accept/reject buttons |
| CheckoutSheet | Checkout form with cart review, qty controls, customer details, COD placement |
| MenuClient | Public menu with add-to-cart, variant/addon selector modal, sticky cart bar |

### Middleware

| File | Purpose |
|---|---|
| src/middleware.ts | Supabase auth session refresh on every request |

## Order Flow

1. Customer scans QR → redirected to `/k/[slug]`
2. Browses menu (public, no login needed)
3. Adds items to cart (supports variants + addons)
4. Taps "View Cart & Checkout" → `/k/[slug]/checkout`
5. Fills name, phone, address, note
6. Clicks "Place Order" → checks if logged in → if not, redirects to `/login?next=...` → Google OAuth or email/password
7. After login, returns to checkout → submits to `POST /api/public/orders`
8. Server recomputes totals from DB prices (never trusts client), inserts order
9. WhatsApp link generated and opened → kitchen receives notification
10. Customer sees order success page

## Security Architecture

- Service role key ONLY used in server route handlers (never exposed to client)
- All admin API routes check is_platform_admin OR is_kitchen_manager
- All inputs validated with Zod before DB operations
- No direct client writes — all mutations through route handlers
- Server recomputes order totals from DB — client totals are ignored
- RLS enforced on all tables — even if API is bypassed, DB is safe
- Middleware refreshes auth session cookies for server components
- Google OAuth configured in Supabase (not in app code)

## TODO / Not Yet Built

- [x] ~~Order placement flow~~ (DONE)
- [x] ~~Order management dashboard~~ (DONE — accept/reject on kitchen detail page)
- [x] ~~WhatsApp notification~~ (DONE — wa.me link generated server-side)
- [x] ~~QR code image generation~~ (DONE — qrcode.react)
- [x] ~~Google login~~ (DONE)
- [x] ~~Staff invite system~~ (DONE — magic link via Supabase inviteUserByEmail)
- [x] ~~Public menu force-dynamic~~ (DONE — always fetches fresh data)
- [x] ~~Inline cart qty controls~~ (DONE — [-] qty [+] on menu item cards)
- [x] ~~Checkout form persistence~~ (DONE — localStorage draft + profile prefill)
- [x] ~~Login UX improvement~~ (DONE — "Sign in or Create Account" title)
- [ ] Payment integration (Razorpay — keys reserved as env placeholders)
- [ ] SMS notifications (key reserved as env placeholder)
- [ ] Coupon management UI
- [ ] Analytics dashboard (events table ready)
- [ ] Audit log viewer
- [ ] Real-time order updates (Supabase Realtime)
- [ ] Item variant management UI (API ready)
- [ ] Addon management UI (API ready)
