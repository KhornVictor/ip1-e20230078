# AI Log

## 2026-11-16 · Home Screen, Modular UI Components & Proposal-Aligned Mock Data
Tool: Antigravity (Gemini)
Asked: Read `01_Project_Guideline.pdf`, `ProjectProposal.pdf`, `SPEC.md`, and `docs/wireframes/image.png`, then build normalized mock data in `frontend/src/assets/data/`, modular UI components in `frontend/src/components/ui/`, `HomeScreen.vue`, and the project documentation logs.
Kept: Relational TypeScript mock dataset (`frontend/src/assets/data/mockData.ts`) matching the 11 tables in `ProjectProposal.pdf`, reusable UI components (`AppButton`, `ButtonIcon`, `AppNavbar`, `AdminSidebar`, `BreadCrumbs`, `RecipeCard`, `RecipeDetail`, `RecipeFormModal`, `DataTable`), `CardLoginCard` `mode` reuse for Login and Register, and `HomeScreen.vue` covering Public, Member, and Admin wireframe flows from `docs/wireframes/image.png`.
Rejected: Duplicating separate page components per role or creating a separate registration card; omitted `passwordHash` from frontend mock user records and removed template non-null assertions in event handlers.
Checked by: Ran `npm run build` (`vue-tsc --build` + `vite build`), `npm run lint:oxlint`, and `npm run lint:eslint` in `frontend/`.

## 2026-11-16 · Hero Banner Redesign
Tool: Antigravity (Gemini)
Asked: Redesign the `HomeScreen.vue` hero section based on the provided rounded green-overlay photo banner reference with a pill CTA and frosted stat card.
Kept: Modular `frontend/src/components/ui/hero/HeroBanner.vue` component reusing `src/assets/bg.jpg`, sage/olive green gradient scrim, bottom-left headline/CTA, and bottom-right glass stat card wired to live `mockRecipes` and `mockUsers` counts.
Rejected: Hard-coding static numbers or duplicating hero markup directly inside `HomeScreen.vue`.
Checked by: Ran `npm run lint` and `npm run build` (`vue-tsc --build` + `vite build`) in `frontend/`.

## 2026-11-27 · Flowchart-Driven NestJS Backend API & 4-Role Pipeline
Tool: Antigravity (Gemini)
Asked: Read the API Request lifecycle flowchart images, split the backend into 4 roles (`Public`, `User`, `Member`, `Admin`) with route files (`app.routes.ts`, `resource.routes.ts`, `r1-admin`..`r4-public`), consolidate all services into `src/services/` and all repositories into `src/repositories/`, and enforce prefix-based auth/role middleware.
Kept: Centralized `src/services/` (`SharedDataService` + all domain services), centralized `src/repositories/` (`BaseRepository` + all Sequelize repositories), shared DTOs in `src/common/dto/`, 4 role modules (`r1-admin` `/api/v1/admin/*`, `r2-member` `/api/v1/member/*`, `r3-user` `/api/v1/user/*`, `r4-public` `/api/v1/public/*`) registered under `/api/v1` via `RouterModule` in `app.routes.ts` and `resource.routes.ts`, unified `ROUTE_POLICIES` enforced by `AuthenticationMiddleware` + `RouteAuthorizationMiddleware`, updated `.documentation/docs/API.md` & `backend/requests.http`, and 4-role Jest unit + Supertest e2e tests.
Rejected: Duplicating services/repositories inside each role folder or keeping scattered per-feature modules; avoided `any` return types in DTO transforms or e2e assertions, and used `bcryptjs` over native `bcrypt` to avoid Windows C++ build dependencies while keeping compatible bcrypt password hashes.
Checked by: Ran `tsc -p tsconfig.build.json --noEmit --incremental false` (0 errors), `eslint "{src,apps,libs,test}/**/*.ts"` (0 errors), `npm test`, and `npm run test:e2e` (in-memory repository overrides; live PostgreSQL run pending local `.env` credentials).
