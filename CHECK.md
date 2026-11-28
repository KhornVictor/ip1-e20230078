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
