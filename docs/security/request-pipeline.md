# 2. Request Security Pipeline & Guard Layers

**Security Index:** [README.md](./README.md)  
**Previous:** [comparison.md](./comparison.md) · **Next:** [token-rotation.md](./token-rotation.md)

---

## Security Controls Inventory

| Layer | Component | Enforcement Rule |
| :--- | :--- | :--- |
| **Route Policy Gate** | `AUTH_ROUTE_POLICIES` (`auth.routes.ts`) + `resource.routes.ts` | `/api/v1/auth/register`, `/login`, `/refresh`, `/logout` set `requireAuth: false`; `/api/v1/auth/me` requires `ALL_AUTHENTICATED_ROLES` |
| **JWT Middleware** | `AuthenticationMiddleware` | Validates `"Bearer <token>"` format, verifies signature/expiry via `jwtService.verifyAsync()`, validates `sub`, `role`, and `VALID_ROLES` |
| **Prefix & Role Guards** | `RouteAuthorizationMiddleware` + `JwtAuthGuard` + `RolesGuard` | Checks route prefix `allowedRoles`, honors `@Public()`, and enforces `@Roles(...)` |
| **Validation Pipe** | `AppValidationPipe` | `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true` — rejects unknown payload keys such as injected `role` |
| **Output & Errors** | `ResponseStructureInterceptor` + `GlobalExceptionFilter` | Wraps responses uniformly (`success`, `statusCode`, `data`, `path`) and sanitizes DB/HTTP errors |

---

## End-to-End Request Security Pipeline (`/api/v1/auth/*`)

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
