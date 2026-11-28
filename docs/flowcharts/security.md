# CookShare — Hybrid Authentication & Security Architecture Flowcharts

**Parent Index:** [flowcharts.md](./flowcharts.md)  
**Related Docs:** [API.md](../API.md) · [SPEC.md](../SPEC.md)  
**Implemented Code Map:**
- **Backend Model & Repository:**
  - `backend/src/resources/database/models/refresh-token.model.ts` (`RefreshTokenModel`)
  - `backend/src/resources/database/models/user.model.ts` (`UserModel` `@HasMany`)
  - `backend/src/repositories/refresh-tokens.repository.ts` (`RefreshTokensRepository`)
- **Backend Auth & Config:**
  - `backend/src/config/jwt.config.ts` (`jwtConfig` — `15m` access TTL, `7d` refresh TTL, `cookieSecure`)
  - `backend/src/services/auth.service.ts` (`AuthService` — `register`, `login`, `refresh`, `logout`, `getMe`)
  - `backend/src/resources/r5-auth/controllers/auth.controller.ts` (`AuthController`)
  - `backend/src/resources/r5-auth/auth.routes.ts` (`AUTH_ROUTE_POLICIES`, `REFRESH_COOKIE_PATH`)
  - `backend/src/main.ts` (`cookieParser()`, `enableCors({ credentials: true })`)
- **Backend Request Security Pipeline:**
  - `backend/src/common/middleware/authentication.middleware.ts` (`AuthenticationMiddleware`)
  - `backend/src/common/middleware/route-authorization.middleware.ts` (`RouteAuthorizationMiddleware`)
  - `backend/src/common/guards/jwt-auth.guard.ts` (`JwtAuthGuard`)
  - `backend/src/common/guards/roles.guard.ts` (`RolesGuard`)
  - `backend/src/common/pipes/validation.pipe.ts` (`AppValidationPipe`)
  - `backend/src/services/shared-data.service.ts` (`SharedDataService`)
- **Frontend Pinia + Axios Client:**
  - `frontend/src/stores/auth.ts` (`useAuthStore` — reactive memory only, zero `localStorage`)
  - `frontend/src/api/api.ts` (`api`, `authClient`, single-flight `401` refresh interceptor)

> [!NOTE]
> CookShare upgraded from **long-lived stateless JWTs** to a **Hybrid Authentication system**: short-lived **15-minute stateless JWT Access Tokens** kept only in Pinia memory + long-lived **7-day stateful opaque Refresh Tokens** stored as SHA-256 hashes in PostgreSQL (`refresh_tokens`) and transmitted only inside an `HttpOnly`, `SameSite=Strict` cookie.

---

## 1. Comparison: Previous Stateless JWT vs Hybrid Auth System

| Dimension | Previous Approach (Stateless Only) | Implemented Hybrid Auth (`15m` Access + `7d` Refresh) | Security Improvement |
| :--- | :--- | :--- | :--- |
| **Access Token Lifetime** | Long-lived (`1h` / `7d` JWT) | Short-lived (`15m` JWT default via `JWT_EXPIRES_IN=15m`) | Shrinks leaked Bearer token abuse window to 15 minutes |
| **Session Persistence** | Only stateless JWT (`7d` or re-login) | Stateful `7d` opaque random token (`48` bytes = `96` hex chars) stored in PostgreSQL `refresh_tokens` | Allows server-side session termination & instant forced logout |
| **Token Storage (DB)** | None (stateless) | Stores `SHA-256(refreshToken)` in `token_hash` column (never plaintext secret) | Database read leak or backup dump cannot forge refresh cookies |
| **Token Storage (Browser)** | Client-managed / vulnerable if `localStorage` used | `accessToken` in Pinia RAM only (`useAuthStore`); `refresh_token` in `HttpOnly` cookie (`SameSite=Strict`, `Secure` in prod/HTTPS) | XSS scripts cannot read `HttpOnly` cookie and find nothing in `localStorage` |
| **Cookie Path Scoping** | N/A | Scoped to `Path=/api/v1/auth` (covers `/api/v1/auth/refresh` and `/api/v1/auth/logout` only) | Refresh cookie is never transmitted to `/api/v1/public`, `/user`, `/member`, or `/admin` |
| **Logout Behavior** | Client discards token; server cannot revoke live JWT | `POST /api/v1/auth/logout` marks DB row `revoked: true` and calls `res.clearCookie` | Logged-out sessions stop refreshing immediately |
| **Rotation & Theft Mitigation** | None until JWT expiration | One-time-use tokens rotated inside Sequelize transaction (`markRevokedIfActive` + `create`) | Consumed refresh cookie cannot be reused legitimately |
| **Reuse Detection** | None | Replay of `revoked: true` or expired token revokes **all** sessions for `userId` and returns `401` | Terminates both attacker and compromised victim sessions upon theft detection |
| **UX on Token Expiry** | Immediate `401` kicks user to login screen | Axios `401` interceptor coalesces concurrent failures into one `POST /api/v1/auth/refresh` call and retries | Seamless background renewal with zero duplicate rotations |

> [!IMPORTANT]
> **CookShare Path & Local Dev Note:**
> 1. Route prefixes live under `/api/v1/auth/*` (`resource.routes.ts`), so `REFRESH_COOKIE_PATH` is scoped to `/api/v1/auth` rather than `/auth/refresh` — this keeps the cookie hidden from `/public`, `/user`, `/member`, and `/admin` routes while allowing **both** `/api/v1/auth/refresh` and `/api/v1/auth/logout` to receive `req.cookies.refresh_token`.
> 2. `cookieSecure` in `jwt.config.ts` defaults to `true` when `NODE_ENV=production` (or `COOKIE_SECURE=true`), and `false` on local HTTP (`http://localhost` / Jest Supertest).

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

---

## 2. Concise Implementation Guide (4 Core Sections)

### Section 1: Sequelize Model (`RefreshTokenModel`)
Defined in `backend/src/resources/database/models/refresh-token.model.ts` and paired with `UserModel` (`onDelete: 'CASCADE'`):

```ts
@Table({ tableName: 'refresh_tokens', timestamps: true, underscored: true })
export class RefreshTokenModel extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.UUID)
  declare id: string;

  @Unique
  @AllowNull(false)
  @Column({ type: DataType.STRING(64), field: 'token_hash' })
  declare tokenHash: string;

  @ForeignKey(() => UserModel)
  @AllowNull(false)
  @Column({ type: DataType.UUID, field: 'user_id', onDelete: 'CASCADE' })
  declare userId: string;

  @AllowNull(false)
  @Column({ type: DataType.DATE, field: 'expires_at' })
  declare expiresAt: Date;

  @AllowNull(false)
  @Default(false)
  @Column(DataType.BOOLEAN)
  declare revoked: boolean;

  @BelongsTo(() => UserModel, { foreignKey: 'userId', onDelete: 'CASCADE' })
  declare user?: UserModel;
}
```

### Section 2: Auth Controller (`login`, `refresh`, `logout`)
Implemented in `backend/src/resources/r5-auth/controllers/auth.controller.ts` with `@Public()` (because `/login`, `/refresh`, and `/logout` operate before/without a valid Bearer access token) and `@Res({ passthrough: true })` to preserve `ResponseStructureInterceptor`:

- **`POST /api/v1/auth/login`**: Verifies credentials, writes hashed `refresh_token` in PostgreSQL, sets `refresh_token` cookie (`httpOnly: true`, `secure: cookieSecure`, `sameSite: 'strict'`, `path: '/api/v1/auth'`), returns `{ accessToken, user }`.
- **`POST /api/v1/auth/refresh`**: Reads `req.cookies.refresh_token`, rotates DB token via `AuthService.refresh()`, sets replacement `refresh_token` cookie, returns fresh 15-minute `{ accessToken, user }`.
- **`POST /api/v1/auth/logout`**: Marks DB row `revoked: true` and calls `res.clearCookie('refresh_token', cookieOptions)`.

### Section 3: Token Rotation & Reuse Detection Service (`AuthService`)
Implemented in `backend/src/services/auth.service.ts` + `backend/src/repositories/refresh-tokens.repository.ts`:

```ts
const incomingHash = crypto.createHash('sha256').update(rawToken).digest('hex');
const storedToken = await this.refreshTokensRepository.findByTokenHash(incomingHash);

if (storedToken.revoked || new Date(storedToken.expiresAt).getTime() <= Date.now()) {
  // Runs BEFORE any throwing transaction so family revocation commits permanently
  await this.refreshTokensRepository.revokeAllForUser(storedToken.userId);
  throw new UnauthorizedException('Refresh token expired or reuse detected');
}

await this.refreshTokensRepository.withTransaction(async (transaction) => {
  const affected = await this.refreshTokensRepository.markRevokedIfActive(storedToken.id, transaction);
  if (affected === 0) return 0; // Concurrent race guard
  await this.refreshTokensRepository.create({ tokenHash: nextHash, userId, expiresAt, revoked: false }, transaction);
  return affected;
});
```

### Section 4: Frontend Pinia Store (`useAuthStore`) & Axios Interceptor (`api.ts`)
Implemented in `frontend/src/stores/auth.ts` and `frontend/src/api/api.ts`:

- `useAuthStore` stores `accessToken` solely in reactive `ref<string | null>(null)` RAM (never `localStorage`).
- `api` sets `withCredentials: true`, attaches `Authorization: Bearer <accessToken>` on non-public auth routes, and uses a shared `activeRefreshPromise` lock on `401` so concurrent expired requests call `authClient.post('/auth/refresh')` **once**, update Pinia, and retry automatically.

---

## 3. Security Pipeline & Auth Flowcharts

### 3.1 End-to-End Request Security Pipeline (`/api/v1/auth/*`)

```mermaid
flowchart TD
    Req(["Incoming HTTP Request to /api/v1/auth/*"]) --> AuthMW["Stage 2: AuthenticationMiddleware"]

    AuthMW --> LookupPolicy["findRoleRoutePolicy(req.originalUrl)"]
    LookupPolicy --> HasHeader{"Authorization Bearer header present?"}

    HasHeader -->|No| IsPublicPolicy{"policy exists and requireAuth == false? e.g. login/register/refresh/logout"}
    IsPublicPolicy -->|Yes| TraceGuest["Set req.user = undefined and continue"]
    IsPublicPolicy -->|No| Err401Missing(["Throw 401: Authentication token is required"])

    HasHeader -->|Yes| CheckBearer{"Matches Bearer token format?"}
    CheckBearer -->|No| Err401Format(["Throw 401: Authorization header must follow Bearer format"])
    CheckBearer -->|Yes| VerifyJWT["jwtService.verifyAsync(token, jwtSettings.secret)"]

    VerifyJWT --> JWTValid{"Valid 15m signature, not expired, has sub and VALID_ROLES?"}
    JWTValid -->|No| Err401Invalid(["Throw 401: Invalid or expired authentication token"])
    JWTValid -->|Yes| AttachUser["Attach req.user = id, email, name, role"]

    TraceGuest --> RouteAuthzMW["Stage 3: RouteAuthorizationMiddleware"]
    AttachUser --> RouteAuthzMW

    RouteAuthzMW --> CheckPrefixRoles{"policy.allowedRoles non-empty? e.g. /auth/me"}
    CheckPrefixRoles -->|No| JwtGuard["Stage 4: JwtAuthGuard"]
    CheckPrefixRoles -->|Yes| InAllowed{"req.user and role in policy.allowedRoles?"}
    InAllowed -->|No| Err403Prefix(["Throw 403: Access denied for route prefix"])
    InAllowed -->|Yes| JwtGuard

    JwtGuard --> IsPublicDec{"Handler has @Public() metadata?"}
    IsPublicDec -->|Yes| RolesGuard["Stage 5: RolesGuard"]
    IsPublicDec -->|No| HasReqUser{"req.user present?"}
    HasReqUser -->|No| Err401Guard(["Throw 401: Authentication token is required"])
    HasReqUser -->|Yes| RolesGuard

    RolesGuard --> HasRolesDec{"Handler has @Roles(...) metadata?"}
    HasRolesDec -->|No| GuardsPass["Stage 6: GuardsPassInterceptor logs actor"]
    HasRolesDec -->|Yes| MatchRole{"req.user.role in requiredRoles?"}
    MatchRole -->|No| Err403Role(["Throw 403: Insufficient role permissions"])
    MatchRole -->|Yes| GuardsPass

    GuardsPass --> ValPipe["Stage 7: AppValidationPipe (whitelist + forbidNonWhitelisted)"]
    ValPipe --> DtoValid{"DTO or Cookie passes validation?"}
    DtoValid -->|No| Err400(["Throw 400: Flattened DTO validation error"])
    DtoValid -->|Yes| Ctrl["Stage 8: AuthController -> AuthService"]

    Ctrl -->|Success| RespWrap(["ResponseStructureInterceptor JSON envelope + Set-Cookie"])
    Err401Missing --> ExFilter(["GlobalExceptionFilter normalized JSON error"])
    Err401Format --> ExFilter
    Err401Invalid --> ExFilter
    Err403Prefix --> ExFilter
    Err401Guard --> ExFilter
    Err403Role --> ExFilter
    Err400 --> ExFilter
```

### 3.2 `AuthService.register()` & `AuthService.login()` Flow

```mermaid
flowchart TD
    Entry{"Auth Entry Endpoint"} -->|Register| PipeReg["AppValidationPipe checks RegisterDto - forbids extra role field"]
    Entry -->|Login| PipeLogin["AppValidationPipe checks LoginDto"]

    PipeReg --> CleanReg["cleanEmail(email) and cleanText(name)"]
    CleanReg --> CheckDup{"Email exists in UsersRepository?"}
    CheckDup -->|Yes| Err409(["409 ConflictException: An account with this email already exists"])
    CheckDup -->|No| HashPwd["bcrypt.hash(password, saltRounds = 10)"]
    HashPwd --> InsertUser["UsersRepository.create with forced role = UserRole.USER"]
    InsertUser --> MintSession

    PipeLogin --> CleanEmail["cleanEmail(email)"]
    CleanEmail --> FindUser{"User record found by email?"}
    FindUser -->|No| Err401Login(["401 UnauthorizedException: Invalid email or password"])
    FindUser -->|Yes| CompareHash{"bcrypt.compare(password, passwordHash)?"}
    CompareHash -->|No| Err401Login
    CompareHash -->|Yes| MintSession

    MintSession["issueAuthSession: Generate 48-byte rawRefreshToken"] --> HashRefresh["SHA-256 hash stored in refresh_tokens with 7d expiresAt"]
    HashRefresh --> SignJwt["Sign 15m JWT Access Token (sub, email, name, role)"]
    SignJwt --> SetCookie["Set HttpOnly SameSite=Strict cookie on Path=/api/v1/auth"]
    SetCookie --> ReturnJson(["Return JSON accessToken + sanitizeUser (no passwordHash)"])
```

### 3.3 `AuthService.refresh()` — Token Rotation & Reuse Detection Flow

```mermaid
flowchart TD
    Start(["POST /api/v1/auth/refresh"]) --> ReadCookie["Extract refresh_token from HttpOnly cookie"]
    ReadCookie --> HasCookie{"Cookie token present?"}
    HasCookie -->|No| ErrMissing(["401 Unauthorized: Refresh token is missing"])

    HasCookie -->|Yes| Sha256["Compute SHA-256 tokenHash via crypto.createHash"]
    Sha256 --> Lookup["RefreshTokensRepository.findByTokenHash(tokenHash)"]
    Lookup --> Exists{"DB record exists?"}
    Exists -->|No| ErrInvalid(["401 Unauthorized: Invalid refresh token"])

    Exists -->|Yes| CheckReuse{"storedToken.revoked == true OR expiresAt <= now?"}
    CheckReuse -->|Yes| RevokeAll["SECURITY ALERT: RefreshTokensRepository.revokeAllForUser(userId) outside transaction"]
    RevokeAll --> ErrReuse(["401 Unauthorized: Refresh token expired or reuse detected"])

    CheckReuse -->|No| CheckUser{"User still exists in PostgreSQL?"}
    CheckUser -->|No| RevokeMissing["revokeAllForUser(userId)"]
    RevokeMissing --> ErrGone(["401 Unauthorized: Authenticated user no longer exists"])

    CheckUser -->|Yes| TxStart["Begin Sequelize Transaction (withTransaction)"]
    TxStart --> AtomicRevoke["markRevokedIfActive(storedToken.id) WHERE revoked = false"]
    AtomicRevoke --> RaceCheck{"affectedRows == 1?"}
    RaceCheck -->|No| RaceRevoke["Rollback tx -> revokeAllForUser(userId) -> 401 Reuse Detected"]
    RaceCheck -->|Yes| InsertNext["Insert new SHA-256 tokenHash row (7d expiresAt, revoked = false)"]
    InsertNext --> CommitTx["Commit Transaction"]
    CommitTx --> SignNew["Sign new 15m JWT + Set new refresh_token cookie"]
    SignNew --> OkRefresh(["Return 200 OK with new accessToken + sanitized user"])
```

### 3.4 `AuthService.logout()` & `AuthService.getMe()` Flow

```mermaid
flowchart TD
    subgraph LogoutFlow ["POST /api/v1/auth/logout"]
        L1(["Request reaches AuthController.logout"]) --> L2["Extract refresh_token cookie if present"]
        L2 --> L3{"Cookie exists?"}
        L3 -->|Yes| L4["Compute SHA-256 hash -> revokeByTokenHash sets revoked = true"]
        L3 -->|No| L5["res.clearCookie refresh_token (matching path + flags)"]
        L4 --> L5
        L5 --> L6(["Return 200 OK loggedOut = true"])
    end

    subgraph MeFlow ["GET /api/v1/auth/me"]
        G1(["Passes AuthenticationMiddleware + JwtAuthGuard + RolesGuard"]) --> G2["Read user.id strictly from verified @CurrentUser() JWT claim"]
        G2 --> G3["UsersRepository.findById(user.id)"]
        G3 --> G4{"User found in DB?"}
        G4 -->|No| G5(["401 UnauthorizedException: Authenticated user no longer exists"])
        G4 -->|Yes| G6["SharedDataService.sanitizeUser(user) omits passwordHash"]
        G6 --> G7(["Return 200 OK user profile"])
    end
```

### 3.5 Full-Stack Sequence: Axios 401 Silent Refresh + Rotation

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
