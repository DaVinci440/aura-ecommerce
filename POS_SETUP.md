# Aura Store + POS Integration

This version turns Aura into a shared online-store and physical-store POS system.

## Architecture

- Online storefront and physical POS use the same `products` table.
- Online checkout calls `POST /api/store/orders` with `channel: "online"`.
- Store POS calls the same endpoint with `channel: "pos"`.
- Supabase function `create_store_order` locks products, validates stock, creates the order and order items, deducts inventory, and records an inventory movement in one database transaction.
- Supabase Realtime is enabled for `products` and `orders`, so open storefront/POS sessions refresh when inventory changes.
- Sales, admin, and owner roles can use the POS. System specifications remain admin-only.

## First-time setup

1. Apply the new migration:
   `supabase/migrations/20261005230000_store_pos.sql`
2. Configure the values in `.env` using `.env.example` as the template.
3. Install dependencies with `npm install`.
4. Seed the existing demo catalog:
   `npm run seed-store`
5. Start the application:
   `npm run server`

The seed command is safe to rerun because it upserts products by product ID.

## Important security note

Never share `.env` or commit service-role credentials. The distributable source archive intentionally excludes the real `.env` and the `.git` directory.

## POS workflow

Sales staff open **Store POS**, search/select a product, add it to the sale, choose cash/mobile money/card, and complete the transaction. A completed POS sale immediately decreases central inventory. The online storefront reads the same inventory, so customers see the reduced stock rather than a separate POS inventory.

## Production payment note

The POS supports the transaction workflow and payment-method recording. Actual card/mobile-money gateway settlement still needs a provider integration and server-side webhook verification before production use.
