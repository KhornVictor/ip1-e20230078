# CookShare — AuthService Security Architecture & Flowcharts

**Parent Index:** [flowcharts.md](./flowcharts.md)  
**Related Docs:** [API.md](../API.md) · [SPEC.md](../SPEC.md)  
**Primary Implementation:**
- `backend/src/services/auth.service.ts` (`AuthService`)
- `backend/src/resources/r5-auth/controllers/auth.controller.ts` (`AuthController`)
- `backend/src/resources/r5-auth/auth.routes.ts` (`AUTH_ROUTE_POLICIES`)
- `backend/src/config/jwt.config.ts` (`jwtConfig`)
- `backend/src/common/dto/auth.dto.ts` (`RegisterDto`, `LoginDto`)
- `backend/src/common/middleware/authentication.middleware.ts` (`AuthenticationMiddleware`)
- `backend/src/common/middleware/route-authorization.middleware.ts` (`RouteAuthorizationMiddleware`)
- `backend/src/common/guards/jwt-auth.guard.ts` (`JwtAuthGuard`)
- `backend/src/common/guards/roles.guard.ts` (`RolesGuard`)
- `backend/src/common/pipes/validation.pipe.ts` (`AppValidationPipe`)
- `backend/src/services/shared-data.service.ts` (`SharedDataService`)

> [!NOTE]
> This document models both the **internal security controls inside `AuthService`** (`register`, `login`, `getMe`, `issueTokenResponse`) and the **surrounding NestJS request-security pipeline** protecting `/api/v1/auth/*` (`r5-auth`).

---

## Security Controls Inventory

| Security Layer | Component / Source | Exact Mechanism / Rule | Threat Mitigated |
| :--- | :--- | :--- | :--- |
| **Route Policy Gate** | `AUTH_ROUTE_POLICIES` (`auth.routes.ts`) + `resource.routes.ts` | `/api/v1/auth/register` and `/api/v1/auth/login` set `requireAuth: false`; `/api/v1/auth/me` sets `requireAuth: true` and `allowedRoles: [USER, MEMBER, ADMIN]` | Unauthenticated access to protected session endpoints |
| **Token Extraction & Verification** | `AuthenticationMiddleware` | Enforces `"Bearer <token>"` format, verifies JWT via `jwtService.verifyAsync()`, checks `sub`, `role`, and `VALID_ROLES` (`USER`, `MEMBER`, `ADMIN`) | Forged, malformed, tampered, or expired JWTs (even if sent on public routes) |
| **Prefix & Decorator RBAC** | `RouteAuthorizationMiddleware` + `JwtAuthGuard` + `RolesGuard` | Dual check before controller: route-prefix policy + `@Public()` / `@Roles(...)` metadata check | Privilege escalation & route bypass |
| **DTO Whitelisting & Validation** | `AppValidationPipe` + `RegisterDto` / `LoginDto` | `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`; rejects unknown fields (such as injected `role`), enforces `name` (`<= 120`), valid `email` (`<= 255`), `password` (`6..128` chars) | Mass assignment, malformed payloads, oversized inputs |
| **Input Normalization** | `SharedDataService` | `cleanEmail()` trims and lowercases emails; `cleanText()` trims and collapses whitespace | Duplicate accounts via email casing (`User@Mail.com` vs `user@mail.com`) |
| **Password Hashing** | `AuthService` (`bcryptjs`) | `bcrypt.hash(password, saltRounds = 10)` on register; `bcrypt.compare(password, user.passwordHash)` on login | Plaintext credential exposure & rainbow table attacks |
| **Fixed Role Assignment** | `AuthService.register()` | Always creates accounts with `role: UserRole.USER` regardless of client input | Self-registration privilege escalation to `MEMBER` or `ADMIN` |
| **Enumeration Resistance** | `AuthService.login()` | Returns identical `401 Unauthorized` (`"Invalid email or password"`) when email is missing or password mismatches | Account/email enumeration attacks |
| **Token Signing & Expiry** | `AuthService.issueTokenResponse()` + `jwtConfig` | Signs `{ sub, email, name, role }` with `JWT_SECRET` (fallback dev secret) and `JWT_EXPIRES_IN` (default `'7d'`) | Client-side claim forgery & indefinite session reuse |
| **DB-Backed Session Check** | `AuthService.getMe()` | Reads `user.id` from verified JWT (`@CurrentUser()`) and re-queries `UsersRepository.findById(userId)` | Stale tokens for deleted accounts or outdated roles |
| **Output Sanitization** | `SharedDataService.sanitizeUser()` | Explicitly projects `{ id, email, name, role, createdAt, updatedAt }` | Accidental leakage of `passwordHash` in API responses |
| **Envelope & Error Masking** | `ResponseStructureInterceptor` + `GlobalExceptionFilter` | Wraps responses consistently and maps Sequelize constraint errors safely (`400`/`409`/`500`) | Stack trace & internal DB schema leakage |

---

## 1. End-to-End Request Security Pipeline for `/api/v1/auth/*`

Shows every security gate a request passes before and after reaching `AuthController` and `AuthService`.

```mermaid
flowchart TD
    Req(["Incoming HTTP Request to /api/v1/auth/*"]) --> AuthMW["Stage 2: AuthenticationMiddleware"]

    AuthMW --> LookupPolicy["findRoleRoutePolicy(req.originalUrl)"]
    LookupPolicy --> HasHeader{"Authorization header present?"}

    HasHeader -->|No| IsPublicPolicy{"policy exists and requireAuth == false?"}
    IsPublicPolicy -->|Yes| TraceGuest["Set req.user = undefined and continue"]
    IsPublicPolicy -->|No| Err401Missing(["Throw 401: Authentication token is required"])

    HasHeader -->|Yes| CheckBearer{"Matches Bearer token format?"}
    CheckBearer -->|No| Err401Format(["Throw 401: Authorization header must follow Bearer format"])
    CheckBearer -->|Yes| VerifyJWT["jwtService.verifyAsync(token, jwtSettings.secret)"]

    VerifyJWT --> JWTValid{"Valid signature, not expired, has sub and VALID_ROLES?"}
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
    ValPipe --> DtoValid{"DTO passes class-validator rules?"}
    DtoValid -->|No| Err400(["Throw 400: Flattened DTO validation error"])
    DtoValid -->|Yes| Ctrl["Stage 8: AuthController -> AuthService"]

    Ctrl -->|Success| RespWrap(["ResponseStructureInterceptor JSON envelope"])
    Err401Missing --> ExFilter(["GlobalExceptionFilter normalized JSON error"])
    Err401Format --> ExFilter
    Err401Invalid --> ExFilter
    Err403Prefix --> ExFilter
    Err401Guard --> ExFilter
    Err403Role --> ExFilter
    Err400 --> ExFilter
```

---

## 2. `AuthService.register(dto)` — Account Creation Security Flow (`POST /api/v1/auth/register`)

Protects against invalid payloads, mass-assignment role injection, duplicate email registration, and plaintext password storage.

```mermaid
flowchart TD
    Start(["POST /api/v1/auth/register"]) --> Pipe["AppValidationPipe checks RegisterDto"]
    Pipe --> RejectExtra{"Unknown fields e.g. role: ADMIN?"}
    RejectExtra -->|Yes| Err400Extra(["400 Bad Request: property should not exist"])
    RejectExtra -->|No| ValidFields{"name non-empty, valid email, password 6..128 chars?"}
    ValidFields -->|No| Err400Dto(["400 Bad Request: validation details"])

    ValidFields -->|Yes| CleanInput["SharedDataService.cleanEmail(dto.email) and cleanText(dto.name)"]
    CleanInput --> CheckDup["UsersRepository.findByEmail(cleanedEmail)"]

    CheckDup --> EmailExists{"Existing user found?"}
    EmailExists -->|Yes| Err409(["Throw 409 ConflictException: An account with this email already exists"])

    EmailExists -->|No| HashPwd["bcrypt.hash(dto.password, saltRounds = 10)"]
    HashPwd --> CreateUser["UsersRepository.create with forced role: UserRole.USER"]
    CreateUser --> IssueToken["AuthService.issueTokenResponse(createdUser)"]
    IssueToken --> Return201(["Return 201 with accessToken and sanitized user"])
```

---

## 3. `AuthService.login(dto)` — Credential Verification Flow (`POST /api/v1/auth/login`)

Verifies user credentials against salted `bcryptjs` hashes while preventing user/email enumeration through uniform `401` errors.

```mermaid
flowchart TD
    Start(["POST /api/v1/auth/login"]) --> Pipe["AppValidationPipe validates LoginDto"]
    Pipe --> CleanEmail["SharedDataService.cleanEmail(dto.email)"]
    CleanEmail --> FindUser["UsersRepository.findByEmail(cleanedEmail)"]

    FindUser --> UserExists{"User record found?"}
    UserExists -->|No| Err401(["Throw 401 UnauthorizedException: Invalid email or password"])

    UserExists -->|Yes| CompareHash["bcrypt.compare(dto.password, user.passwordHash)"]
    CompareHash --> HashMatch{"Password matches stored hash?"}
    HashMatch -->|No| Err401

    HashMatch -->|Yes| IssueToken["AuthService.issueTokenResponse(user)"]
    IssueToken --> Return200(["Return 200 OK with accessToken and sanitized user"])
```

---

## 4. `AuthService.issueTokenResponse()` & `AuthService.getMe()` — JWT Issuance & Session Lookup

Illustrates how tokens are minted with signed claims, how `GET /api/v1/auth/me` trusts only the verified token identity (never user-supplied IDs), and how `passwordHash` is stripped from every response.

```mermaid
flowchart TD
    subgraph Mint ["AuthService.issueTokenResponse(user)"]
        M1["Build JwtUserPayload: sub = user.id, email, name, role"] --> M2["jwtService.signAsync(payload, secret, expiresIn)"]
        M2 --> M3["SharedDataService.sanitizeUser(user) strips passwordHash"]
        M3 --> M4(["Return accessToken + sanitized user"])
    end

    subgraph Me ["GET /api/v1/auth/me -> AuthService.getMe(user.id)"]
        G1(["Authenticated request passes Middleware, JwtAuthGuard, RolesGuard"]) --> G2["Extract user.id from @CurrentUser() JWT claim"]
        G2 --> G3["UsersRepository.findById(user.id)"]
        G3 --> G4{"User still exists in PostgreSQL?"}
        G4 -->|No| G5(["Throw 401 UnauthorizedException: Authenticated user no longer exists"])
        G4 -->|Yes| G6["SharedDataService.sanitizeUser(user) strips passwordHash"]
        G6 --> G7(["Return 200 OK with current user profile and role"])
    end
```

---

## 5. End-to-End Auth & Protected Request Sequence

Shows the full lifecycle from registration/login through accessing a protected endpoint (`/api/v1/auth/me` or role-scoped routes).

```mermaid
sequenceDiagram
    autonumber
    actor Client as Client / Frontend
    participant MW as Auth & RouteAuth Middleware
    participant Guards as JwtAuthGuard & RolesGuard
    participant Pipe as AppValidationPipe
    participant Ctrl as AuthController
    participant Svc as AuthService
    participant DB as UsersRepository / PostgreSQL

    Client->>MW: POST /api/v1/auth/login (email, password)
    MW->>Guards: /auth/login is public (requireAuth: false)
    Guards->>Pipe: @Public() bypasses JwtAuthGuard
    Pipe->>Ctrl: Validated LoginDto (no extra fields)
    Ctrl->>Svc: login(dto)
    Svc->>DB: findByEmail(trim + lowercase)
    DB-->>Svc: UserModel (with passwordHash)
    Svc->>Svc: bcrypt.compare(password, passwordHash)
    Svc->>Svc: signAsync(sub, email, name, role) + sanitizeUser()
    Svc-->>Client: 200 OK - data envelope with accessToken and sanitized user

    Client->>MW: GET /api/v1/auth/me (Authorization: Bearer token)
    MW->>MW: Verify Bearer JWT + role in VALID_ROLES + policy check
    MW->>Guards: req.user = id, email, name, role
    Guards->>Ctrl: Verified @Roles(USER, MEMBER, ADMIN)
    Ctrl->>Svc: getMe(user.id)
    Svc->>DB: findById(user.id)
    DB-->>Svc: Fresh UserModel (or null -> 401)
    Svc->>Svc: sanitizeUser(user)
    Svc-->>Client: 200 OK - data envelope with sanitized user
```
