# CookShare — Recipe Pagination Flowchart Breakdown

**Parent Index:** [flowcharts.md](./flowcharts.md)  
**Related Breakdown:** [filter.md](./filter.md)  
**Specification:** [SPEC.md](../SPEC.md) (`US-01`) · **Course Milestone:** Check 6 Advanced Feature (`search` / `pagination`)

> [!NOTE]
> This document breaks down the pagination stage of **Diagram 3** in [flowcharts.md](./flowcharts.md). It covers the Check 1 client-side slice logic in `frontend/src/components/layout/HomeScreen.vue`, boundary-safety transitions when data changes, and the target server-side `GET /recipes?page=&limit=` contract.

---

## Pagination Configuration & Spec Comparison

| Property | Check 1 Prototype (`HomeScreen.vue`) | Target Spec / Checks 3–6 (`SPEC.md` & Guideline) | Notes |
| :--- | :--- | :--- | :--- |
| `currentPage` / `page` | `ref(1)` (1-based) | Query param `page` (default `1`, min `1`) | Validated as integer `>= 1` on backend |
| `pageSize` / `limit` | `6` recipes per page | `9` recipes per page (`SPEC.md` `US-01`: `> 9` triggers pagination) | Enforce upper bound on API (e.g. `max = 50`) |
| `totalPages` | `Math.max(1, Math.ceil(filteredRecipes.length / pageSize))` | `Math.max(1, Math.ceil(totalItems / limit))` | Always at least `1` so division/bounds stay valid |
| Controls Visibility | `v-if="totalPages > 1"` | Shown whenever `totalPages > 1` | Hidden when `0` or `<= 1` page of results |
| Navigation Actions | `Prev` (`currentPage--`), `Next` (`currentPage++`) | `Prev`, `Next`, optional page jump + URL query sync | `Prev` disabled at `1`; `Next` disabled at `totalPages` |

---

## 1. Client-Side Pagination & Boundary Clamp Flow

Shows how `filteredRecipes` from [filter.md](./filter.md) is sliced into `paginatedRecipes` and safely rendered without empty out-of-range pages.

```mermaid
flowchart TD
    In(["Receive filteredRecipes from Filter Pipeline"]) --> CountZero{"filteredRecipes.length == 0?"}
    CountZero -->|Yes| EmptyView["Render Empty State + Reset Filters - Hide Pagination Bar"]

    CountZero -->|No| CalcTotal["Compute totalPages = Math.max(1, Math.ceil(count / pageSize))"]
    CalcTotal --> BoundCheck{"currentPage < 1 OR currentPage > totalPages?"}

    BoundCheck -->|"currentPage < 1"| ClampMin["Clamp currentPage = 1"]
    BoundCheck -->|"currentPage > totalPages"| ClampMax["Clamp currentPage = totalPages"]
    BoundCheck -->|In Range| SlicePage

    ClampMin --> SlicePage
    ClampMax --> SlicePage

    SlicePage["Slice Window: start = (currentPage - 1) * pageSize, end = start + pageSize"]
    SlicePage --> RenderGrid["Render paginatedRecipes in RecipeCard Grid"]
    RenderGrid --> ControlsGate{"totalPages > 1?"}

    ControlsGate -->|No| HideControls["Hide Pagination Controls"]
    ControlsGate -->|Yes| RenderControls["Show Prev Button, Page X / Y Label, Next Button"]

    RenderControls --> DisableStates["Disable Prev if currentPage == 1 - Disable Next if currentPage == totalPages"]
    DisableStates --> WaitClick{"User Clicks Prev or Next?"}

    WaitClick -->|"Click Prev AND currentPage > 1"| DecPage["Decrement currentPage = currentPage - 1"]
    WaitClick -->|"Click Next AND currentPage < totalPages"| IncPage["Increment currentPage = currentPage + 1"]

    DecPage --> SlicePage
    IncPage --> SlicePage
```

---

## 2. State Synchronization When Data or Filters Change

Pagination breaks easily if `currentPage` stays at `2` when filters narrow the dataset or an Admin hides/deletes the last item on page `2`. This flow guards against stale page state.

```mermaid
flowchart TD
    Event{"State Mutation Event"}

    Event -->|"Search, Category, Tag, Difficulty, or Tab Changed"| ResetOne["Set currentPage = 1"]
    Event -->|"Reset Filters Clicked"| ResetOne

    Event -->|"Recipe Hidden by Admin or Deleted by Author"| Recalc["Recompute totalPages from Updated List"]
    Event -->|"New Recipe Created"| ResetOrStay["Prepend Recipe -> Reset to Page 1 so Author Sees It"]

    ResetOne --> ReSlice["Recompute paginatedRecipes"]
    ResetOrStay --> ReSlice

    Recalc --> CheckOverflow{"currentPage > totalPages?"}
    CheckOverflow -->|Yes| ClampLast["Set currentPage = totalPages"]
    CheckOverflow -->|No| ReSlice
    ClampLast --> ReSlice
```

---

## 3. Server-Side Pagination & Limit Enforcement (`GET /recipes`)

Models the target NestJS + Prisma pagination contract for Checks 3–6, including the Check 6 requirement to test limits and invalid boundary inputs.

```mermaid
flowchart TD
    Req(["GET /recipes?page=P&limit=L + Filter Params"]) --> DtoVal{"ValidationPipe Checks Query DTO: page int >= 1, 1 <= limit <= 50"}
    DtoVal -->|Fails| Err400["400 Bad Request - Return Validation Errors"]
    Err400 --> ToastErr["Frontend Shows NotificationCard Error"]

    DtoVal -->|Passes| BuildWhere["Build Prisma where Clause - Apply Role Visibility + Search/Category/Tag/Difficulty"]
    BuildWhere --> CalcSkip["Compute skip = (page - 1) * limit, take = limit"]
    CalcSkip --> RunTx["Prisma Transaction: findMany(where, orderBy, skip, take) AND count(where)"]

    RunTx --> ComputeMeta["Compute totalPages = Math.max(1, Math.ceil(totalItems / limit))"]
    ComputeMeta --> OverPage{"totalItems > 0 AND page > totalPages?"}

    OverPage -->|Yes| HandleOutRange["Return empty items with meta - Frontend clamps to totalPages and refetches"]
    OverPage -->|No| Return200["200 OK: items + meta(totalItems, page, limit, totalPages, hasPrev, hasNext)"]

    Return200 --> UpdateUI["Pinia Store Updates Recipes & Pagination State"]
```

---

## 4. Check 6 Acceptance Criteria & Limit Test Cases

Use these edge cases when writing Jest/Supertest (`backend/`) and Vitest (`frontend/`) tests for Check 6:

| Case | Input / Condition | Expected Result |
| :--- | :--- | :--- |
| **Below threshold** | `9` or fewer published recipes (at `limit = 9`) | `totalPages === 1`; pagination controls hidden |
| **Threshold crossed** | `10` published recipes (at `limit = 9`) | `totalPages === 2`; page `1` shows `9`, page `2` shows `1` |
| **First page boundary** | `currentPage === 1` | `Prev` button disabled; `hasPrev === false` |
| **Last page boundary** | `currentPage === totalPages` | `Next` button disabled; `hasNext === false` |
| **Invalid page query** | `GET /recipes?page=0` or `page=-1` or `page=abc` | Backend returns `400 Bad Request` |
| **Limit cap exceeded** | `GET /recipes?limit=500` (above max `50`) | Backend returns `400 Bad Request` |
| **Out-of-range page** | User on `page=2` searches keyword returning `2` matches | Frontend resets `currentPage = 1` before rendering |
| **Admin hides last item** | Last recipe on page `2` changes status to `HIDDEN` | `totalPages` drops to `1`; UI clamps `currentPage` to `1` |
