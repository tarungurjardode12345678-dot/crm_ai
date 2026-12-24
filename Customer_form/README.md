# Buildwise Customer Project Form

A small, standalone React form for collecting project enquiries. Successful submissions are saved as unassigned Website leads in the configured CRM tenant.

## Run locally

```bash
npm install
npm run dev
```

Set `VITE_API_BASE_URL` if the CRM API is not running at `http://localhost:5000/api/v1`. Set `VITE_PUBLIC_TENANT_SLUG` to the active company tenant slug (the local default is `xyz-company-92032`).

The form only shows its confirmation screen after the API confirms that the lead was saved.
