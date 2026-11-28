# 4. Frontend Pinia Memory Store & Axios 401 Interceptor

**Security Index:** [README.md](./README.md)  
**Previous:** [token-rotation.md](./token-rotation.md)

---

## Implementation Reference (Frontend Section 4)

### Pinia Auth Store (`frontend/src/stores/auth.ts`)
- Holds `accessToken` and `user` strictly inside reactive Pinia state (`ref<string | null>(null)`), **never** writing tokens to `localStorage` or `sessionStorage`.
- Exposes `setSession`, `setAccessToken`, `clearSession`, `login`, `register`, `fetchMe`, and `logout`.

### Axios Interceptor (`frontend/src/api/api.ts`)
- Configures both `api` (primary client) and `authClient` (dedicated interceptor-free client) with `withCredentials: true` so the browser transmits the `HttpOnly` `refresh_token` cookie cleanly on auth calls.
- Request interceptor skips attaching stale Bearer tokens on `/auth/login`, `/auth/register`, and `/auth/refresh` (since CookShare's `AuthenticationMiddleware` rejects malformed/expired tokens even on open routes).
- Response interceptor catches `401 Unauthorized` responses (guarding against `_retry` loops and `/auth/*` auth calls), coalesces concurrent failures through a single `activeRefreshPromise` calling `authClient.post('/auth/refresh')`, updates Pinia `useAuthStore`, and retries every queued request with the new `15m` token. If refresh fails, `authStore.clearSession()` wipes in-memory credentials.

---

## Full-Stack Sequence: Axios 401 Silent Refresh & Rotation

```mermaid
sequenceDiagram
    autonumber
    actor User as Vue 3 UI
    participant Pinia as useAuthStore (RAM)
    participant Axios as Axios Interceptor (api.ts)
    participant AuthCtrl as AuthController / Middleware
    participant AuthSvc as AuthService
    participant DB as PostgreSQL (users + refresh_tokens)

    User->>Pinia: Submit login credentials
    Pinia->>Axios: POST /api/v1/auth/login (withCredentials: true)
    Axios->>AuthCtrl: Forward credentials (no Bearer header)
    AuthCtrl->>AuthSvc: login(dto)
    AuthSvc->>DB: Verify bcrypt password + insert SHA-256 refresh token (7d)
    AuthSvc-->>AuthCtrl: 15m accessToken + rawRefreshToken + user
    AuthCtrl-->>Axios: 200 OK JSON + Set-Cookie refresh_token (HttpOnly, SameSite=Strict)
    Axios-->>Pinia: Save accessToken + user in RAM only

    Note over User,Pinia: 15 minutes pass -> Access Token expires (refresh cookie still valid)

    Pinia->>Axios: Parallel GET /api/v1/member/recipes & GET /api/v1/user/favorites
    Axios->>AuthCtrl: Requests sent with expired Bearer JWT
    AuthCtrl-->>Axios: Both return 401 Invalid or expired authentication token
    Axios->>AuthCtrl: Single-flight POST /api/v1/auth/refresh (browser sends HttpOnly cookie)
    AuthCtrl->>AuthSvc: refresh(rawRefreshToken)
    AuthSvc->>DB: Tx: mark old hash revoked = true + insert rotated hash
    AuthSvc-->>AuthCtrl: New 15m accessToken + rotated rawRefreshToken
    AuthCtrl-->>Axios: 200 OK JSON + Set-Cookie rotated refresh_token
    Axios->>Pinia: Update in-memory accessToken
    Axios->>AuthCtrl: Retry both original failed requests with fresh Bearer JWT
    AuthCtrl-->>Pinia: 200 OK protected data
```
