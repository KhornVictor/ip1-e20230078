# Architectural & Design Decisions

- 2026-10-25: PostgreSQL + Prisma ORM instead of TypeORM (`ProjectProposal.pdf`): typed query client and cleaner migrations across the 10 relational entities.
- 2026-10-26: Semantic CSS theme tokens (`--primary`, `--background`, `--card`, `--border`) in `frontend/src/style.css` instead of hard-coded colors so light and dark modes stay consistent.
- 2026-10-26: Custom `NotificationCard` + `useNotification` composable instead of browser `alert()` for non-blocking client validation and error feedback.
- 2026-11-06: Soft moderation status (`RecipeStatus: PUBLISHED | HIDDEN`) instead of hard-deleting flagged recipes so `recipe_reports` audit history is preserved.
- 2026-11-16: Normalized relational mock arrays (`mockUsers`, `mockRecipes`, `mockIngredients`, `mockRecipeSteps`, `mockReviews`, `mockFavorites`, `mockFollows`, `mockRecipeReports`) in `frontend/src/assets/data/mockData.ts` instead of flat denormalized objects so frontend shapes align 1:1 with `ProjectProposal.pdf`.
- 2026-11-16: Omitted `passwordHash` from frontend `User` mock types so password hashes remain strictly backend-only.
- 2026-11-16: Single `HomeScreen.vue` composing modular `src/components/ui/` components (`AppNavbar`, `AdminSidebar`, `BreadCrumbs`, `RecipeCard`, `RecipeDetail`, `DataTable`) and reusing `CardLoginCard.vue` with a `mode` prop (`login` | `register`) instead of building separate duplicate pages per role.
