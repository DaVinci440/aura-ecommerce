# Aura E-Commerce Role and Monitoring Update

## 1. Owner access

- Owner accounts are restricted to the Sales Activity Monitoring dashboard.
- The Owner cannot open the System Administration dashboard.
- The Owner cannot access system specifications, wireframes, API documentation, database schemas, developer tools, account provisioning, or pending-account approval.
- The `/api/specs` endpoints are System Administrator only.
- Administrative account creation and pending-account management are System Administrator only.
- The Owner's activity endpoint is server-enforced to return sales-person activity only.

## 2. System Administrator

- The System Administrator role is the only role permitted to access the administration portal and engineering specifications.
- Activity monitoring includes role filtering and manual refresh.
- System monitoring includes API status, database status, memory, uptime, registered users, audit events, pending approvals, database latency, Gemini configuration status, and the latest audited activity.
- System health refreshes automatically every 30 seconds.
- Authenticated write requests are audited for operational investigation.

## 3. Ohemaaba Assistant

- The previous chatbot experience has been replaced with the Ohemaaba Shopping Assistant experience.
- The assistant uses live catalog context, customer order context, and optional Google Search grounding for current fashion information.
- Added quick prompts for shopping and order tracking.
- Added live available-product recommendations in the assistant with direct Add to Cart actions.
- Added minimize, close, clear-chat, loading, and source-display controls.

## 4. Important local setup note

Run `npm install` in the project directory before running TypeScript or the application. The provided archive does not include `node_modules` because dependency binaries are platform-specific.
