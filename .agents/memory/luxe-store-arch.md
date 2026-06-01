---
name: Luxe Store Architecture
description: Key non-obvious decisions and gotchas for the Luxe e-commerce project
---

## Generated API hooks already include /api prefix
Do NOT call `setBaseUrl("/api")` — the Orval-generated hooks already embed `/api` in their paths. Calling setBaseUrl would produce `/api/api/...` double prefix.

**Why:** The OpenAPI spec defines paths as `/api/products`, etc. Orval bakes those verbatim into the hook fetch calls.

**How to apply:** Token injection uses `setAuthTokenGetter`, not `setBaseUrl`. App.tsx has a `TokenInjector` component that calls `setAuthTokenGetter(() => token ?? null)`.

## Decimal/numeric DB columns returned as strings
Drizzle ORM + pg driver returns `numeric` columns (price, total, etc.) as JavaScript strings, not numbers.

**Why:** JS floats can't represent arbitrary precision decimals; pg driver stays safe.

**How to apply:** Always `parseFloat(row.price as unknown as string)` in route handlers. For SQL comparisons, use `` sql`${col} >= ${val}` `` instead of `gte(col, val)` to avoid TS overload errors. For inserts, use `` sql`${value.toFixed(2)}` ``.

## typecheck:libs must run before api-server typecheck after schema changes
If you add new tables to `lib/db/src/schema/`, the `@workspace/db` composite lib must be rebuilt (`pnpm run typecheck:libs`) before `@workspace/api-server` can see the new exports.

**Why:** TypeScript project references rely on emitted `.d.ts` files from composite libs.

**How to apply:** After any schema change, run `pnpm run typecheck:libs` first, then `pnpm --filter @workspace/api-server run typecheck`.

## Express 5 wildcard syntax
Use `/{*splat}` not `*` for catch-all routes in Express 5.

## Auth: JWT in localStorage
Custom HMAC-SHA256 JWT stored as `luxe_token` + `luxe_user` in localStorage. `setAuthTokenGetter` called from `TokenInjector` component in App.tsx.

## Port assignments
- API server: port 8080, proxy path `/api`
- Luxe store (Vite): port 21248, proxy path `/`
