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

## Online card and Mobile Money checkout

Online checkout uses Paystack hosted checkout for GHS card or Mobile Money transactions. Set `PAYSTACK_SECRET_KEY` and `APP_URL` in the server environment; use a Paystack test key for test payments and a live key only after the merchant account is enabled for settlement. Configure the Paystack webhook URL as `https://<APP_URL>/api/store/payments/paystack/webhook`. The server verifies the callback against Paystack's transaction verification endpoint and checks the order, currency, and amount before marking it paid. Do not collect or store card numbers or Mobile Money PINs in Aura.

POS payment recording remains an in-person workflow and does not charge through Paystack.
