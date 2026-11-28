# CookShare — Modular Security & Hybrid Auth Documentation

**Parent Index:** [flowcharts.md](../flowcharts/flowcharts.md) · [security.md (Hub)](../flowcharts/security.md)  
**Related Docs:** [API.md](../API.md) · [SPEC.md](../SPEC.md)

> [!NOTE]
> CookShare implements a **Hybrid Authentication architecture**: short-lived **15-minute stateless JWT Access Tokens** held strictly in Pinia memory (`useAuthStore`) paired with **7-day stateful opaque Refresh Tokens** hashed with SHA-256 in PostgreSQL (`refresh_tokens`) and stored in an `HttpOnly`, `SameSite=Strict` cookie. `GET /api/v1/auth/me` remains **stateless** by reading verified JWT claims directly from `req.user`.

---

## Documentation Modules

| Module | Topic | Focus |
| :--- | :--- | :--- |
| [comparison.md](./comparison.md) | **Stateless vs Hybrid Auth** | Before/after security comparison, cookie scoping (`Path=/api/v1/auth`), `COOKIE_SECURE`, and trade-offs |
| [request-pipeline.md](./request-pipeline.md) | **Request Security Pipeline** | Middleware, route policies, guards, validation pipes, response envelope, and exception masking |
| [token-rotation.md](./token-rotation.md) | **Token Rotation & Reuse Detection** | `RefreshTokenModel`, `AuthController`, `AuthService` (`register`, `login`, `refresh`, `logout`, `getMe`) |
| [frontend-client.md](./frontend-client.md) | **Frontend Client & Sequence** | `useAuthStore` (Pinia RAM), `api.ts` single-flight `401` interceptor, and end-to-end sequence |

---

## Implemented Code Map

- **Database Model & Repository:**
  - `backend/src/resources/database/models/refresh-token.model.ts` (`RefreshTokenModel`)
  - `backend/src/resources/database/models/user.model.ts` (`UserModel` `@HasMany`)
  - `backend/src/repositories/refresh-tokens.repository.ts` (`RefreshTokensRepository`)
- **Backend Auth & Config:**
  - `backend/src/config/jwt.config.ts` (`jwtConfig` — `15m` access TTL, `7d` refresh TTL, `cookieSecure`)
  - `backend/src/services/auth.service.ts` (`AuthService` — `register`, `login`, `refresh`, `logout`, `getMe`)
  - `backend/src/resources/r5-auth/controllers/auth.controller.ts` (`AuthController`)
  - `backend/src/resources/r5-auth/auth.routes.ts` (`AUTH_ROUTE_POLICIES`, `REFRESH_COOKIE_PATH`)
  - `backend/src/main.ts` (`cookieParser()`, `enableCors({ credentials: true })`)
- **Backend Request Pipeline:**
  - `backend/src/common/middleware/authentication.middleware.ts` (`AuthenticationMiddleware`)
  - `backend/src/common/middleware/route-authorization.middleware.ts` (`RouteAuthorizationMiddleware`)
  - `backend/src/common/guards/jwt-auth.guard.ts` (`JwtAuthGuard`)
  - `backend/src/common/guards/roles.guard.ts` (`RolesGuard`)
  - `backend/src/common/pipes/validation.pipe.ts` (`AppValidationPipe`)
  - `backend/src/services/shared-data.service.ts` (`SharedDataService`)
- **Frontend Pinia + Axios Client:**
  - `frontend/src/stores/auth.ts` (`useAuthStore` — reactive memory only, zero `localStorage`)
  - `frontend/src/api/api.ts` (`api`, `authClient`, single-flight `401` refresh interceptor)
