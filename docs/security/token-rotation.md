# 3. Token Rotation, Reuse Detection & Sequelize Persistence

**Security Index:** [README.md](./README.md)  
**Previous:** [request-pipeline.md](./request-pipeline.md) · **Next:** [frontend-client.md](./frontend-client.md)

---

## Implementation Reference (Backend Sections 1–3)

### 1. Sequelize Model (`RefreshTokenModel`)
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

### 2. Auth Controller (`login`, `refresh`, `logout`, `register`, `me`)
Defined in `backend/src/resources/r5-auth/controllers/auth.controller.ts` using `@Res({ passthrough: true })` so `ResponseStructureInterceptor` still wraps JSON envelopes cleanly:

- **`POST /api/v1/auth/login`**: Verifies credentials, writes hashed `refresh_token` in PostgreSQL, sets `refresh_token` cookie (`httpOnly: true`, `secure: cookieSecure`, `sameSite: 'strict'`, `path: '/api/v1/auth'`), returns `{ accessToken, user }`.
- **`POST /api/v1/auth/refresh`**: Reads `req.cookies.refresh_token`, rotates DB token via `AuthService.refresh()`, sets replacement cookie, returns fresh 15-minute `{ accessToken, user }`.
- **`POST /api/v1/auth/logout`**: Marks DB row `revoked: true` and calls `res.clearCookie('refresh_token', cookieOptions)`.
- **`GET /api/v1/auth/me`**: Returns stateless JWT claims directly from `@CurrentUser()` without hitting PostgreSQL.

### 3. Token Rotation & Reuse Detection (`AuthService`)
Defined in `backend/src/services/auth.service.ts` + `backend/src/repositories/refresh-tokens.repository.ts`:

```ts
const incomingHash = crypto.createHash('sha256').update(rawToken).digest('hex');
const storedToken = await this.refreshTokensRepository.findByTokenHash(incomingHash);

if (storedToken.revoked || new Date(storedToken.expiresAt).getTime() <= Date.now()) {
  // Runs OUTSIDE any throwing transaction so family revocation commits permanently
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

---

## Flowchart 1: `AuthService.register()` & `AuthService.login()`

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

---

## Flowchart 2: `AuthService.refresh()` — Rotation & Reuse Detection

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

---

## Flowchart 3: `AuthService.logout()` & Stateless `AuthService.getMe()`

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

    subgraph MeFlow ["GET /api/v1/auth/me (Stateless JWT Claims)"]
        G1(["Passes AuthenticationMiddleware + JwtAuthGuard + RolesGuard"]) --> G2["Read verified user claims from @CurrentUser() req.user"]
        G2 --> G3{"user.id claim present?"}
        G3 -->|No| G4(["401 UnauthorizedException: Invalid authentication token payload"])
        G3 -->|Yes| G5(["Return 200 OK id, email, name, role without querying PostgreSQL"])
    end
```
