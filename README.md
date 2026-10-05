# aura-ecommerce

POS for Modest and Stylish

## Supabase Auth setup

The server uses `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. The browser must use the same project URL with its **publishable** API key in `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`; never put the service-role key in a `VITE_` variable.

1. Apply [`supabase/migrations/20261005180859_auth_profiles.sql`](./supabase/migrations/20261005180859_auth_profiles.sql) to the connected Supabase project.
2. Set the four Supabase environment variables in `.env` (see `.env.example`). Configure the app URL in Supabase Auth's redirect allow list. Configure email delivery before sending production account invitations or password recovery emails.
3. Existing records in `public.users` are not moved automatically. After applying the migration and configuring email delivery, run `npm run migrate-auth-users` once to create Supabase Auth invitations and matching profiles. Each invited user must accept the email and choose a new password. The script leaves the legacy table intact and can be rerun for accounts already migrated.
4. Existing app-generated TOTP secrets are not imported. Users must enroll a new factor in the profile's Security tab; sign-in then requires Supabase Auth's verified TOTP factor.

New customer registrations create a customer profile automatically. Privileged roles and account status are stored in `public.profiles` and can only be changed by the server. The browser uses Supabase Auth sessions and the publishable key; privileged account operations remain server-side.
