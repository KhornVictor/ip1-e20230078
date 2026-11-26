# CookShare — Application & System Flowcharts

**Course:** Internet Programming I · I4-GIC · Academic Year 2026–2027  
**Student:** KHORN VICTOR (`e20230078`) · Group: I4-GIC-A  
**Interactive Board (Figma FigJam):** <https://www.figma.com/board/u4qoBWZdT11hqqw6G0XFdS/Recipe-Sharing?node-id=0-1&p=f&t=6FWeJaG59X3uUFeD-0>

> [!NOTE]
> These flowcharts refine and standardize all user, authorization, moderation, and full-stack data flows against [SPEC.md](../SPEC.md), [DECISIONS.md](../../DECISIONS.md), [ProjectProposal.pdf](../../ProjectProposal.pdf), and the UI components in `frontend/src/`. They can be rendered directly in GitHub/VS Code Markdown previews and mirrored onto the Figma FigJam board.
>
> Detailed breakdowns: [filter.md](./filter.md) (Search, Filter & Sort) · [paganation.md](./paganation.md) (Pagination & Boundary Handling)

---

## Flow Coverage Matrix

| Diagram | Scope | User Stories | Roles Covered | Primary Code / UI Mapping |
| :--- | :--- | :--- | :--- | :--- |
| **1. Master Navigation & Role Map** | Entry, views, role boundaries, 404 fallback | `US-01`–`US-10` | Guest, Member, Admin | `App.vue`, `HomeScreen.vue`, `AppNavbar.vue`, `AdminSidebar.vue` |
| **2. Authentication & RBAC Guards** | Register, login, JWT, `401` / `403` / `404` checks | `US-09` | Guest, Member, Admin | `LoginScreen.vue`, `CardLoginCard.vue`, `NotificationCard.vue` |
| **3. Discovery, Search, Filter & Detail** | Overview + breakdowns in [filter.md](./filter.md) & [paganation.md](./paganation.md) | `US-01`, `US-02`, `US-03`, `US-10` | Guest, Member, Admin | `HomeScreen.vue`, `HeroBanner.vue`, `RecipeCard.vue`, `RecipeDetail.vue` |
| **4. Recipe Authoring (CRUD)** | Create recipe form, validation, ownership edit/delete | `US-04`, `US-05` | Guest, Member, Admin | `RecipeFormModal.vue`, `RecipeDetail.vue` |
| **5. Social Engagement** | Bookmark favorites, follow chefs, upsert reviews | `US-06`, `US-07` | Guest, Member, Admin | `RecipeDetail.vue`, `HomeScreen.vue` |
| **6. Content Moderation & States** | Flag recipe, admin queue, hide/restore/dismiss states | `US-07`, `US-08` | Member, Admin | `RecipeDetail.vue`, `DataTable.vue`, `AdminSidebar.vue` |
| **7. Full-Stack Request Lifecycle** | Vue + Pinia + NestJS + Prisma + PostgreSQL pipeline | `US-01`–`US-10` | All | `frontend/src/api/`, `backend/src/` (Checks 2–6 target) |

---

## 1. Master Navigation & Role-Based Sitemap

Shows how **Guest**, **Member**, and **Admin** enter the application, which views are shared vs role-gated, and how unknown routes resolve to the 404 screen (`US-10`).

```mermaid
flowchart TD
    Start(["User Opens CookShare"]) --> RouteCheck{"Valid Route or Recipe ID?"}
    RouteCheck -->|No| NotFound["404 Not Found Screen - US-10"]
    NotFound -->|"Return to Discover / Browse Categories"| HomeView

    RouteCheck -->|Yes| RoleCheck{"Current Viewer Role?"}

    RoleCheck -->|"Guest / PUBLIC"| PublicEntry["Public Workspace"]
    RoleCheck -->|"Member / MEMBER"| MemberEntry["Member Workspace"]
    RoleCheck -->|"Admin / ADMIN"| AdminEntry["Admin Workspace with AdminSidebar"]

    PublicEntry --> HomeView["Home / Discover Grid - Hero, Search, Filters, Pagination"]
    MemberEntry --> HomeView
    AdminEntry --> HomeView

    HomeView -->|"Click Login or Register"| AuthView["Auth Screen - LoginScreen + CardLoginCard"]
    AuthView -->|"Authenticated"| RoleCheck
    AuthView -->|"Back to CookShare"| HomeView

    HomeView -->|"Click RecipeCard"| DetailView["Recipe Detail View - Ingredients, Steps, Reviews"]
    DetailView -->|"Edit Own or Admin Edit"| RecipeStudio["Recipe Studio Modal / Form - Create or Edit"]

    HomeView -->|"+ New Recipe or Hero CTA"| AuthGateNew{"Logged In?"}
    AuthGateNew -->|No| AuthPrompt["Prompt / Redirect to Login"]
    AuthPrompt --> AuthView
    AuthGateNew -->|Yes| RecipeStudio

    HomeView -->|"Saved Tab"| AuthGateSaved{"Logged In?"}
    AuthGateSaved -->|No| AuthPrompt
    AuthGateSaved -->|Yes| SavedView["Saved Favorites View"]
    SavedView -->|"Click RecipeCard"| DetailView

    AdminEntry -->|"Sidebar Navigation"| AdminPanel{"Admin View Selected"}
    AdminPanel -->|"admin-users"| AdminUsers["Users Table"]
    AdminPanel -->|"admin-recipes"| AdminRecipes["Recipes Table - Hide or Publish Toggle"]
    AdminPanel -->|"admin-reports"| AdminReports["Moderation Queue - Hide Recipe or Dismiss"]
    AdminPanel -->|"admin-categories"| AdminCategories["Categories & Tags Management"]
```

---

## 2. Authentication & Role-Based Access Control (RBAC) Flow (`US-09`)

Covers client-side validation in `LoginScreen.vue`, backend password hashing (`bcrypt`) and JWT issuance, and how protected routes/endpoints enforce `401 Unauthorized`, `403 Forbidden`, and `404 Not Found`.

```mermaid
flowchart TD
    AuthStart(["Open Auth Screen"]) --> ModeSelect{"Auth Mode?"}

    ModeSelect -->|"Register"| RegInput["Enter Name, Email, Password"]
    RegInput --> RegClientVal{"Client Valid? - Name non-empty, valid email regex, password >= 6"}
    RegClientVal -->|No| ClientToast["Show NotificationCard Error - Stay on Form"]
    RegClientVal -->|Yes| RegApi["POST /auth/register"]
    RegApi --> RegDup{"Email Already Exists?"}
    RegDup -->|Yes| RegErr["409 Conflict - Show Error Toast"]
    RegDup -->|No| RegSave["Hash Password with bcrypt - Create User with role MEMBER"]
    RegSave --> IssueToken

    ModeSelect -->|"Login"| LoginInput["Enter Email & Password"]
    LoginInput --> LoginClientVal{"Client Valid? - Valid email regex, password >= 6"}
    LoginClientVal -->|No| ClientToast
    LoginClientVal -->|Yes| LoginApi["POST /auth/login"]
    LoginApi --> VerifyCreds{"User Found & bcrypt Match?"}
    VerifyCreds -->|No| Err401["401 Unauthorized - Invalid Credentials Toast"]
    VerifyCreds -->|Yes| IssueToken["Sign JWT with userId + role using JWT_SECRET"]
    IssueToken --> StoreSession["Save JWT in Pinia Auth Store - Attach Bearer Header in api/http.ts"]
    StoreSession --> RoleRedirect{"User Role?"}
    RoleRedirect -->|MEMBER| GoMemberHome["Navigate to Member Discover Home"]
    RoleRedirect -->|ADMIN| GoAdminHome["Navigate to Admin Workspace"]

    subgraph ProtectedGuard["Protected Route & API Guard Flow"]
        Req(["Request Protected Page or API Endpoint"]) --> HasJwt{"Valid Bearer JWT?"}
        HasJwt -->|No| Reject401["401 Unauthorized - Redirect or Prompt Login"]
        HasJwt -->|Yes| CheckPerm{"Required Role or Ownership Met?"}
        CheckPerm -->|"Wrong Role - e.g. Member on /admin/moderation"| Reject403["403 Forbidden - Access Denied"]
        CheckPerm -->|"Another User Private Record - IDOR"| Reject404["404 Not Found - Record Hidden/Protected"]
        CheckPerm -->|Authorized| AllowAction["Execute Route / Controller Action"]
    end
```

---

## 3. Recipe Discovery, Search, Filter & Detail Flow (`US-01`, `US-02`, `US-03`, `US-10`)

Covers role-based recipe visibility (`PUBLISHED` vs `HIDDEN`), real-time keyword search across title/description/ingredients, category & dietary tag filters, sorting, pagination, empty states, and recipe detail navigation.

> [!TIP]
> See the dedicated sub-flowcharts for implementation and edge-case details:
> - **Search, Visibility, Filters & Sorting:** [filter.md](./filter.md)
> - **Pagination, Clamping & Limit Testing:** [paganation.md](./paganation.md)

```mermaid
flowchart TD
    Visit(["Visit Home / Discover"]) --> LoadList["Load Recipes, Categories, Tags, Ingredients, Reviews, Favorites"]
    LoadList --> VisFilter{"Viewer Role is ADMIN?"}
    VisFilter -->|Yes| IncludeAll["Include PUBLISHED and HIDDEN Recipes"]
    VisFilter -->|No| OnlyPublished["Keep Only status = PUBLISHED Recipes"]

    IncludeAll --> TabFilter
    OnlyPublished --> TabFilter

    TabFilter{"Active Tab?"}
    TabFilter -->|"Saved"| CheckSavedAuth{"Logged In?"}
    CheckSavedAuth -->|No| ShowAuthNotice["Show NotificationCard Info - Keep Discover"]
    CheckSavedAuth -->|Yes| FilterFavs["Filter to Recipes Bookmarked by Current User"]
    TabFilter -->|"Discover"| ApplyFilters

    FilterFavs --> ApplyFilters["Apply Search & Filters: Keyword in Title/Desc/Ingredient + Category + Dietary Tag + Difficulty"]
    ApplyFilters --> SortStep["Sort By: Latest, Highest Rating, Most Saved, or Cooking Time"]
    SortStep --> EmptyCheck{"Filtered Count == 0?"}

    EmptyCheck -->|Yes| EmptyState["Render Empty State + Reset Filters Button"]
    EmptyState -->|"Click Reset Filters"| ClearFilters["Clear Search, Category, Tag, Difficulty -> Page 1"]
    ClearFilters --> ApplyFilters

    EmptyCheck -->|No| Paginate["Slice Current Page - Pagination Controls if Total Pages > 1"]
    Paginate --> GridRender["Render RecipeCard Grid - Image, Title, Cook Time, Difficulty, Author, Rating"]
    GridRender -->|"Click Card or Visit /recipes/:id"| LookupRecipe{"Recipe Exists & Visible to Role?"}

    LookupRecipe -->|No| Page404["Render 404 Not Found Screen - US-10"]
    LookupRecipe -->|Yes| RenderDetail["Render RecipeDetail View"]

    RenderDetail --> DetailPanels["Display Hero, 4 Quick Stats, Follow/Save/Report Buttons, Ingredient Checkboxes, Ordered Steps 1..N, Comments"]
```

---

## 4. Recipe Creation, Editing & Deletion Flow (`US-04`, `US-05`)

Models both the standardized dynamic form builder (`RecipeFormModal.vue`) and ownership/admin authorization for editing or deleting recipes (`US-05`).

```mermaid
flowchart TD
    Action(["User Triggers Create, Edit, or Delete Recipe"]) --> IsLoggedIn{"Authenticated Member or Admin?"}
    IsLoggedIn -->|No| RedirectAuth["Show Auth Notice or Redirect to /login"]

    IsLoggedIn -->|Yes| ActionType{"Which Action?"}

    ActionType -->|"Create (+ New Recipe)"| OpenCreate["Open Recipe Studio / RecipeFormModal"]
    OpenCreate --> FillCreate["Input Title, Description, Category, Cook Time, Difficulty, Dynamic Ingredients, Sequential Steps, Tags"]
    FillCreate --> ClientVal{"Valid? - Title present, >= 1 Ingredient, >= 1 Step"}
    ClientVal -->|No| ShowFormErr["Show Inline Validation Error - Do Not Send Request"]
    ShowFormErr --> FillCreate
    ClientVal -->|Yes| PostRecipe["POST /recipes with JWT"]
    PostRecipe --> ServerVal{"Backend ValidationPipe Passes?"}
    ServerVal -->|No| ApiErr400["400 Bad Request - Display Readable Validation Error"]
    ServerVal -->|Yes| TxCreate["Prisma Transaction: Create Recipe PUBLISHED + Ingredients + Ordered Steps + RecipeTags"]
    TxCreate --> GoDetail["Show Success Toast & Navigate to /recipes/:id"]

    ActionType -->|"Edit or Delete"| OwnerCheck{"Is Author or ADMIN?"}
    OwnerCheck -->|No| DenyOwner["Hide Buttons in UI - Backend Returns 403 Forbidden or 404 IDOR"]
    OwnerCheck -->|Yes| MutateType{"Edit or Delete?"}

    MutateType -->|"Edit"| PrefillForm["Open Pre-filled Recipe Form"]
    PrefillForm --> ValidateEdit{"Client & Backend Valid?"}
    ValidateEdit -->|No| ShowEditErr["Show Validation Error"]
    ValidateEdit -->|Yes| PatchRecipe["PATCH /recipes/:id - Update Metadata, Ingredients, Steps, Tags"]
    PatchRecipe --> RefreshDetail["Refresh RecipeDetail & Show Success Toast"]

    MutateType -->|"Delete"| ConfirmDel{"User Confirms Deletion?"}
    ConfirmDel -->|No| CancelDel["Abort - Stay on RecipeDetail"]
    ConfirmDel -->|Yes| DeleteApi["DELETE /recipes/:id - Cascade Ingredients, Steps, Tags, Reviews, Favorites"]
    DeleteApi --> BackDiscover["Redirect to Discover Grid & Show Success Toast"]
```

---

## 5. Social Engagement: Bookmark, Follow & Upsert Review (`US-06`, `US-07`)

Shows how Guest clicks are blocked with an authentication prompt while Members and Admins toggle favorites, follow creators, and create/update a unique `(userId, recipeId)` review.

```mermaid
flowchart TD
    Detail(["User on RecipeDetail Page"]) --> SocialClick{"User Clicks Social Action"}

    SocialClick -->|"Save / Bookmark"| SaveAuth{"Logged In? - Role != PUBLIC"}
    SaveAuth -->|No| AuthPrompt["Trigger Login Prompt / NotificationCard"]
    SaveAuth -->|Yes| FavExists{"Favorite Exists for userId + recipeId?"}
    FavExists -->|Yes| RemoveFav["Delete from favorites - Button = Save"]
    FavExists -->|No| AddFav["Insert into favorites - Button = Saved"]
    RemoveFav --> UpdateFavUI["Update Bookmark Count & Saved Favorites Tab"]
    AddFav --> UpdateFavUI

    SocialClick -->|"Follow Chef"| FollowAuth{"Logged In? - Role != PUBLIC"}
    FollowAuth -->|No| AuthPrompt
    FollowAuth -->|Yes| SelfCheck{"Target Author == Current User?"}
    SelfCheck -->|Yes| PreventSelf["Disable or Ignore Self-Follow"]
    SelfCheck -->|No| FollowExists{"Follow Exists for followerId + followingId?"}
    FollowExists -->|Yes| Unfollow["Delete from follows - Button = Follow"]
    FollowExists -->|No| DoFollow["Insert into follows - Button = Following"]

    SocialClick -->|"Submit Rating & Review"| RevAuth{"Logged In? - Role != PUBLIC"}
    RevAuth -->|No| AuthPrompt
    RevAuth -->|Yes| RevVal{"Rating 1..5 & Valid Input?"}
    RevVal -->|No| RevErr["Show Inline Review Validation Error"]
    RevVal -->|Yes| UpsertCheck{"Existing Review for userId + recipeId?"}
    UpsertCheck -->|Yes| UpdateRev["Update Existing Review Rating, Comment, updatedAt"]
    UpsertCheck -->|No| CreateRev["Insert New Review Record"]
    UpdateRev --> RecalcRating["Recalculate Average Rating & Show Success Toast"]
    CreateRev --> RecalcRating

    SocialClick -->|"Delete Any Review"| AdminRevCheck{"Role == ADMIN?"}
    AdminRevCheck -->|No| HideTrash["Trash Button Hidden - Backend Returns 403"]
    AdminRevCheck -->|Yes| DeleteRev["DELETE /reviews/:id - Remove Review & Update Rating"]
```

---

## 6. Content Moderation Pipeline & Entity State Lifecycle (`US-08`)

Covers the end-to-end flagging workflow between Members and Admins alongside the formal status state machines that preserve `recipe_reports` audit history via soft hiding (`RecipeStatus: PUBLISHED | HIDDEN`).

### 6A. Flagging & Moderation Decision Workflow

```mermaid
flowchart TD
    SpotIssue(["Member Spots Unsafe or Inappropriate Recipe"]) --> ClickReport["Click Report on RecipeDetail"]
    ClickReport --> RepAuth{"Logged In?"}
    RepAuth -->|No| RepAuthToast["Show NotificationCard - Sign In to Report"]
    RepAuth -->|Yes| OpenReportBox["Open Report Form - Select Category / Enter Reason"]
    OpenReportBox --> RepVal{"Reason Non-Empty?"}
    RepVal -->|No| RepErr["Show Inline Error: Reason Required"]
    RepVal -->|Yes| CreateReport["Create RecipeReport with status = PENDING"]
    CreateReport --> RepSuccess["Show Success Toast: Submitted to Moderators"]

    RepSuccess --> AdminQueue["Admin Opens /admin/moderation - Reports Queue"]
    AdminQueue --> InspectReport["Review Recipe Title, Reporter, Reason, Current Status"]
    InspectReport --> ModAction{"Admin Moderation Decision"}

    ModAction -->|"Hide Recipe"| ResolveHide["Set Report status = RESOLVED AND Recipe status = HIDDEN"]
    ResolveHide --> HiddenEffect["Recipe Hidden from Guest/Member Search - Audit History Preserved"]

    ModAction -->|"Dismiss Report"| DismissOnly["Set Report status = DISMISSED - Recipe Remains PUBLISHED"]

    AdminRecipes["Admin Opens Recipes Table or RecipeDetail"] --> ToggleStatus{"Recipe Current Status?"}
    ToggleStatus -->|PUBLISHED| SoftHide["Set Recipe status = HIDDEN"]
    ToggleStatus -->|HIDDEN| RestorePub["Set Recipe status = PUBLISHED"]
```

### 6B. Recipe & Report State Machines

```mermaid
stateDiagram-v2
    [*] --> PUBLISHED: Member or Admin publishes valid recipe
    PUBLISHED --> HIDDEN: Admin hides recipe via Moderation or Recipes Table
    HIDDEN --> PUBLISHED: Admin restores or republishes recipe

    state "Moderation Report Lifecycle" as ReportStates {
        [*] --> PENDING: Member submits recipe flag
        PENDING --> RESOLVED: Admin clicks Hide Recipe - recipe set to HIDDEN
        PENDING --> DISMISSED: Admin clicks Dismiss - recipe unchanged
    }
```

---

## 7. Full-Stack Request & Error Lifecycle (Target Architecture)

Illustrates the decoupled 3-tier execution path planned across Checks 2–6 (`Vue 3 + Pinia` -> `NestJS 11 REST API` -> `Prisma ORM + PostgreSQL`).

```mermaid
sequenceDiagram
    actor User as Member or Admin
    participant UI as Vue 3 UI + Pinia Store
    participant HTTP as Axios Client - api/http.ts
    participant API as NestJS Controller + Guards + Pipe
    participant SVC as NestJS Service + Prisma ORM
    participant DB as PostgreSQL

    User->>UI: Submit action - e.g. Create Recipe or Hide Reported Recipe
    UI->>UI: Run client-side validation
    alt Client validation fails
        UI-->>User: Display inline error or NotificationCard without API call
    else Client validation passes
        UI->>HTTP: Dispatch request with Bearer JWT
        HTTP->>API: HTTP POST/PATCH/DELETE + Authorization header
        API->>API: JwtAuthGuard and RolesGuard check
        alt Missing or invalid JWT
            API-->>HTTP: 401 Unauthorized
            HTTP-->>UI: Clear stale session and prompt Login
        else Wrong role or non-owner
            API-->>HTTP: 403 Forbidden or 404 on IDOR
            HTTP-->>UI: Show NotificationCard permission error
        else Guard passes
            API->>API: Global ValidationPipe with whitelist
            alt Invalid DTO payload
                API-->>HTTP: 400 Bad Request
                HTTP-->>UI: Show readable validation message
            else Valid DTO
                API->>SVC: Call domain service method
                SVC->>DB: Execute Prisma query or transaction
                alt Target entity missing
                    DB-->>SVC: null or not found
                    SVC-->>API: NotFoundException
                    API-->>HTTP: 404 Not Found
                    HTTP-->>UI: Show 404 screen or error toast
                else Success
                    DB-->>SVC: Persisted records
                    SVC-->>API: Sanitized DTO without passwordHash
                    API-->>HTTP: 200 OK or 201 Created
                    HTTP-->>UI: Update Pinia store and show success toast
                end
            end
        end
    end
```

---

## 8. Recommendations to Upgrade the Figma FigJam Board

To keep the Figma board synchronized with [SPEC.md](../SPEC.md) and ready for Checks 2–6:

1. **Add Missing Spec Flows to the Board:**
   - **404 Not Found (`US-10`):** Add a terminal/recovery flow from invalid URLs or unknown `/recipes/:id` back to Discover/Categories.
   - **Edit & Delete Recipe Ownership (`US-05`):** Add the author-or-admin decision diamond (`authorId === userId || role === ADMIN`) branching to `Edit Form`, `Delete Confirmation`, or `403 Forbidden` (currently missing from `RecipeDetail.vue` in Check 1).
   - **Dietary Tag Filtering (`US-02`):** Include dietary `tags` (`recipe_tags`) alongside Category pills and Difficulty in the discovery filter flow.
   - **Admin Category & Tag Management:** Extend the `admin-categories` view branch beyond a read-only table to include Create / Update / Delete category & tag flows.
   - **Review & Report Spec Alignment (`US-07`, `US-08`):** Align the Figma flow and future UI updates with `SPEC.md` by treating review comments as optional alongside the 1–5 star rating and adding a violation category selector to the recipe report modal.
2. **Standardize Flowchart Notation in FigJam:**
   - Group flows into **swimlanes** or color-coded zones: `Guest`, `Member`, `Admin`, and `Backend / Database`.
   - Use **diamonds** for every permission, validation, or existence check, and label every outgoing branch (`Yes` / `No`, `Valid` / `Invalid`).
   - Add explicit **HTTP status exit badges** (`400`, `401`, `403`, `404`, `409`) on backend-bound transitions so the board doubles as an API & test-plan reference.
3. **Sync Prototype Notes with Target Architecture:**
   - Note that the Check 1 UI (`HomeScreen.vue`) simulates views via reactive local state and a role preview dropdown, while Checks 2–5 migrate navigation to `vue-router` (`/`, `/login`, `/register`, `/recipes/:id`, `/admin/moderation`), state to Pinia stores, and persistence to NestJS + Prisma + PostgreSQL.
