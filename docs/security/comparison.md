# 1. Stateless JWT vs Implemented Hybrid Auth Comparison

**Security Index:** [README.md](./README.md)  
**Next:** [request-pipeline.md](./request-pipeline.md) · **Related:** [token-rotation.md](./token-rotation.md)

---

## Side-by-Side Comparison

| Dimension | Previous Approach (Stateless Only) | Implemented Hybrid Auth (`15m` Access + `7d` Refresh) | Security Improvement |
| :--- | :--- | :--- | :--- |
| **Access Token Lifetime** | Long-lived (`1h` / `7d` JWT) | Short-lived (`15m` JWT default via `JWT_EXPIRES_IN=15m`) | Shrinks leaked Bearer token abuse window to 15 minutes |
| **Session Persistence** | Only stateless JWT (`7d` or re-login) | **Hybrid**: Stateless `GET /auth/me` + `15m` JWT, paired with stateful `7d` `refresh_tokens` in PostgreSQL | Zero DB queries per protected API request while retaining revocable sessions |
| **Token Storage (DB)** | None (stateless) | Stores `SHA-256(refreshToken)` in `token_hash` column (never plaintext secret) | Database read leak or backup dump cannot forge refresh cookies |
| **Token Storage (Browser)** | Client-managed / vulnerable if `localStorage` used | `accessToken` in Pinia RAM only (`useAuthStore`); `refresh_token` in `HttpOnly` cookie (`SameSite=Strict`, `Secure` in prod/HTTPS) | XSS scripts cannot read `HttpOnly` cookie and find nothing in `localStorage` |
| **Cookie Path Scoping** | N/A | Scoped to `Path=/api/v1/auth` (covers `/api/v1/auth/refresh` and `/api/v1/auth/logout` only) | Refresh cookie is never transmitted to `/api/v1/public`, `/user`, `/member`, or `/admin` |
| **Logout Behavior** | Client discards token; server cannot revoke live JWT | `POST /api/v1/auth/logout` marks DB row `revoked: true` and calls `res.clearCookie` | Logged-out sessions stop refreshing immediately |
| **Rotation & Theft Mitigation** | None until JWT expiration | One-time-use tokens rotated inside Sequelize transaction (`markRevokedIfActive` + `create`) | Consumed refresh cookie cannot be reused legitimately |
| **Reuse Detection** | None | Replay of `revoked: true` or expired token revokes **all** sessions for `userId` and returns `401` | Terminates both attacker and compromised victim sessions upon theft detection |
| **UX on Token Expiry** | Immediate `401` kicks user to login screen | Axios `401` interceptor coalesces concurrent failures into one `POST /api/v1/auth/refresh` call and retries | Seamless background renewal with zero duplicate rotations |

> [!IMPORTANT]
> **CookShare Path & Environment Notes:**
> 1. Auth routes are mounted under `/api/v1/auth/*` ([resource.routes.ts](../../../backend/src/resources/resource.routes.ts)), so `REFRESH_COOKIE_PATH` is set to `/api/v1/auth` rather than `/auth/refresh` — this isolates the cookie away from `/public`, `/user`, `/member`, and `/admin` routes while allowing **both** `/api/v1/auth/refresh` and `/api/v1/auth/logout` to receive `req.cookies.refresh_token`.
> 2. `cookieSecure` in [jwt.config.ts](../../../backend/src/config/jwt.config.ts) defaults to `true` when `NODE_ENV=production` (or `COOKIE_SECURE=true`), and `false` on local HTTP (`http://localhost` / Jest Supertest).

---

## Architecture Evolution Flowchart

```mermaid
flowchart LR
    subgraph Before ["Previous: Long-Lived Stateless JWT Only"]
        B1["Login -> Mint 1h/7d JWT"] --> B2["Client holds long JWT"]
        B2 --> B3["No DB tracking or logout revoke"]
        B3 --> B4["Stolen token stays valid until expiry"]
    end

    subgraph After ["Hybrid Auth: 15m Stateless JWT + 7d Stateful Refresh Cookie"]
        A1["Login -> Mint 15m JWT + Hash 7d Refresh Token in DB"] --> A2["Pinia holds 15m JWT in RAM; Browser holds HttpOnly cookie"]
        A2 --> A3["401 on expired JWT -> Axios calls /api/v1/auth/refresh once"]
        A3 --> A4["Tx rotates token; replay of revoked token kills all user sessions"]
    end
```
