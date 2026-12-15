# CRM AI APIs ko Postman mein test karna

Is folder mein importable Postman collection, environment aur collection regenerate karne wala script hai. Collection backend ke Express routes se bani hai. Ismein auth, customer CRM, CRM operations, sales employee, sales manager, business admin aur business owner ke folders hain.

## Files

- `CRM_AI_Postman_Collection.json` — Postman requests.
- `CRM_AI_Postman_Environment.json` — base URL, login credentials, token aur IDs ke variables.
- `generate_collection.cjs` — backend routes badalne par collection dobara banane ka script.

## 1. Backend ko chalao

1. `backend/.env.example` ko copy karke `backend/.env` banao.
2. `MONGO_URI` mein apna MongoDB connection string, `JWT_SECRET` mein random secret, aur `CLIENT_URL` mein frontend origin set karo. Backend Postman calls ke liye `CLIENT_URL` zaroori nahi hota.
3. Project root se `cd backend`, phir `npm install`, phir `npm run dev` chalao. Default server `http://localhost:5000` par sunta hai.
4. Browser/Postman mein `GET http://localhost:5000/health` se server check karo. API base URL `http://localhost:5000/api/v1` hai.

> Agar local MongoDB credentials ya network allowlist theek nahi hai, `/health` chal sakta hai par API request DB middleware par `503` de sakti hai. Pehle Mongo connection sahi karo.

## 2. Postman mein import

1. Postman → **Import** → `CRM_AI_Postman_Collection.json` select karo.
2. Phir **Import** → `CRM_AI_Postman_Environment.json` select karo.
3. Upar environment dropdown se **CRM AI - Local API** choose karo.
4. Environment mein `baseUrl` ko apne backend URL par set karo. Local default `http://localhost:5000/api/v1` hai. Vercel test karte waqt apna deployed backend URL do, jaise `https://<deployment-domain>/api/v1`.

## 3. Pehla account / tenant setup

### Nayi company Owner account ke saath (recommended test path)

1. `Authentication → POST /auth/register-sales` kholo.
2. Body mein `role` ko `Owner` rakho, `companyName` aur ek unique `companyMasterKey` do. Is registration mein Owner tenant bhi create karta hai.
3. Send karo. Success response ka token collection automatically environment ke `token` mein save karega. `tenantId` / `userId` bhi auto-save hote hain.
4. Environment mein `companyMasterKey` ko wahi key set karo. Owner token ke saath `Business Owner → GET /business-owner/dashboard` try karo.

`register-sales` body mein `role` badalne ke examples:

```json
{
  "name": "Aarav Owner",
  "email": "owner@example.com",
  "password": "ChangeMe123!",
  "role": "Owner",
  "companyName": "Acme Demo Pvt Ltd",
  "companyMasterKey": "ACME-DEMO-2026",
  "gstin": "27ABCDE1234F1Z5",
  "industry": "Technology",
  "mobile": "9876500000"
}
```

`register-sales` se `Sales Executive` banane par account `Pending` hota hai; pehle manager/admin se approve karna hoga. `Sales Manager`/`Admin` role registration ke liye `managerSecretKey` bhi chahiye. Code mein agar `MANAGER_SECRET_KEY` env missing ho toh fallback secret `123456789` hai; local testing mein hi use karo, production deploy se pehle secret configure karo.

### Customer portal login

`Authentication → POST /auth/register-customer` se customer create karo, phir us response token se `CRM Operations → GET /crm/portal/dashboard` try karo. Is endpoint ke liye customer portal user chahiye. Note: current registration handler existing/default tenant select karta hai; agar multiple tenants hain toh customer test account galat tenant mein ja sakta hai.

## 4. Har role ke requests chalana

1. Sahi role ka user login karo: `Authentication → POST /auth/login`.
2. Environment ke `loginEmail`, `loginPassword`, `companyMasterKey` set karo; staff login mein company master key required hai.
3. Login request successful hone par token automatic `token` variable mein save ho jaata hai.
4. Ab us role ke folder ka request Send karo. Protected request `Bearer {{token}}` use karti hai.
5. Folder name role ka hint hai; backend authorization final authority hai. Route permission mismatch par `401` (token nahi/invalid), `403` (role/account/permission), `400` (body validation), `404` (ID nahi mila), `409` (duplicate/state conflict), ya database/config issue par `503` mil sakta hai.

Login JSON:

```json
{
  "email": "owner@example.com",
  "password": "ChangeMe123!",
  "companyMasterKey": "ACME-DEMO-2026"
}
```

Owner/Business Owner/Super Admin aur customer portal roles login mein company key ke bina bhi ho sakte hain; staff roles ke liye key dena hota hai.

## 5. IDs ko request mein kaise dena hai

Path placeholders jaise `{{customerId}}`, `{{leadId}}`, `{{projectId}}` example variables hain; unko pehle successful create/dashboard response se copy karke environment mein save karo. Auto-save abhi auth response ke `token`, `tenantId`, `userId`, `customerId` tak hi configured hai. Baaki resource IDs response ke `data._id` se manually environment mein bharne honge.

Har write request ek real record create/update/delete kar sakti hai. `DELETE`, payment verification, password change, data seeding/clear-demo, aur account status changes ko sirf disposable test tenant par chalao. Test emails mein `+postman` alias ya har run alag email use karo; collection `runId` variable add karta hai.

## 6. Request bodies aur API coverage

Write requests mein JSON example bodies diye hain. Inmein IDs (`{{customerId}}`, etc.) aur dates sample hain—apne response IDs aur future dates se replace karo. Kuch endpoints model/controller ke hisaab se additional fields maangte hain; response mein validation message aaye toh endpoint controller ka required-field check dekho.

Collection route files se generate hoti hai. Routes update karne ke baad repository root mein run karo:

```powershell
node postman/generate_collection.cjs
```

`GET /api/v1/crm/companies` public route hai. `GET /api/v1/auth/account-status` public hai aur `email` query parameter leta hai. Baaki protected requests mein Bearer token auto included hai.
