# AI Log

## 2026-11-16 · Home Screen, Modular UI Components & Proposal-Aligned Mock Data
Tool: Antigravity (Gemini)
Asked: Read `01_Project_Guideline.pdf`, `ProjectProposal.pdf`, `SPEC.md`, and `docs/wireframes/image.png`, then build normalized mock data in `frontend/src/assets/data/`, modular UI components in `frontend/src/components/ui/`, `HomeScreen.vue`, and the project documentation logs.
Kept: Relational TypeScript mock dataset (`frontend/src/assets/data/mockData.ts`) matching the 11 tables in `ProjectProposal.pdf`, reusable UI components (`AppButton`, `ButtonIcon`, `AppNavbar`, `AdminSidebar`, `BreadCrumbs`, `RecipeCard`, `RecipeDetail`, `RecipeFormModal`, `DataTable`), `CardLoginCard` `mode` reuse for Login and Register, and `HomeScreen.vue` covering Public, Member, and Admin wireframe flows from `docs/wireframes/image.png`.
Rejected: Duplicating separate page components per role or creating a separate registration card; omitted `passwordHash` from frontend mock user records and removed template non-null assertions in event handlers.
Checked by: Ran `npm run build` (`vue-tsc --build` + `vite build`), `npm run lint:oxlint`, and `npm run lint:eslint` in `frontend/`.

## 2026-11-16 · Hero Banner Redesign
Tool: Antigravity (Gemini)
Asked: Redesign the `HomeScreen.vue` hero section based on the provided rounded green-overlay photo banner reference with a pill CTA and frosted stat card.
Kept: Modular `frontend/src/components/ui/hero/HeroBanner.vue` component reusing `src/assets/bg.jpg`, sage/olive green gradient scrim, bottom-left headline/CTA, and bottom-right glass stat card wired to live `mockRecipes` and `mockUsers` counts.
Rejected: Hard-coding static numbers or duplicating hero markup directly inside `HomeScreen.vue`.
Checked by: Ran `npm run lint` and `npm run build` (`vue-tsc --build` + `vite build`) in `frontend/`.
