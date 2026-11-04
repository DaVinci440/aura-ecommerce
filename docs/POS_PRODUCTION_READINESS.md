# Aura POS production readiness

Aura POS is a desktop shell around the existing POS app. It uses a local SQLite database for the offline catalog, queued sales, register state, and offline PIN data. Successful sync sends sales to the shared API and Supabase database, where stock is checked and deducted.

## What the app now protects

- Offline cash sales carry a server signed price snapshot. The API rejects edited or mismatched prices and the database records each accepted line at the saved price.
- A locally opened register has a stable ID. Reconnecting can retry the open request without creating another shift.
- An offline close is retained on the device until queued sales have synced. Sales marked for review keep the close pending for a manager.
- PIN verification is slowed with PBKDF2 and locks after five failed attempts for five minutes.
- SQLite setup is versioned so existing installs can upgrade without deleting their local queue.
- The release workflow rejects a localhost or non HTTPS API URL and rejects Supabase secret keys.
- Owners and system admins can turn barcode lookup and cash register tracking on or off in **Owner Operations/System Administration → POS settings**. Register tracking stays on by default for existing stores; barcode lookup starts off. Barcode values are optional per product, and a keyboard scanner can enter the code in the product search box.

## Before issuing installers

1. Deploy the API to a public HTTPS origin and configure the Supabase URL and publishable key in the build workflow inputs.
2. Build Windows and macOS installers from the release workflow. The current macOS artifact is unsigned; sign and notarize it with the organization’s Apple Developer credentials before distributing it broadly.
3. Keep the Supabase service-role key only on the API server. The desktop app must receive only the publishable key.
   Set `POS_OFFLINE_PRICE_SIGNING_KEY` to a stable server-only secret if you expect to rotate the Supabase service-role key; otherwise the API uses the service-role key to sign offline catalog prices.
4. Pilot with one register and a small set of products. Confirm opening cash, cash sales, discounts, tax, change due, stock deduction, close variance, and sync after reconnect.
5. Verify scanner behavior, receipt printer output, cash drawer kick, and card terminal flow with the exact hardware models used by the shop. A USB scanner that types into the focused search field can work without a special driver; printer, drawer, and terminal integrations need model-specific validation.
6. Test these recovery cases before relying on the device for a full shift:
   - Internet drops before a sale, during a sale, and immediately after payment.
   - POS closes unexpectedly with queued sales; relaunch and confirm the queue remains.
   - Internet returns and sync is retried; verify one order and one stock deduction per sale.
   - Reconnection occurs after an offline register close; verify order sync precedes cash reconciliation.
   - A product’s price or stock changes while the POS is offline; verify the saved price is retained and insufficient stock is sent to review.
   - PIN reaches lockout and becomes available again after five minutes.
   - An offline sale cannot be synced by another staff account.

## Limits to account for

- Offline operation is device-local. Other terminals and the website cannot see pending sales until sync completes.
- Stock is checked when a queued sale reaches the server. If inventory has since been consumed elsewhere, that sale moves to review instead of silently overselling.
- The initial offline payment path is cash. Card and mobile-money terminals need a provider and device integration that supports reliable transaction status and recovery.
- PIN lockout is local to the device. Keep the desktop account and operating-system login protected, and do not treat an offline PIN as an online password.
- The database file is stored locally. Back up the device and define a process for replacement or disk failure; an unsynced queue cannot be recovered from the server.
