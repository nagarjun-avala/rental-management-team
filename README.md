# HomeLedger admin console

Next.js (App Router) console for HomeLedger staff, built with **shadcn/ui** (new-york) on Tailwind v4 with the HomeLedger palette in light and dark. Its API is the `/admin` route module inside [`server/`](../server) (`server/src/modules/admin/`); there is no separate admin server. Part of the [HomeLedger repo](../README.md). Full plan, roles and API: [docs/admin.md](../docs/admin.md).

## Run it

Start the server first (see [server/README.md](../server/README.md)), then:

```bash
cp .env.example .env.local
npm install
npm run dev                   # http://localhost:3002
```

Seeded admins (password `password123`): `admin@homeledger.dev` (super admin), `trust@homeledger.dev` (trust and safety), `support@homeledger.dev` (support). Owner and tenant accounts can't sign in here, and admin accounts can't sign in to the owner or tenant apps.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Development server on port 3002 |
| `npm run build` | Production build |
| `npm start` | Serve the production build on port 3002 |
| `npm run typecheck` | `tsc --noEmit` |

## Environment

| Variable | Default | Notes |
|---|---|---|
| `SERVER_API_URL` | `http://localhost:4000` | Where the server is. Browser calls go to `/api/*` on this app and are rewritten to it, so the `hl_rt_admin` cookie stays first-party. |
| `NEXT_PUBLIC_TENANT_APP_URL` | `http://localhost:3000` | "View as tenant" links |
| `NEXT_PUBLIC_OWNER_APP_URL` | `http://localhost:3001` | Links to the owner app |

## Admins and roles

Admins are their own `admins` table (not `users`). Each admin has one role; permissions come from `ADMIN_ROLE_PERMISSIONS` in the contracts. The server enforces them on every request and the console hides what a role can't use.

| Role | Can |
|---|---|
| Super admin | Everything, including adding admins and changing roles |
| Trust and safety | Disable accounts, sign users out, moderate listings, read the audit log |
| Support | Look up users and listings, sign users out |
| Finance | Look up users and listings, read the audit log, payments and ledger: refunds, linking owner payout accounts, running billing |

Every admin write is recorded in an append-only audit log (a database trigger blocks updates and deletes). A trigger also keeps at least one active super admin.

## Docker

`Dockerfile` builds a small production image from Next.js standalone output (`NEXT_OUTPUT=standalone` is set only inside the Docker build, so Vercel and `npm start` are unchanged).

```bash
docker build -t homeledger-admin --build-arg SERVER_API_URL=http://server:4000 .
docker run -p 3002:3002 homeledger-admin
```

`next build` bakes in the `/api` proxy target and the `NEXT_PUBLIC_*` URLs, so pass them as build args: `SERVER_API_URL`, `NEXT_PUBLIC_TENANT_APP_URL`, `NEXT_PUBLIC_OWNER_APP_URL`, and optionally `GIT_COMMIT` for the version info. Rebuild the image when they change.

## Screens

| Route | Screen | Data |
|---|---|---|
| `/login` | Admin sign in | Real |
| `/` | Overview: accounts, live listings, leases, sign-ups, listings by city, recent admin actions | Real |
| `/users`, `/users/[id]` | Search and filter users; profile with properties, leases, devices, admin history; disable, re-enable, sign out everywhere | Real |
| `/listings` | All, reported, live and taken-down listings; review, take down (owner sees the reason), restore, dismiss reports | Real |
| `/team` | Admin team: add admins, change roles, disable (super admins only) | Real |
| `/audit` | Audit log with filters | Real |
| `/kyc` | KYC review: queue by status, private file links, duplicate flags, approve or reject (kyc.read / kyc.manage) | Real (stage 5) |
| `/disputes` | Disputes | Real (stage 3) |
| `/payments` | Payments (search, refund), owner payout accounts (link Razorpay Route account, suspend), ledger entries, live ledger checks and account balances, run billing now | Real (stage 2) |
| `/hometrust` | HomeTrust scores and appeals | Real (stage 4) |
| `/reviews` | Review moderation: reported, hidden, all; hide or show a comment, dismiss reports | Real (stage 5) |
| `/reports` | Reports: six reports with CSV runs, city performance, schedules (reports.read / reports.manage) | Real (stage 5) |

## Structure

```
app/
  (console)/         signed-in screens with the sidebar layout
  login/             sign in
  globals.css        Tailwind v4 + shadcn theme tokens (HomeLedger palette, .dark)
  layout.tsx, providers.tsx
components/
  ui/                shadcn/ui component sources
  app-sidebar.tsx, site-header.tsx, crumbs.tsx    console chrome
  common.tsx         page header, stat cards, badges, pager, empty/error states
  user-dialogs.tsx, listing-dialogs.tsx          disable / takedown / restore dialogs
  activity.tsx       admin history lists
  theme.tsx          light/dark toggle (localStorage `hl-admin-theme`)
contracts/           GENERATED copy of server/src/contracts (run scripts/sync-contracts.sh; don't edit)
hooks/use-mobile.ts
lib/                 api client, auth, queries, formatting, utils (cn)
components.json        shadcn/ui config (shared with tenant/ and owner/)
```

## UI: shadcn/ui

`components.json`, `lib/utils.ts` and the theme tokens in `globals.css` are the reference setup that `tenant/` and `owner/` copy. To add a component where `ui.shadcn.com` is blocked, fetch `raw.githubusercontent.com/shadcn-ui/ui/main/apps/v4/registry/new-york-v4/ui/<name>.tsx` into `components/ui/` and point its imports at `@/lib/utils` and `@/components/ui/*` (or run `npx shadcn add <name>` where it works).
