# Aura — Modest & Stylish by Ohemaaba

Shared commerce platform for the customer website and the in-store POS.

The from-scratch rebuild plan is in [docs/REBUILD_BLUEPRINT.md](./docs/REBUILD_BLUEPRINT.md). It keeps the current system and Supabase data intact while the replacement is developed alongside it.

The replacement apps are under `apps/` and the shared API types are in `packages/contracts/`. Run all three together with `npm run dev:all` (Ctrl+C stops them). You can also start them separately with `npm run dev:storefront`, `npm run dev:pos`, and `npm run dev:api`. The POS includes a System Admin workspace for admin accounts; the existing `npm run dev`, `npm run dev:website`, and `npm run server` commands remain available during migration.

## Two customer and staff experiences

- **Customer website:** `website/` is its own React/Vite frontend. In production it is served at `/shop/`; run it during development with `npm run dev:website` (Vite port 5174).
- **Staff POS and operations:** `src/` is the staff frontend, including POS, sales, owner, and admin screens. Run it with `npm run dev` (Vite port 5173). Staff sign-in starts at `/auth`.
- **Shared backend:** both frontends call the same Express API (`npm run server`, port 3000) and Supabase project. Products and stock are shared; online and POS orders are stored together with a channel that identifies where each order came from. The server recalculates prices and validates stock.

For local development, start the backend and both frontends in separate terminals:

```sh
npm run server
npm run dev
npm run dev:website
```

Both Vite servers proxy `/api` requests to the backend. In production, `npm run build` builds both frontends; the server hosts the customer site under `/shop/` and the staff app at `/`.

## Desktop POS and offline sales

The POS can also run as a Windows or macOS desktop app. Install Rust (stable) and the platform build tools first, then install the POS dependencies and launch it:

```sh
npm install --no-package-lock
npm run dev:pos:desktop
```

For a local installer, run `npm run build:pos:desktop`. Set `VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_PUBLISHABLE_KEY` in the root `.env` before building. `VITE_API_BASE_URL` must point to the public HTTPS API origin; the publishable key is safe for the client, and the server secret must never be included. The packaged app connects to that shared API and Supabase project.

When online, staff can save a six-digit offline PIN from the POS sidebar. The app caches the catalog and register state locally, accepts sales during an outage, then syncs them when connectivity returns. Offline sales are device-local until they sync; sales that no longer match shared stock are flagged for review. Management screens and sales history require a connection. Each workstation keeps its own SQLite cache and queue.

The GitHub Actions workflow `.github/workflows/pos-desktop.yml` builds Windows MSI/NSIS installers and a macOS DMG when run manually. Enter the public API origin and Supabase publishable key in the workflow form; the Supabase project URL is already set. macOS distribution outside local testing also requires Apple code signing and notarization credentials.

### Host the API for installed POS apps

The desktop app must use a public API; `localhost:3000` only reaches the computer running the API. To deploy this repository's API on Render, create a new Blueprint from this repository and use [`render.yaml`](./render.yaml). In Render, set `SUPABASE_SERVICE_ROLE_KEY` to the server-only service-role key and `APP_URL` to the public storefront origin (for example, `https://your-store.example`). Add `PAYSTACK_SECRET_KEY` and `GEMINI_API_KEY` only if those server features are enabled. Never put the service-role key in the POS installer or a `VITE_` variable.

After Render finishes deploying, open `https://<your-render-service>.onrender.com/api/health` and confirm it returns the Aura API health response. Then run `.github/workflows/pos-desktop.yml` manually with the service's HTTPS origin as `api_base_url` and the project's Supabase publishable key. Install the resulting release; it will connect to the hosted API without requiring `npm run dev:api` on the workstation. Local development can continue using `npm run dev:all` and `http://localhost:3000`.

The staff frontend is a staff portal: unauthenticated visitors see staff sign-in, and customer accounts are sent to `/shop/`. Customer browsing, cart, and online checkout live in `website/` only.

## Supabase Auth setup

The server uses `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The browser must use the same project URL with its **publishable** API key in `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`; never put the service-role key in a `VITE_` variable.

1. Apply [`supabase/migrations/20261005180859_auth_profiles.sql`](./supabase/migrations/20261005180859_auth_profiles.sql) to the connected Supabase project.
2. Set the four Supabase environment variables in `.env` (see `.env.example`). Configure the app URL in Supabase Auth's redirect allow list. Configure email delivery before sending production account invitations or password recovery emails.
3. Existing records in `public.users` are not moved automatically. After applying the migration and configuring email delivery, run `npm run migrate-auth-users` once to create Supabase Auth invitations and matching profiles. Each invited user must accept the email and choose a new password. The script leaves the legacy table intact and can be rerun for accounts already migrated.
4. Existing app-generated TOTP secrets are not imported. Users must enroll a new factor in the profile's Security tab; sign-in then requires Supabase Auth's verified TOTP factor.

New customer registrations create a customer profile automatically. Privileged roles and account status are stored in `public.profiles` and can only be changed by the server. The browser uses Supabase Auth sessions and the publishable key; privileged account operations remain server-side.
