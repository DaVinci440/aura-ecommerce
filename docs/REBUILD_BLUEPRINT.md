# Aura Rebuild Blueprint

## Goal

Build a fresh customer shopping website and a separate staff POS for Modest & Stylish by Ohemaaba. Both experiences use one trusted API and one Supabase database so product availability, stock movements, and orders stay consistent across online and in-store sales.

The current application remains available as the reference implementation while the replacement is built. Do not remove or overwrite existing production data as part of the rebuild.

## Product surfaces

### Customer website

- Preserve the original blue Aura storefront's visual identity (slate and indigo), page structure, content, and shopping flow as the design baseline. Use `src/components/storefront/` as the reference; the replacement should improve the implementation without redesigning the experience unless requested.
- Browse and search the live catalog by collection, size, and color.
- See accurate availability for each sellable size/color combination.
- Add items to a cart and check out as a guest or signed-in customer.
- Pay online through Paystack hosted checkout.
- See confirmation and order status without exposing staff tools.

### Staff POS

- Staff sign-in with role-based access.
- Owners can use the POS, manage products and inventory, update order statuses, view sales activity, and invite/approve sales staff. System health, developer specifications, and admin-role provisioning remain System Admin-only.
- Find items by name, SKU, or barcode; select size and color.
- Build a sale, attach a customer when known, accept cash/card/Mobile Money, and record cash received/change.
- Complete the sale once, then immediately reduce the correct variant's available stock.
- Search online and in-store orders and update fulfillment status.
- See inventory and low-stock items; support stock counts and adjustments with an audit trail.

### Later retail capabilities

Purchase orders and receiving, refunds/returns, split payments, customer purchase history, discounts, and multiple outlets are later milestones. Keep the first release focused on a reliable single-store checkout and shared inventory.

## Target architecture

```text
Customer website ─┐
                  ├── Shared API ── Supabase Postgres + Auth + Realtime + Storage
Staff POS ────────┘                      ├── products and variants
                                         ├── orders and order items
                                         └── inventory movements/reservations
```

Use one repository with three independently buildable applications and a shared contract package:

- `apps/storefront` — customer-facing website.
- `apps/pos` — staff-only POS and operations screens.
- `apps/api` — Express API, authentication, payments, and retail rules.
- `packages/contracts` — shared request/response and domain types.
- `supabase/migrations` — versioned schema and policy changes.

The browser apps must never use a service-role credential. All privileged writes go through the API or narrowly scoped database functions. Role checks must be enforced on the server, with UI checks used only for navigation and presentation.

## Core data model direction

The existing schema is the compatibility baseline: `products`, `orders`, `order_items`, `inventory_movements`, `profiles`, and `activities` already exist. The clean model should add sellable `product_variants` (size, color, SKU, barcode, price override, active state, and stock) so stock is accurate per size/color. Order items should reference the sold variant and preserve a snapshot of its name, options, SKU, and price.

Keep inventory changes append-only in `inventory_movements`. A sale, return, receiving event, or stock adjustment records a reason, quantity change, actor, and related order or purchase order. Do not let either browser directly edit stock.

## Order and inventory rules

- POS orders commit stock and paid status in one database transaction after the cashier completes payment recording.
- Online orders start pending and use an expiring inventory reservation while the customer completes Paystack checkout.
- Verified provider events determine whether an online payment succeeded. A browser redirect alone never marks an order paid.
- Expired or failed online checkout releases its reservation. Repeated callbacks and webhook deliveries are idempotent.
- The server calculates all prices, tax, delivery, discounts, and totals. The browser submits product/variant IDs and quantities only.
- Every successful stock change writes an inventory movement in the same transaction.

## Delivery sequence

1. **Foundation:** approve this workflow and data model; preserve existing tables and live data.
2. **API and schema:** create the new app/package structure, add backward-compatible migrations, and implement catalog, inventory, authentication, and order APIs.
3. **Staff POS:** build the register workflow first, including variants, barcode/SKU search, payment recording, receipts, order lookup, and shared stock updates.
4. **Customer website:** build catalog, cart, Paystack checkout, and order confirmation against the same API.
5. **Operations:** add receiving, stock counts, returns/refunds, and reporting after core flows work.
6. **Cutover:** import and reconcile existing products and profiles, test both channels against the same inventory, then switch the deployment while keeping rollback available.

## Compatibility and migration guardrails

- No migration drops or renames an existing table in the initial rebuild.
- Existing product IDs and order history remain readable during the transition.
- Reconcile each legacy product's aggregate stock into variants before enabling variant-level sales; do not guess sizes/colors for stock that cannot be identified.
- Keep the existing app deployable until the replacement has passed customer checkout, POS sale, concurrent stock, payment callback, and role-access checks.
- Treat the current migration files as repository history; review the connected Supabase project's applied migration history before applying new schema changes.

## First release acceptance criteria

- An online sale and a POS sale for the same variant cannot oversell its stock.
- A POS order appears in the shared order list and its sale reduces storefront availability.
- Failed or abandoned online checkout does not permanently consume stock.
- Only verified payment events mark online orders paid.
- A customer cannot access POS screens or staff data by changing a URL or API request.
- A staff member cannot change products or orders beyond their assigned role.
- Storefront and POS can be built and deployed independently while targeting the same API.
