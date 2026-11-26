# Check 1
Tag: check-1   Commit: <pending>

## Done (copy the checklist, tick what works)
- [x] `docs/SPEC.md`: 6–10 user stories with acceptance criteria, at least 2 roles (10 stories `US-01` to `US-10`; Guest, Member, Admin roles)
- [x] Wireframes for the main screens in `docs/wireframes/` (`image.png` and `Internet Programming.bmpr`)
- [x] `frontend/` builds cleanly with `npm run build` (`vue-tsc --build` + `vite build`) and passes `npm run lint`
- [x] First static screens built from the spec (`LoginScreen.vue`, `HomeScreen.vue`, modular `src/components/ui/*`, mock data in `src/assets/data/mockData.ts`)
- [x] `AI_LOG.md` and `DECISIONS.md` have real entries
- [ ] Small commits with meaningful messages, tag `check-1` pushed (not done yet because local changes still need to be committed in small chunks and tagged `check-1`)

## AI use this period (2-3 main AI_LOG entries)
- **2026-11-16 · Home Screen, Modular UI Components & Proposal-Aligned Mock Data**: Generated relational mock data in `frontend/src/assets/data/mockData.ts` from `ProjectProposal.pdf`, modular UI primitives in `frontend/src/components/ui/`, and `HomeScreen.vue` matching `docs/wireframes/image.png`, then verified with `vue-tsc`, `vite build`, `oxlint`, and `eslint`.

## One decision I made and why
- Kept mock data normalized by entity (`users`, `categories`, `recipes`, `ingredients`, `recipeSteps`, `tags`, `recipeTags`, `reviews`, `favorites`, `follows`, `recipeReports`) and composed `HomeScreen.vue` from reusable `src/components/ui/` components instead of hard-coding separate views per role. This avoids duplicated UI code and makes migrating to Pinia stores and the NestJS + Prisma API straightforward in Check 2–4.

## What I would show if asked to explain one thing
- Open `frontend/src/components/layout/HomeScreen.vue` and `frontend/src/assets/data/mockData.ts` to show how one reactive relational dataset drives Public discovery cards (`RecipeCard`), the detail view (`RecipeDetail` with ingredients, ordered steps, and reviews), and Admin moderation tables (`DataTable` + `AdminSidebar`) based on the active `role`.
