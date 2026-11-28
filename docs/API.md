# CookShare — 4-Role Backend API & Request Lifecycle Documentation

**Architecture Stack:** NestJS 11 · Sequelize (`@nestjs/sequelize` + `sequelize-typescript`) · PostgreSQL · JWT (`@nestjs/jwt`) · `class-validator`  
**Base Version Prefix:** `/api/v1` (configured in `backend/src/resources/resource.routes.ts`)

---

## 1. 4-Role Security & Routing Architecture

Routes are mounted via `src/app.routes.ts` -> `src/resources/resource.routes.ts` under `/api/v1` across four isolated role tiers, and validated upfront by `AuthenticationMiddleware` + `RouteAuthorizationMiddleware` (`src/common/middleware/route-rules.ts`):

| Tier | Folder | Route Prefix | Required Auth (`Middleware`) | Allowed Roles (`Routes` & `@Roles`) | Responsibilities |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Public** | `r4-public` | `/api/v1/public/*` (+ `/`, `/health`) | Optional JWT (`401` if invalid token sent) | Guest & All | Browse published recipes, categories, tags, chef profiles, public reviews |
| **Auth** | `r5-auth` | `/api/v1/auth/*` | Public on `/login`, `/register`, `/refresh`, `/logout`; Required JWT on `/me` | Guest on public auth endpoints; All auth roles on `/me` | Register `USER`, login (`15m` JWT + `7d` `HttpOnly` refresh cookie), rotate/revoke refresh tokens, read `/me` |
| **User (Auth User)** | `r3-user` | `/api/v1/user/*` | Required (`401` without JWT) | `USER`, `MEMBER`, `ADMIN` | View/edit own profile, bookmark favorites, follow chefs, rate/review recipes, report recipes |
| **Member** | `r2-member` | `/api/v1/member/*` | Required (`401` without JWT) | `MEMBER`, `ADMIN` (`403` for `USER`) | Create, list own, update, and delete authored recipes (with ingredients, steps, tags) |
| **Admin** | `r1-admin` | `/api/v1/admin/*` | Required (`401` without JWT) | `ADMIN` (`403` for `USER`/`MEMBER`) | Manage user roles, master categories/tags, hide/restore/edit/delete any recipe, moderate reports, delete reviews |

### Shared Layers
- **Shared Services (`src/services/`):** `SharedDataService` + `AuthService`, `UsersService`, `CategoriesService`, `TagsService`, `RecipesService`, `ReviewsService`, `FavoritesService`, `FollowsService`, `ReportsService` exported globally from `ServicesModule`.
- **Shared Repositories (`src/repositories/`):** `BaseRepository` + all 8 Sequelize repositories (`UsersRepository`, `CategoriesRepository`, `TagsRepository`, `RecipesRepository`, `ReviewsRepository`, `FavoritesRepository`, `FollowsRepository`, `ReportsRepository`) exported globally from `RepositoriesModule`.
- **Shared DTOs (`src/common/dto/`):** Consolidated `class-validator` DTOs validated by `AppValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`) + `ParseUuidPipe`.
- **Unified Response & Exception Pipeline:** `GlobalExceptionFilter` (`Filter Exception Error`) + `ResponseStructureInterceptor` (`Interceptor (Response Structure)`) sharing `src/common/helper/response-structure.helper.ts`.

---

## 2. Endpoints Reference

### Health & Root
| Method | Path | Role Tier | Success | Errors | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/` | Public | `200` | — | Root welcome message |
| `GET` | `/health` | Public | `200` | — | Service health check |

### R5 · Auth (`/api/v1/auth/*`)
| Method | Path | Access | Body / Cookie | Success | Errors | Description |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Body `{ name, email, password }` | `201` | `400`, `409` | Register new `USER`, set `HttpOnly` `refresh_token` cookie, return `{ accessToken, user }` |
| `POST` | `/api/v1/auth/login` | Public | Body `{ email, password }` | `200` | `400`, `401` | Authenticate, set `HttpOnly` `refresh_token` cookie (`7d`), return `15m` `{ accessToken, user }` |
| `POST` | `/api/v1/auth/refresh` | Public | Cookie `refresh_token` | `200` | `401` | Rotate hashed refresh token (or revoke all on reuse/expiry) & return fresh `15m` `{ accessToken, user }` |
| `POST` | `/api/v1/auth/logout` | Public | Cookie `refresh_token` | `200` | — | Revoke token in PostgreSQL (`revoked: true`) & clear `refresh_token` cookie |
| `GET` | `/api/v1/auth/me` | `USER`, `MEMBER`, `ADMIN` | Bearer JWT | `200` | `401` | Return stateless authenticated session claims from verified JWT |

### R4 · Public (`/api/v1/public/*`)
| Method | Path | Body / Query | Success | Errors | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/public/recipes` | `?q=&categoryId=&tagId=&difficulty=&sort=&page=&limit=` | `200` | `400` | Paginated search/filter (`PUBLISHED` unless Admin JWT) |
| `GET` | `/api/v1/public/recipes/:id` | UUID `id` | `200` | `400`, `404` | Full recipe breakdown with ingredients, ordered steps, tags |
| `GET` | `/api/v1/public/recipes/:id/reviews` | UUID `id` | `200` | `400`, `404` | Public reviews & average rating |
| `GET` | `/api/v1/public/categories` | — | `200` | — | List all categories |
| `GET` | `/api/v1/public/categories/:id` | UUID `id` | `200` | `400`, `404` | Get category by ID |
| `GET` | `/api/v1/public/tags` | — | `200` | — | List all dietary tags |
| `GET` | `/api/v1/public/tags/:id` | UUID `id` | `200` | `400`, `404` | Get tag by ID |
| `GET` | `/api/v1/public/chefs/:id` | UUID `id` | `200` | `400`, `404` | Public chef profile & counts |
| `GET` | `/api/v1/public/chefs/:id/followers` | UUID `id` | `200` | `400`, `404` | Chef followers list |
| `GET` | `/api/v1/public/chefs/:id/following` | UUID `id` | `200` | `400`, `404` | Chef following list |

### R3 · Auth User (`/api/v1/user/*` — `USER`, `MEMBER`, `ADMIN`)
| Method | Path | Body | Success | Errors | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/user/me` | — | `200` | `401` | Get authenticated user profile |
| `PATCH` | `/api/v1/user/me` | `{ name }` | `200` | `400`, `401` | Update own display name |
| `GET` | `/api/v1/user/favorites` | — | `200` | `401` | List current user's saved recipes |
| `POST` | `/api/v1/user/recipes/:id/favorite` | — | `200` | `400`, `401`, `404` | Toggle favorite bookmark |
| `DELETE` | `/api/v1/user/recipes/:id/favorite` | — | `200` | `400`, `401`, `404` | Remove favorite bookmark |
| `POST` | `/api/v1/user/recipes/:id/reviews` | `{ rating (1..5), comment? }` | `201` | `400`, `401`, `404` | Upsert review (1 per user per recipe) |
| `POST` | `/api/v1/user/chefs/:id/follow` | — | `200` | `400`, `401`, `404` | Toggle follow chef (self-follow blocked `400`) |
| `POST` | `/api/v1/user/recipes/:id/report` | `{ reason, violationCategory? }` | `201` | `400`, `401`, `404` | Submit `PENDING` moderation report |

### R2 · Member (`/api/v1/member/*` — `MEMBER`, `ADMIN`)
| Method | Path | Body / Query | Success | Errors | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/member/recipes` | `?q=&page=&limit=...` | `200` | `401`, `403` | List recipes authored by current member |
| `POST` | `/api/v1/member/recipes` | `{ title, description?, cookingTimeMinutes, difficulty, imageUrl?, categoryId, ingredients[], steps[], tagIds? }` | `201` | `400`, `401`, `403` | Create recipe atomically in Sequelize transaction |
| `PATCH` | `/api/v1/member/recipes/:id` | Partial recipe payload | `200` | `400`, `401`, `403`, `404` | Edit own recipe (ownership enforced `403`) |
| `DELETE` | `/api/v1/member/recipes/:id` | — | `200` | `400`, `401`, `403`, `404` | Delete own recipe & cascade relations |

### R1 · Admin (`/api/v1/admin/*` — `ADMIN` only)
| Method | Path | Body / Query | Success | Errors | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/users` | `?q=&page=&limit=` | `200` | `401`, `403` | Paginated user list (without `passwordHash`) |
| `PATCH` | `/api/v1/admin/users/:id/role` | `{ role: "USER" \| "MEMBER" \| "ADMIN" }` | `200` | `400`, `401`, `403`, `404` | Update user role |
| `POST` | `/api/v1/admin/categories` | `{ name, description? }` | `201` | `400`, `401`, `403`, `409` | Create category |
| `PATCH` | `/api/v1/admin/categories/:id` | `{ name?, description? }` | `200` | `400`, `401`, `403`, `404`, `409` | Update category |
| `DELETE` | `/api/v1/admin/categories/:id` | — | `200` | `400`, `401`, `403`, `404` | Delete category |
| `POST` | `/api/v1/admin/tags` | `{ name }` | `201` | `400`, `401`, `403`, `409` | Create tag |
| `PATCH` | `/api/v1/admin/tags/:id` | `{ name }` | `200` | `400`, `401`, `403`, `404`, `409` | Update tag |
| `DELETE` | `/api/v1/admin/tags/:id` | — | `200` | `400`, `401`, `403`, `404` | Delete tag |
| `GET` | `/api/v1/admin/recipes` | `?q=&status=&page=&limit=...` | `200` | `401`, `403` | Browse all recipes (`PUBLISHED` & `HIDDEN`) |
| `GET` | `/api/v1/admin/recipes/:id` | UUID `id` | `200` | `400`, `401`, `403`, `404` | View any recipe including `HIDDEN` |
| `PATCH` | `/api/v1/admin/recipes/:id` | Partial recipe payload | `200` | `400`, `401`, `403`, `404` | Edit any user's recipe |
| `PATCH` | `/api/v1/admin/recipes/:id/status` | `{ status: "PUBLISHED" \| "HIDDEN" }` | `200` | `400`, `401`, `403`, `404` | Soft hide or restore recipe |
| `DELETE` | `/api/v1/admin/recipes/:id` | — | `200` | `400`, `401`, `403`, `404` | Delete any recipe |
| `DELETE` | `/api/v1/admin/reviews/:id` | — | `200` | `400`, `401`, `403`, `404` | Delete any inappropriate review |
| `GET` | `/api/v1/admin/moderation` | `?status=&page=&limit=` | `200` | `401`, `403` | Paginated moderation report queue |
| `PATCH` | `/api/v1/admin/moderation/:id` | `{ action: "HIDE_RECIPE" \| "DISMISS" }` | `200` | `400`, `401`, `403`, `404` | Resolve (`HIDE_RECIPE`) or dismiss report |
