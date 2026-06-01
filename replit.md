# Luxe Store

A full-stack luxury e-commerce web app with a deep navy/gold aesthetic, customer storefront, and admin panel.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/luxe-store run dev` — run the storefront (port 21248)
- `pnpm run typecheck` — full typecheck across all packages (run `pnpm run typecheck:libs` first if schema changed)
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string, `SESSION_SECRET` — JWT signing secret

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 (port 8080, routes under `/api`)
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- Auth: Custom HMAC-SHA256 JWT stored in localStorage (`luxe_token` + `luxe_user`)
- API codegen: Orval (from OpenAPI spec → React Query hooks + Zod schemas)
- Frontend: React + Vite + Wouter routing + Tailwind CSS + shadcn/ui + Recharts
- Build: esbuild (CJS bundle for API)

## Where things live

- `lib/db/src/schema/` — all Drizzle schema tables (source of truth for DB shape)
- `lib/api-spec/` — OpenAPI spec (source of truth for API contract)
- `lib/api-client-react/` — generated React Query hooks
- `artifacts/api-server/src/routes/` — Express route handlers
- `artifacts/luxe-store/src/pages/` — React page components
- `artifacts/luxe-store/src/components/` — shared UI components (navbar, product-card, admin-layout)
- `artifacts/luxe-store/src/hooks/use-auth.tsx` — JWT auth hook (localStorage)
- `artifacts/luxe-store/src/index.css` — Luxe theme CSS vars (navy/gold dark mode)

## Architecture decisions

- **Contract-first API**: OpenAPI spec drives codegen; never edit generated files directly.
- **Custom JWT**: Uses HMAC-SHA256 (`lib/jwt.ts`). No external auth dependency. Secret from `SESSION_SECRET` env var.
- **Decimal columns as strings**: Drizzle returns `numeric` columns as strings — always `parseFloat()` in route handlers before sending to client.
- **No `setBaseUrl("/api")`**: Generated hooks already include `/api` prefix in their paths — calling `setBaseUrl` would produce `/api/api/...`.
- **SQL comparisons for numeric columns**: Use `` sql`${col} >= ${val}` `` instead of `gte(col, val)` for `numeric` columns to avoid TypeScript overload errors.

## Product

- **Storefront**: Home (hero + featured/bestselling + categories), Products (search/filter/sort), Product Detail (images, reviews, add to cart/wishlist), Cart, Wishlist, Orders, Profile
- **Admin panel**: Dashboard (charts), Products CRUD, Categories CRUD, Users, Orders management, Coupons CRUD
- **Auth**: Login / Sign Up / JWT-based session

## Seed data

- Admin: `admin@luxe.com` / `admin123`
- Customer: `customer@luxe.com` / `customer123`
- 5 categories, 13 products, 3 coupons (LUXE10, LUXE20, WELCOME)

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- After editing `lib/db/src/schema/`, run `pnpm run typecheck:libs` before typechecking api-server, or the new exports won't be visible.
- Express 5 wildcard route syntax: `/{*splat}` not `*`.
- `pg` module for seed scripts is at `lib/db/node_modules/pg`.
- `bcryptjs` is at `artifacts/api-server/node_modules/bcryptjs`.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
