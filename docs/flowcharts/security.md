# CookShare — Hybrid Authentication & Security Flowcharts

**Parent Index:** [flowcharts.md](./flowcharts.md)  
**Modular Security Docs:** [docs/security/README.md](../security/README.md)  
**Related Docs:** [API.md](../API.md) · [SPEC.md](../SPEC.md)

> [!NOTE]
> Security documentation is organized modularly inside [docs/security/](../security/README.md). Each topic below has its own focused specification and Mermaid flowcharts.

---

## Security Modules Index

| Section | Document | Coverage |
| :--- | :--- | :--- |
| **1. Comparison** | [comparison.md](../security/comparison.md) | Previous Stateless JWT (`7d`) vs Hybrid Auth (`15m` Access + `7d` Refresh Cookie), path scoping (`/api/v1/auth`), `COOKIE_SECURE`, and evolution diagram |
| **2. Request Pipeline** | [request-pipeline.md](../security/request-pipeline.md) | `AuthenticationMiddleware`, `RouteAuthorizationMiddleware`, `JwtAuthGuard`, `RolesGuard`, `GuardsPassInterceptor`, `AppValidationPipe`, `GlobalExceptionFilter` |
| **3. Rotation & Reuse** | [token-rotation.md](../security/token-rotation.md) | `RefreshTokenModel`, `AuthController` (`login`, `refresh`, `logout`, `me`), `AuthService` SHA-256 hashing, transactional rotation, reuse family revocation, stateless `getMe` |
| **4. Frontend Client** | [frontend-client.md](../security/frontend-client.md) | Pinia RAM-only `useAuthStore`, Axios `api.ts` single-flight `401` refresh interceptor, and full-stack sequence diagram |

---

## High-Level Hybrid Auth Overview

```mermaid
flowchart LR
    Client["Vue 3 + Pinia RAM (accessToken) + HttpOnly Cookie (refresh_token)"]
    MW["Auth & RouteAuth Middleware -> JwtAuthGuard -> RolesGuard -> AppValidationPipe"]
    Svc["AuthService (15m JWT + SHA-256 7d Rotation + Stateless getMe)"]
    DB["PostgreSQL (users + refresh_tokens)"]

    Client -->|"Bearer JWT or HttpOnly Cookie"| MW
    MW -->|"Verified Request"| Svc
    Svc -->|"login / register / refresh / logout"| DB
    Svc -->|"getMe reads JWT claims directly"| Client
```
