# Check 4 (+ Hybrid Auth, 227-Recipe Seed & Full-Stack 4-Role Integration)
Tag: check-4   Commit: <pending>

## Done (copy the checklist, tick what works)
- [x] Hybrid Auth implemented end-to-end: `15m` stateless JWT access tokens in Pinia RAM (`useAuthStore`), `7d` SHA-256 `HttpOnly` `SameSite=Strict` (`Path=/api/v1/auth`) refresh tokens in PostgreSQL (`RefreshTokenModel`, `RefreshTokensRepository`), rotation & reuse detection (`AuthService`, `AuthController`), and single-flight `401` interceptor (`frontend/src/api/api.ts`)
- [x] Security documentation refactored into modular `.documentation/docs/security/` (`README.md`, `comparison.md`, `request-pipeline.md`, `token-rotation.md`, `frontend-client.md`)
- [x] Catalog query fixed with `separate: true` collection includes in `RecipesRepository` (`findCatalog`, `findDetailById`), plus `[5XX]` structured diagnostics (`formatInternalErrorDetail`) in `GlobalExceptionFilter`
- [x] Expanded seed dataset to `227` recipes (`2774` total records across 11 JSON files) and rewrote `SeedService` to skip conflicting rows and insert only missing records transactionally
- [x] Frontend redesigned into layered architecture (`services/` -> `requests/` -> `hooks/` -> `pages/{public,user,member,admin,account}/` + `router/index.ts`) wired to live NestJS `/api/v1/{auth,public,user,member,admin}` endpoints
- [x] Polished UI & navigation architecture (`2026-11-28`–`2026-11-29`): `.documentation/docs/render/page.md` Mermaid render docs, modular `router/{auth,app}.routes.ts`, `AuthPage.vue` wired directly to `CardLoginCard.vue`, modern `AppFooter.vue`, `ExplorePage.vue` staggered/hover animations + collapsible Category Filters drawer (`showFilterDrawer`), and aligned `AppNavbar.vue` + `AdminSidebar.vue` shell (`AppShellLayout.vue`)
- [x] Verified latest build & static checks (`2026-11-30`): backend (`tsc --noEmit`, `eslint`, `npm test` 4 suites / 26 tests, `npm run test:e2e` 6 tests) and frontend (`vue-tsc`, `oxlint` 65 files, `eslint`, `vite build` 1880 modules; `vitest run` 8/9 passed)
- [x] `AI_LOG.md`, `CHECK.md`, and `DECISIONS.md` updated
- [ ] Update/remove obsolete `hides the navbar when scrolling down and reveals it when scrolling up` test in `frontend/src/__tests__/App.spec.ts:94` (now that `AppShellLayout.vue` keeps the navbar fixed) so `vitest run` returns `9/9`
- [ ] Run backend (`npm run seed` / `npm run start:dev`) and frontend (`npm run dev`) together against live PostgreSQL for manual end-to-end QA
- [ ] Small commits with meaningful messages, tag `check-4` pushed

## AI use this period (2-3 main AI_LOG entries)
- **2026-11-28 · Hybrid Auth Rotation, Catalog Query Fix, 5XX Logging & Conflict-Safe 227-Recipe Seeding**: Added `RefreshTokenModel` + rotation/reuse detection, split security docs into `.documentation/docs/security/`, fixed `RecipesRepository` includes + `[5XX]` error logging, expanded `recipe.json` to 227 recipes (`2774` total records), and made `SeedService` conflict-safe.
- **2026-11-28 · Render Architecture Docs, AuthPage Rewire, Modern Footer & Explore Animations**: Wrote Mermaid page-render docs (`.documentation/docs/render/page.md`), built `AppFooter.vue`, rewired `AuthPage.vue` to `CardLoginCard.vue`, modularized `router/{auth,app}.routes.ts`, and added staggered transitions across `ExplorePage.vue`, `HeroBanner.vue`, and `RecipeCard.vue`.
- **2026-11-29 · Collapsible Explore Filter Drawer & Always-Visible Navbar Shell**: Collapsed Tags and Difficulty/Sort/Status controls behind a Category-bar toggle menu with drawer animation (`showFilterDrawer`), separated public hero/footer from signed-in scrollable recipe exploration, and removed `@scroll` navbar hiding in `AppShellLayout.vue`.

## One decision I made and why
- Stored `15m` JWT access tokens strictly in Pinia memory paired with `7d` SHA-256 `HttpOnly` refresh cookies (`Path=/api/v1/auth`), layered the Vue client into `services/` -> `requests/` -> `hooks/` with modular route splits, and collapsed secondary Explore filters into an on-demand drawer while scoping card stagger delays only to `.recipe-grid-enter-active` so both security and UI responsiveness stay high.

## What I would show if asked to explain one thing
- Open `.documentation/docs/render/page.md` alongside `ExplorePage.vue` and `AppShellLayout.vue` to walk through how routes split via `auth.routes.ts` / `app.routes.ts`, how `hydrateAuthSessionOnce` + `api.ts` recover expired sessions on `401`, and how signed-in roles toggle the animated Filter drawer above an internally scrolling `.thin-scrollbar` recipe grid.

---

# Check 3 (+ Backend Persistence & Auth Pipeline)
Tag: check-3   Commit: <pending>

## Done (copy the checklist, tick what works)
- [x] `docs/API.md`: every endpoint documented with method, path, body, success status, error statuses, and flowchart request lifecycle
- [x] `backend/` implements the NestJS 11 flowchart pipeline (`AuthenticationMiddleware` -> `RouteAuthorizationMiddleware` -> `JwtAuthGuard` / `RolesGuard` + `GuardsPassInterceptor` -> `AppValidationPipe` / `ParseUuidPipe` + `class-validator` DTOs -> `SharedDataService` -> `BaseRepository` / Sequelize Repositories -> `GlobalExceptionFilter` & `ResponseStructureInterceptor`)
- [x] Split API into 4 role-scoped route modules (`r1-admin` `/api/v1/admin/*`, `r2-member` `/api/v1/member/*`, `r3-user` `/api/v1/user/*`, `r4-public` `/api/v1/public/*`) via `app.routes.ts` and `resource.routes.ts`, with centralized `src/services/`, `src/repositories/`, and `src/common/dto/`
- [x] Create, update, and query endpoints use DTO classes with `class-validator`, global `AppValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`), and `ParseUuidPipe`
- [x] Status codes match the API contract (`201` create, `200` ok/login, `400` validation/UUID/self-follow, `401` unauthenticated/bad token, `403` wrong role/non-owner, `404` unknown/hidden ID, `409` duplicate email/category/tag)
- [x] Auth & RBAC ready on backend (`bcryptjs` `passwordHash`, JWT signed with `JWT_SECRET`, `passwordHash` stripped in `SharedDataService`, `SeedService` seeding `USER`/`MEMBER`/`ADMIN` + `npm run seed`, `.env.example` complete)
- [x] `backend/requests.http` covers all endpoints across all 4 role prefixes including invalid/error cases
- [x] Backend verification passing: `tsc --noEmit`, `eslint` (0 errors), `npm test` (unit tests), and `npm run test:e2e` (e2e 4-role pipeline suite using in-memory repository overrides)
- [x] `AI_LOG.md` and `CHECK.md` updated
- [ ] Update `backend/.env` with local PostgreSQL credentials (`DB_PASSWORD`, `DB_DATABASE`), run `npm run seed` and `npm run start:dev` against live Postgres
- [ ] Connect `frontend/` (`src/api/axios.ts`, Pinia stores, router guards) to the NestJS API via `VITE_API_URL` (Check 4/5 integration)
- [ ] Small commits with meaningful messages, tag `check-3` pushed

## AI use this period (2-3 main AI_LOG entries)
- **2026-11-27 · Flowchart-Driven NestJS Backend API & 4-Role Pipeline**: Read `backend/src/common/interceptors/image.png` & `image copy.png`, built the full flowchart request pipeline, split routes into 4 role modules (`r1-admin`, `r2-member`, `r3-user`, `r4-public`) via `app.routes.ts`, centralized services in `src/services/` and repositories in `src/repositories/`, and verified with `tsc`, `eslint`, Jest unit tests, and Supertest e2e tests.

## One decision I made and why
- Kept `@nestjs/sequelize` + `sequelize-typescript` + PostgreSQL with centralized `src/repositories/` and `src/services/` (`SharedDataService`) and split controllers into `r1-admin` (`/api/v1/admin/*`), `r2-member` (`/api/v1/member/*`), `r3-user` (`/api/v1/user/*`), and `r4-public` (`/api/v1/public/*`) registered under `/api/v1` through `app.routes.ts` and `resource.routes.ts` so `AuthenticationMiddleware` and `RouteAuthorizationMiddleware` enforce role permissions uniformly by route prefix before Guards and Controllers run.

## What I would show if asked to explain one thing
- Trace a request to `POST /api/v1/member/recipes` or `GET /api/v1/admin/moderation` from `app.routes.ts` -> `resource.routes.ts` -> `admin.routes.ts` / `member.routes.ts`, through `AuthenticationMiddleware` (`401`), `RouteAuthorizationMiddleware` (`403` if `USER` hits `/api/v1/member/*` or `MEMBER` hits `/api/v1/admin/*`), `RolesGuard`, `AppValidationPipe` + DTO (`400`), `SharedDataService`, and centralized `src/services/` + `src/repositories/`.

---

# Check 1
Tag: check-1   Commit: <pending>

## Done (copy the checklist, tick what works)
- [x] `docs/SPEC.md`: 6–10 user stories with acceptance criteria, at least 2 roles (10 stories `US-01` to `US-10`; Guest, Member, Admin roles)
- [x] Wireframes for the main screens in `docs/wireframes/` (`image.png` and `Internet Programming.bmpr`)
- [x] `frontend/` builds cleanly with `npm run build` (`vue-tsc --build` + `vite build`) and passes `npm run lint`
- [x] First static screens built from the spec (`LoginScreen.vue`, `HomeScreen.vue`, modular `src/components/ui/*`, mock data in `src/assets/data/mockData.ts`)
- [x] `AI_LOG.md` and `DECISIONS.md` have real entries
- [ ] Small commits with meaningful messages, tag `check-1` pushed (not done yet because local changes still need to be committed in small chunks and tagged `check-1`)

## AI use this period (2-3 main AI_LOG entries)
- **2026-11-16 · Home Screen, Modular UI Components & Proposal-Aligned Mock Data**: Generated relational mock data in `frontend/src/assets/data/mockData.ts` from `ProjectProposal.pdf`, modular UI primitives in `frontend/src/components/ui/`, and `HomeScreen.vue` matching `docs/wireframes/image.png`, then verified with `vue-tsc`, `vite build`, `oxlint`, and `eslint`.

## One decision I made and why
- Kept mock data normalized by entity (`users`, `categories`, `recipes`, `ingredients`, `recipeSteps`, `tags`, `recipeTags`, `reviews`, `favorites`, `follows`, `recipeReports`) and composed `HomeScreen.vue` from reusable `src/components/ui/` components instead of hard-coding separate views per role. This avoids duplicated UI code and makes migrating to Pinia stores and the NestJS + Prisma API straightforward in Check 2–4.

## What I would show if asked to explain one thing
- Open `frontend/src/components/layout/HomeScreen.vue` and `frontend/src/assets/data/mockData.ts` to show how one reactive relational dataset drives Public discovery cards (`RecipeCard`), the detail view (`RecipeDetail` with ingredients, ordered steps, and reviews), and Admin moderation tables (`DataTable` + `AdminSidebar`) based on the active `role`.
