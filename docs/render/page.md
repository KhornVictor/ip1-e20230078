# CookShare — Frontend Page Rendering & UI Architecture Flowcharts

**Parent Docs:** [flowcharts.md](../flowcharts/flowcharts.md) · [security.md](../flowcharts/security.md) · [API.md](../API.md)  
**Primary Source Code:** `frontend/index.html`, `frontend/src/main.ts`, `frontend/src/App.vue`, `frontend/src/router/index.ts`, `frontend/src/layouts/`

> [!NOTE]
> This document explains how every Vue 3 page in CookShare is bootstrapped, authorized, wrapped in a layout shell, hydrated from the NestJS API, and updated on scroll and navigation.

---

## 1. End-to-End Application Boot & Page Render Pipeline

Shows the full lifecycle from `index.html` and `main.ts` startup through `router.beforeEach` session hydration, role guard resolution, layout shell selection, lazy page chunk loading, and API-driven DOM updates.

```mermaid
flowchart TD
    Browser["Browser Loads frontend/index.html with #app Mount Node"] --> MainTs["frontend/src/main.ts: createApp(App), install Pinia + Router, import ./style.css"]
    MainTs --> MountApp["App.vue Mounts Top-Level router-view"]
    MountApp --> BeforeEach["router.beforeEach Navigation Guard"]

    BeforeEach --> HydrateCheck{"authStore.hydrated Already True?"}
    HydrateCheck -->|No| RefreshBoot["hydrateAuthSessionOnce: Single-Flight POST /api/v1/auth/refresh via HttpOnly Cookie"]
    RefreshBoot -->|200 OK| SetSession["authStore.setSession sets Pinia RAM accessToken + user, hydrated = true"]
    RefreshBoot -->|401 or Network Error| ClearSession["authStore.clearSession sets PUBLIC state, hydrated = true"]
    HydrateCheck -->|Yes| RouteMetaCheck
    SetSession --> RouteMetaCheck
    ClearSession --> RouteMetaCheck

    RouteMetaCheck{"Check Route Meta Rules"}
    RouteMetaCheck -->|"guestOnly && isAuthenticated"| RedirectExplore["Redirect to /explore"]
    RouteMetaCheck -->|"requiresAuth && !isAuthenticated"| RedirectLogin["Redirect to /login?redirect=fullPath"]
    RouteMetaCheck -->|"roles Required & Missing"| RoleDenied["notifyClientError Toast -> Redirect to /explore"]
    RouteMetaCheck -->|"Authorized"| LoadChunk["Resolve Lazy Route Chunk via () => import(...)"]

    LoadChunk --> WhichLayout{"Matched Parent Layout?"}
    WhichLayout -->|"AuthLayout.vue"| RenderAuth["Render Full-Page Auth Wrapper + NotificationCard + AuthPage"]
    WhichLayout -->|"AppShellLayout.vue"| RenderShell["Render AdminSidebar (ADMIN only) + Fixed AppNavbar + Scroll Pane + BreadCrumbs (non-/explore) + Page Chunk"]

    RenderShell --> PageMount["Page Component onMounted + Reactive Watchers"]
    PageMount --> FetchLayer["requests/* -> useQueryCache.fetchWithCache -> services/* -> api/api.ts"]
    FetchLayer --> BindDOM["Update Reactive Refs (loading, items, meta) -> Render Role-Specific UI"]
```

---

## 2. Layout & Route Component Hierarchy

CookShare uses **two top-level layout shells** under `App.vue`, plus one **nested sub-layout** (`ProfileLayoutPage.vue`) for account settings and member studio links.

```mermaid
flowchart LR
    RootApp["App.vue (Root router-view)"]

    RootApp -->|"Auth Routes"| AuthLayout["AuthLayout.vue (Toast Portal + Minimal Shell)"]
    AuthLayout --> AuthLogin["/login -> AuthPage.vue (LoginScreen mode=login)"]
    AuthLayout --> AuthRegister["/register -> AuthPage.vue (LoginScreen mode=register)"]

    RootApp -->|"App Routes"| ShellLayout["AppShellLayout.vue (Fixed AppNavbar + Optional AdminSidebar + Scroll Pane + BreadCrumbs)"]

    ShellLayout --> PublicExplore["/explore -> ExplorePage.vue (Fullscreen HeroBanner + Catalog Grid)"]
    ShellLayout --> RecipeDetail["/recipes/:id -> RecipeDetailPage.vue (Detail + Role Actions + Reviews)"]
    ShellLayout --> ChefProfile["/chefs/:id -> MemberProfilePage.vue (Chef Bio + Followers + Recipes)"]
    ShellLayout --> SavedPage["/saved -> SavedRecipesPage.vue (USER, MEMBER, ADMIN)"]

    ShellLayout --> ProfileNest["/profile -> ProfileLayoutPage.vue (Account Sidebar + Nested router-view)"]
    ProfileNest --> ProfileInfo["/profile/info -> PersonalInfoPage.vue"]
    ProfileNest --> ProfileSec["/profile/security -> PrivacySecurityPage.vue"]
    ProfileNest --> ProfileSet["/profile/settings -> AccountSettingsPage.vue"]
    ProfileNest --> ProfileFeed["/profile/feedback -> SupportFeedbackPage.vue"]
    ProfileNest --> ProfileSup["/profile/support -> SupportFeedbackPage.vue"]

    ShellLayout --> MemberRecipes["/member/recipes -> MemberRecipesPage.vue (MEMBER, ADMIN)"]
    ShellLayout --> MemberNotif["/member/notifications -> MemberNotificationsPage.vue (MEMBER, ADMIN)"]

    ShellLayout --> AdminUsers["/admin/users -> AdminUsersPage.vue (ADMIN)"]
    ShellLayout --> AdminRecipes["/admin/recipes -> AdminRecipesPage.vue (ADMIN)"]
    ShellLayout --> AdminReports["/admin/reports -> AdminReportsPage.vue (ADMIN)"]
    ShellLayout --> AdminTerm["/admin/terminal -> AdminTerminalPage.vue (ADMIN)"]
```

---

## 3. AppShellLayout Viewport Geometry & Scroll-Aware Navbar Flow

`AppShellLayout.vue` locks the outer viewport to `h-screen overflow-hidden` so scrolling takes place strictly inside the styled `.thin-scrollbar` content container (`frontend/src/style.css`). A `ResizeObserver` keeps top clearance synced to the rendered header height while CSS `translateY` slides `AppNavbar.vue` out of view without causing layout shift.

```mermaid
flowchart TD
    MountShell["AppShellLayout onMounted"] --> MeasureHeader["ResizeObserver Measures AppNavbar header Height -> Sets Fixed style.paddingTop (navHeightPx)"]
    MountShell --> AttachScroll["Attach @scroll=handleContentScroll on div.flex-1.min-h-0.overflow-y-auto.thin-scrollbar"]

    ScrollEvt(["User Scrolls Inside .thin-scrollbar"]) --> ReadTop["currentTop = Math.max(0, target.scrollTop)"]
    ReadTop --> FocusCheck{"currentTop <= 16 OR header Contains Active Focus?"}

    FocusCheck -->|Yes| ShowNearTop["Set isNavbarHidden = false -> Header translate-y-0, Toast top-18, Update lastScrollTop"]
    FocusCheck -->|No| DeltaCheck{"Math.abs(currentTop - lastScrollTop) >= 8?"}

    DeltaCheck -->|No| IgnoreJitter["Ignore Micro-Scroll Jitter - Wait for Accumulated Delta >= 8px"]
    DeltaCheck -->|Yes| DirectionCheck{"delta > 0 && currentTop > navHeightPx?"}

    DirectionCheck -->|Yes - Scrolling Down| HideNav["Set isNavbarHidden = true -> AppNavbar -translate-y-full pointer-events-none, Toast Shifts to top-4"]
    DirectionCheck -->|No - Scrolling Up| RevealNav["Set isNavbarHidden = false -> AppNavbar translate-y-0, Toast Shifts Back to top-18"]

    HideNav --> SaveLast["Save lastScrollTop = currentTop"]
    RevealNav --> SaveLast

    RouteChange(["route.fullPath Changes"]) --> ResetScroll["Reset isNavbarHidden = false, lastScrollTop = 0, scrollContainerRef.scrollTop = 0"]
```

---

## 4. Page Data Hydration, Cache & 401 Recovery Cycle

Every data-driven page reads through the layered frontend stack so components stay decoupled from raw HTTP calls, duplicate parallel fetches are coalesced, and expired `15m` access tokens recover transparently.

```mermaid
flowchart TD
    PageTrigger["Page onMounted or Reactive Filter / Page / Role Watch"] --> ReqLayer["Call requests/* (recipeRequests, accountRequests, adminRequests)"]
    ReqLayer --> CacheLookup{"useQueryCache.fetchWithCache: Unexpired Entry && !force?"}

    CacheLookup -->|Cache Hit| ReturnCached["Resolve Cached Data Immediately to Page Refs"]
    CacheLookup -->|Cache Miss| InflightCheck{"Matching Promise Already in inflight Map?"}

    InflightCheck -->|Yes| SharePromise["Await Shared In-Flight Promise (Deduplicate Request)"]
    InflightCheck -->|No| RoleBranch["Select Service Endpoint by Viewer Role (PUBLIC, USER, MEMBER, ADMIN)"]

    RoleBranch --> AxiosReq["api/api.ts Request Interceptor Attaches Bearer JWT from Pinia RAM"]
    AxiosReq --> SendApi["Send Request to /api/v1/{public,user,member,admin,auth}/*"]
    SendApi --> HttpStatus{"Response Status?"}

    HttpStatus -->|"2xx OK"| RecordAudit["Log Timing & Status to apiAuditLogs -> Unwrap Response Envelope -> Store in Cache with TTL"]
    RecordAudit --> ReturnCached

    HttpStatus -->|"401 Unauthorized (!isAuthEndpoint && !_retry)"| SingleRefresh["Single-Flight POST /api/v1/auth/refresh via authClient"]
    SingleRefresh -->|Refresh OK| RotateRAM["Update Pinia RAM accessToken -> Replay Failed Request Once"]
    RotateRAM --> HttpStatus
    SingleRefresh -->|Refresh Failed| ForceLogout["authStore.clearSession() -> Propagate Error / Auth Redirect"]

    HttpStatus -->|"400 / 403 / 404 / 409 / 5XX"| ErrorToast["extractApiErrorMessage -> Display NotificationCard Error Toast"]
```

---

## 5. Route-to-Component & Role Access Matrix

| Route Path | Layout Shell | Page Component | Breadcrumb Behavior | Allowed Roles | Special Render Rules |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/login`, `/register` | `AuthLayout.vue` | `AuthPage.vue` | None (auth layout) | `PUBLIC` (`guestOnly`) | Redirects to `/explore` if already authenticated; post-login routes by role |
| `/explore` | `AppShellLayout.vue` | `ExplorePage.vue` | Hidden (`route.path !== '/explore'`) | All (`PUBLIC`–`ADMIN`) | Fullscreen `HeroBanner` (`100svh - navbar`); `PUBLIC` capped at `limit=6`, page `1`; `ADMIN` exposes `PUBLISHED`/`HIDDEN` filter |
| `/recipes/:id` | `AppShellLayout.vue` | `RecipeDetailPage.vue` | `Home > Recipe Detail` | All (`PUBLIC`–`ADMIN`) | `PUBLIC` skips reviews fetch; `ADMIN` fetches via admin endpoint; owner/`ADMIN` see edit/delete controls |
| `/chefs/:id` | `AppShellLayout.vue` | `MemberProfilePage.vue` | `Home > Chef Profile` | All (`PUBLIC`–`ADMIN`) | Shows chef profile, follower/following counts, and authored recipes |
| `/saved` | `AppShellLayout.vue` | `SavedRecipesPage.vue` | `Home > Saved Recipes` | `USER`, `MEMBER`, `ADMIN` | Guard redirects `PUBLIC` to `/login?redirect=/saved` |
| `/profile/*` | `AppShellLayout.vue` -> `ProfileLayoutPage.vue` | `PersonalInfoPage`, `PrivacySecurityPage`, `AccountSettingsPage`, `SupportFeedbackPage` | `Home > Profile > <Subpage>` | `USER`, `MEMBER`, `ADMIN` | Nested 3rd-level `<router-view />`; sidebar links filter member studio items by role |
| `/member/recipes` | `AppShellLayout.vue` | `MemberRecipesPage.vue` | `Home > Member > My Recipes` | `MEMBER`, `ADMIN` | Opens `RecipeFormModal` for authoring/editing recipes |
| `/member/notifications` | `AppShellLayout.vue` | `MemberNotificationsPage.vue` | `Home > Member > Notifications` | `MEMBER`, `ADMIN` | Unread count syncs with bell badge in `AppNavbar.vue` |
| `/admin/users`, `/admin/recipes`, `/admin/reports`, `/admin/terminal` | `AppShellLayout.vue` (with `AdminSidebar.vue`) | `AdminUsersPage`, `AdminRecipesPage`, `AdminReportsPage`, `AdminTerminalPage` | `Home > Admin > <Table>` | `ADMIN` | `AdminSidebar.vue` renders on left when `role === 'ADMIN'`; Terminal reads live `apiAuditLogs` |
| `/:pathMatch(.*)*` | Catch-all | Redirect to `/explore` | — | All | Normalizes unknown routes cleanly back to Explore |
