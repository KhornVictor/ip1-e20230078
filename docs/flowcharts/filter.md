# CookShare — Recipe Search, Filter & Sort Flowchart Breakdown

**Parent Index:** [flowcharts.md](./flowcharts.md)  
**Related Breakdown:** [paganation.md](./paganation.md)  
**Specification:** [SPEC.md](../SPEC.md) (`US-01`, `US-02`) · **Implementation:** `frontend/src/components/layout/HomeScreen.vue`

> [!NOTE]
> This document breaks down the filtering and sorting stage of **Diagram 3** in [flowcharts.md](./flowcharts.md). It models both the active Check 1 client-side implementation in `HomeScreen.vue` and the target server-side query flow (`GET /recipes`) for Checks 3–6.

---

## Filter State & Controls Inventory

| State / Control | Component / Source | Allowed Values | Behavior | Spec / Code Status |
| :--- | :--- | :--- | :--- | :--- |
| `role` | `HomeScreen.vue` / Auth Store | `'PUBLIC' \| 'MEMBER' \| 'ADMIN'` | Hides `status = 'HIDDEN'` recipes unless `role === 'ADMIN'` | Implemented + Target |
| `navTab` | `AppNavbar.vue` | `'discover' \| 'saved'` | `'saved'` restricts list to current user's `favorites` | Implemented + Target |
| `searchQuery` | `AppNavbar.vue` | Free text (`string`) | Case-insensitive match across `title`, `description`, or `ingredients[].name` | Implemented + Target |
| `selectedCategory` | `HomeScreen.vue` (Category Strip) | `'all'` or `category.id` | Filters by `recipe.categoryId` and resets `currentPage = 1` | Implemented + Target |
| `selectedTagIds` | Dietary Tag Strip (`US-02`) | `string[]` / `'all'` | Filters via `recipe_tags` junction (`Tag` entities in `mockData.ts`) | Planned (`SPEC.md` `US-02`) |
| `selectedDifficulty` | `HomeScreen.vue` (`<select>`) | `'ALL' \| 'EASY' \| 'MEDIUM' \| 'HARD'` | Exact match on `recipe.difficulty` | Implemented + Target |
| `sortBy` | `HomeScreen.vue` (`<select>`) | `'latest' \| 'rating' \| 'saves' \| 'time'` | Orders filtered results before pagination slicing | Implemented + Target |

---

## 1. Complete Client-Side Filter & Sort Pipeline

Follows the exact evaluation order used by `filteredRecipes` in `HomeScreen.vue`, extended with the `US-02` dietary tag check.

```mermaid
flowchart TD
    Start(["Start Filter Evaluation"]) --> LoadSource["Read recipes, ingredients, reviews, favorites, recipeTags"]
    LoadSource --> RoleGate{"Viewer role == ADMIN?"}

    RoleGate -->|Yes| KeepAllStatus["Keep PUBLISHED and HIDDEN recipes"]
    RoleGate -->|No| KeepPublished["Exclude status == HIDDEN - keep PUBLISHED only"]

    KeepAllStatus --> TabGate
    KeepPublished --> TabGate

    TabGate{"navTab == saved?"}
    TabGate -->|Yes| AuthCheck{"role == PUBLIC?"}
    AuthCheck -->|Yes| BlockSaved["Show NotificationCard info - return to Discover"]
    AuthCheck -->|No| MatchFav["Keep recipes where favorites has activeUserId + recipe.id"]
    TabGate -->|No| CatGate

    MatchFav --> CatGate{"selectedCategory != all?"}
    CatGate -->|Yes| MatchCat["Keep recipes where recipe.categoryId == selectedCategory"]
    CatGate -->|No| TagGate
    MatchCat --> TagGate

    TagGate{"Dietary Tag filter active? - US-02"}
    TagGate -->|Yes| MatchTag["Keep recipes linked in recipe_tags to selected tag"]
    TagGate -->|No| DiffGate
    MatchTag --> DiffGate

    DiffGate{"selectedDifficulty != ALL?"}
    DiffGate -->|Yes| MatchDiff["Keep recipes where recipe.difficulty == selectedDifficulty"]
    DiffGate -->|No| SearchGate
    MatchDiff --> SearchGate

    SearchGate{"Trimmed searchQuery non-empty?"}
    SearchGate -->|No| SortSwitch
    SearchGate -->|Yes| MatchQuery["Keep if query matches title, description, OR any ingredient.name"]

    MatchQuery --> SortSwitch{"sortBy selection?"}
    SortSwitch -->|"latest"| SortLatest["Sort by createdAt DESC"]
    SortSwitch -->|"rating"| SortRating["Sort by average review rating DESC"]
    SortSwitch -->|"saves"| SortSaves["Sort by favorite count DESC"]
    SortSwitch -->|"time"| SortTime["Sort by cookingTimeMinutes ASC"]

    SortLatest --> CountCheck
    SortRating --> CountCheck
    SortSaves --> CountCheck
    SortTime --> CountCheck

    CountCheck{"filteredRecipes.length == 0?"}
    CountCheck -->|Yes| EmptyUI["Show Empty State Card + Reset Filters button"]
    EmptyUI -->|"User clicks Reset Filters"| ResetAction["Set searchQuery = empty, category = all, difficulty = ALL, navTab = discover, currentPage = 1"]
    ResetAction --> Start

    CountCheck -->|No| ToPagination(["Pass filteredRecipes to Pagination Flow"])
```

---

## 2. User Filter Interaction & Page-Reset Flow

Whenever a user updates a filter, pagination must stay valid so the user is never left on an empty page `2` after narrowing results to `<= 1` page.

```mermaid
flowchart TD
    Trigger{"Filter Control Triggered"}

    Trigger -->|"Type in Search Bar"| UpdateQuery["Update searchQuery"]
    Trigger -->|"Click Category Pill"| UpdateCat["Update selectedCategory"]
    Trigger -->|"Select Dietary Tag"| UpdateTag["Update selectedTagIds"]
    Trigger -->|"Select Difficulty"| UpdateDiff["Update selectedDifficulty"]
    Trigger -->|"Switch Discover / Saved Tab"| CheckTabAuth{"Saved tab AND Guest?"}

    CheckTabAuth -->|Yes| PromptLogin["Trigger NotificationCard - keep Discover"]
    CheckTabAuth -->|No| UpdateTab["Update navTab"]

    UpdateQuery --> ResetPage["Reset currentPage = 1"]
    UpdateCat --> ResetPage
    UpdateTag --> ResetPage
    UpdateDiff --> ResetPage
    UpdateTab --> ResetPage

    Trigger -->|"Change Sort Order"| UpdateSort["Update sortBy - optionally reset currentPage = 1"]
    UpdateSort --> Recompute

    ResetPage --> Recompute["Recompute filteredRecipes and totalPages"]
    Recompute --> RenderResults["Render Page 1 Grid or Empty State"]
```

---

## 3. Target Backend Search & Filter Flow (`GET /recipes`)

Models how filtering moves from in-memory mock arrays (Check 1) to NestJS + Prisma + PostgreSQL (Checks 3–6), including query validation and role-enforced visibility.

```mermaid
sequenceDiagram
    actor User as Guest, Member, or Admin
    participant UI as Home / Discover View
    participant Store as Pinia Recipe Store
    participant API as NestJS RecipesController + ValidationPipe
    participant SVC as RecipesService + Prisma ORM
    participant DB as PostgreSQL

    User->>UI: Change search, category, tag, difficulty, or sort
    UI->>Store: Dispatch fetchRecipes with reset page = 1
    Store->>API: GET /recipes?q=...&categoryId=...&tag=...&difficulty=...&sort=...&page=1&limit=9
    API->>API: Validate Query DTO with whitelist and enum checks
    alt Invalid query parameter - e.g. invalid difficulty or negative page
        API-->>Store: 400 Bad Request
        Store-->>UI: Display NotificationCard validation message
    else Valid query DTO
        API->>API: Inspect optional JWT to resolve viewer role
        API->>SVC: Call findAll with filter DTO and viewerRole
        SVC->>SVC: Force status = PUBLISHED unless viewerRole == ADMIN
        SVC->>DB: Run Prisma findMany with title/description/ingredients filter + count
        DB-->>SVC: Matched recipe rows + total count
        SVC-->>API: Return paginated items + filter metadata
        API-->>Store: 200 OK
        Store-->>UI: Render RecipeCard grid or Empty State with Reset Filters
    end
```

---

## Implementation Notes & Check 1 Gaps

1. **Ingredient-Level Search (`US-01`):** `HomeScreen.vue` already matches `searchQuery` against `ingredients[].name` in addition to `title` and `description`. On the Prisma backend, preserve this using a nested relation filter (`ingredients: { some: { name: { contains: q, mode: 'insensitive' } } }`).
2. **Page Reset Gap in Check 1 (`HomeScreen.vue`):** Clicking a category pill or switching `navTab` resets `currentPage = 1`, and `resetFilters()` resets `currentPage = 1`, but typing into `searchQuery` or changing `selectedDifficulty` via `v-model` does not yet watch and reset `currentPage = 1`. Adding a watcher on `[searchQuery, selectedDifficulty, selectedTags]` prevents out-of-range pages.
3. **Dietary Tags (`US-02`):** `mockTags` and `mockRecipeTags` are defined in `frontend/src/assets/data/mockData.ts`, but tag filter pills are not yet rendered in `HomeScreen.vue`.
