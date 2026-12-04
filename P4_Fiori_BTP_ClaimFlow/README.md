# Project 4 – ClaimFlow: Expense Claim Review, SAP Fiori on SAP BTP

Employees create itemised expense claims and submit them. Reviewers approve them or reject them with a
reason. The CAP backend enforces the expense policy, ownership and the **four-eyes principle**. The SAPUI5
freestyle app has KPI tiles and donut, bar and column charts. On SAP BTP it runs behind an application
router with XSUAA and SAP HANA Cloud.

![ClaimFlow running on SAP BTP](../screenshots/p4/p4-home-on-btp.png)

## Architecture

Browser (SAPUI5, `app/claimflow/webapp`) → Application Router (`.deploy/app-router`, XSUAA login, CSRF) →
CAP service `/odata/v4/claims` (`srv/`) → SQLite locally / SAP HANA Cloud HDI container on BTP (`db/`).

| Layer | Files |
|---|---|
| Frontend | `webapp/view/*.view.xml`, `webapp/controller/*.js`, `webapp/model/api.js`, `webapp/lib/minicharts.js` |
| Middleware | `server.js` (request logging), `.deploy/app-router/xs-app.json` (routes, auth, CSRF) |
| Backend | `srv/claim-service.cds` (API contract), `srv/claim-service.js` (rules, ownership, actions), `srv/rules.js` (policy) |
| Data | `db/schema.cds`, sample data `db/data/*.csv` |
| Deployment | `mta.yaml`, `xs-security.json` (roles Employee and Reviewer), `package.json` (`[production]` profile) |

## Business rules

- Amount > 0 and ≤ 5,000 EUR per item; meals ≤ 60 EUR; date not in the future and ≤ 90 days old
- Claims above 1,000 EUR need a justification
- Employees see only their own claims; reviewers see all
- Nobody can approve their own claim (four-eyes principle, HTTP 403)
- Rejections need a reason

![Validation: meal limit](../screenshots/p4/p4-error-meal-limit.png)
![Approved claim](../screenshots/p4/p4-claim-approved.png)

## Run locally

```bash
npm install
npm run db:setup     # creates db/claimflow.sqlite once
cds watch            # http://localhost:4004/claimflow/webapp/index.html
npm test             # 8 rule tests + 10 API tests
```

Local test users (mocked authentication, local only): `alice` and `dave` (Employee), `bob` (Reviewer),
`carol` (both roles); the password equals the user name. Manual API calls: `requests.http`.

## Deploy to SAP BTP (Cloud Foundry)

Prerequisites: Cloud Foundry space, SAP HANA Cloud instance mapped to the space, entitlements
`hana/hdi-shared` and `xsuaa/application`.

```bash
npm install
npm run build:ui
npx cds build --production
mbt build -t mta_archives
cf login --sso
cf deploy mta_archives/claimflow_1.0.0.mtar
```

Then assign the role collections **ClaimFlow Employee** and/or **ClaimFlow Reviewer** in the BTP cockpit
(*Security → Role Collections*).

![MTA deployed to Cloud Foundry](../screenshots/p4/p4-cf-deploy-done.png)
![Role collections in the BTP cockpit](../screenshots/p4/p4-btp-role-collections.png)

More screenshots: [`screenshots/p4`](../screenshots/p4)
