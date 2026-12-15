# CRM Platform Control

An isolated React/Vite Super Admin console. The API stays in `backend` and exposes platform-only MVC routes under `/api/v1/platform-admin`.

## Local run

1. From this folder, copy `.env.example` to `.env.local`; it connects to the active CRM API by default. To use a local backend, set `VITE_API_BASE_URL=http://localhost:5000/api/v1` and start MongoDB/backend with the backend environment configuration.
2. Run `npm install`, then `npm run dev`. Vite uses port `5175` so the existing sales frontend can continue on its own port.
3. Sign in with the single account whose role is exactly `Super Admin`.

## Create the single platform administrator

For web setup, make a one-time key in PowerShell:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

Set the generated value as `PLATFORM_ADMIN_SETUP_KEY` in the backend environment only, and make sure one active organization exists. Restart the backend, open **Create account**, and enter that same key. The web setup closes automatically after the first Super Admin is created. Remove `PLATFORM_ADMIN_SETUP_KEY` from the backend environment after setup. Never place this key in `VITE_*` variables, Git, or a public message.

You can also use the backend-only CLI once from a trusted machine with a database connection. Set `PLATFORM_ADMIN_NAME`, `PLATFORM_ADMIN_EMAIL`, a unique `PLATFORM_ADMIN_PASSWORD` of at least 14 characters, and `PLATFORM_ADMIN_TENANT_ID` (an existing organization ObjectId) in that process environment, then run:

```sh
node src/scripts/createPlatformAdmin.js
```

The command refuses to overwrite an existing email or create a second Super Admin. Do not add credentials to Git or the frontend environment. The existing CRM seed's `Admin` role is not a platform `Super Admin`.

## Vercel

Create a separate Vercel project connected to this repository, set its Root Directory to `Super_Admin`, keep the Vite preset, and add `VITE_API_BASE_URL` with the deployed backend's `/api/v1` URL. Add the frontend domain to the backend `CLIENT_URL` allowlist, then deploy. Keep `JWT_SECRET` and database credentials only in backend environment variables.

## Data coverage

Dashboard totals, organization/user administration, plan-tier distribution, CRM customer invoices/payments, support tickets, platform audit events, and global display settings use existing MongoDB models. SaaS subscription pricing/renewals, gateway refunds, storage/API usage, platform approvals, and external service health are not modeled here, so the UI identifies them as unavailable or planned rather than inventing values.
