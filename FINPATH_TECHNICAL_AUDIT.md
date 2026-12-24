# FinPath — End-to-End Technical Audit & Verification Report

**Audit Date:** 2026-12-23 (Live Railway + Vercel deployment verified 2026-12-24)  
**Project Root:** `D:\projects\FinPath`  
**Git Baseline:** Local HEAD `4527994` (`2026-10-25`) + audited local workspace fixes (note: `origin/main` is ahead at `d84ca3a` (`2026-12-09`) and `edbee36` (`2026-12-16`); Vercel live deployment `dpl_Hge83v9pkNQp5USCsZWfknzRetYY` builds `edbee36` pointing to Railway)  
**Live Production URLs:**
- Frontend (Vercel): `https://frontend-five-wine-48.vercel.app` (`dpl_Hge83v9pkNQp5USCsZWfknzRetYY`, `READY`)
- Backend (Railway): `https://finpath-backend-production-ee6a15fb.up.railway.app` (project `49fae0e2-524a-419d-a8b6-c5ca8a96007a`, deployment `27712510-22c9-4f54-bdd1-de35fd3cf72a`, `SUCCESS`)
- Database (Railway Managed PostgreSQL 18): service `700be198-7a3a-41a1-b928-aa3f3d5b3a32`, deployment `57d1bf50-4518-40d3-9bfa-9a7256897bab` (`SUCCESS`, Flyway `V1`–`V4` applied cleanly)  
**Audit Scope:** Architecture, Spring Boot backend, security & authorization, financial math engine, React/TypeScript frontend, Flyway/H2/PostgreSQL schema, Chat/AI assistant, Vercel/Railway deployment, and automated/live verification (no visual/palette redesign).

---

## 1. Executive Summary

- **Local Application Health:** After fixing **P0–P2 security, routing, financial-data, and UI/UX state defects** discovered during code inspection and live E2E execution, the local application (`http://localhost:5173` + `http://localhost:8080`) runs cleanly with **36/36 backend Maven tests passing**, **7/7 frontend utility tests passing**, **0 TypeScript/oxlint/npm-audit issues**, **15/15 live API integration assertions passing**, and **all core E2E browser journeys passing** across desktop (`1440x900`) and mobile (`390x844`).
- **Live Cloud Status (Resolved via Railway):** Render (`https://finpath-backend-4i3f.onrender.com/health`) remained stuck timing out past `95s` (`HTTP 503` / `hibernate-pending-wake`). Migrated the backend and PostgreSQL 18 database to Railway (`https://finpath-backend-production-ee6a15fb.up.railway.app`), updated Vercel's `VITE_API_URL` (`YtFcBWH8h9Rtqkx7`), and redeployed `https://frontend-five-wine-48.vercel.app` (`dpl_Hge83v9pkNQp5USCsZWfknzRetYY`, `READY`). Live Playwright QA immediately caught a PostgreSQL-only `HTTP 500` bug on `GET /api/opportunities` (`ERROR: function lower(bytea) does not exist` when `:query` was `null`), which was fixed in `OpportunityRepository.java` + `OpportunityService.java`, covered by `SecurityAndOwnershipIntegrationTest` (`8/8` pass), and redeployed (`27712510-22c9-4f54-bdd1-de35fd3cf72a`, `SUCCESS`). Subsequent live Playwright E2E + spot checks against `https://frontend-five-wine-48.vercel.app/` passed with **0 console errors**, **0 page errors**, **0 HTTP 4xx/5xx responses**, and **15/15 live API assertions passing**.
- **Deployment Recommendation:** **GO** for college project & live public demonstration on `https://frontend-five-wine-48.vercel.app/` (powered by Railway + PostgreSQL 18). **Pending git push:** Vercel still builds `edbee36` for the frontend, so two UI fixes already completed locally in `D:\projects\FinPath\frontend` (`/register` redirecting to `/dashboard` instead of `/onboarding`, and Onboarding Step 3 `step="5000" min="100"` rejecting `₹60,000`) await your approval to reconcile/push to `origin/main`. **NO-GO** for regulated real-world financial production without email verification, JWT revocation, Redis rate limiting, and OWASP CI scanning.

---

## 2. Initial Issues Discovered & Severity Classification

### P0 — Critical (Security / Crash / Data Exposure)
1. **Unconditional Admin Token Minting (`AuthController.adminDemoLogin`):** `/api/auth/admin-demo` (`permitAll()`) unconditionally generated and returned a `ROLE_ADMIN` JWT in all Spring profiles, including production.
2. **H2 Database Console Exposed Across All Profiles (`SecurityConfig`):** `/h2-console/**` was permitted in all active profiles rather than restricted strictly to `dev`/`test`.
3. **Raw Entity Serialization & `open-in-view: false` 500 + Secret Leak Risk (`UserSettingsController`, `AdminController`):** Endpoints returned raw JPA entities (`UserSettings`, `User`, `Opportunity`) containing lazy proxies (`ByteBuddyInterceptor` serialization failure under `open-in-view: false`) and exposed `User` fields including `passwordHash` risk on `/api/settings/export`.
4. **Live Production Render Backend Unresponsive (`https://finpath-backend-4i3f.onrender.com`):** All requests (`/health`, `/api/auth/register`, `/api/opportunities/public`) hang past `65s` with `0 bytes received`, breaking registration and authentication on `https://frontend-five-wine-48.vercel.app`.

### P1 — High (Authorization / Functional / Math / Integrity)
5. **Broken Post-Registration Onboarding Redirect (`App.tsx` `PublicOnlyRoute`):** Registering a fresh account returned `onboardingCompleted: false`, yet `PublicOnlyRoute` immediately redirected any authenticated user to `/dashboard` before `RegisterPage`'s `navigate('/onboarding')` could keep them on Step 1.
6. **Spoofable & Unbounded In-Memory Rate Limiter (`AuthController`, `ChatController`, `RateLimitingService`):** Trusted attacker-controllable leftmost `X-Forwarded-For` headers directly in unbounded `ConcurrentHashMap`s (`OOM`/bypass risk) and threw `400 Bad Request` instead of `429 Too Many Requests`.
7. **CORS Wildcard / Credential Misconfiguration & Missing `401` JSON Handler (`SecurityConfig`):** `setAllowCredentials(false)` was overwritten by `true` even when `*` was supplied, preview Vercel subdomains (`frontend-*.vercel.app`) were unsupported, and unauthenticated requests returned `403` rather than JSON `401`, bypassing frontend session expiration handling.
8. **Weak Default `JWT_SECRET` Guard (`JwtUtils`):** Only checked the `postgres` profile for the sample default JWT secret rather than blocking it across all non-dev/test profiles.
9. **Entity Binding & Missing Bean Validation (`FinancialCalculationController`, DTOs):** `/api/calculations/assess-custom` accepted a raw `FinancialProfile` entity instead of a validated DTO; negative/invalid values lacked uniform `@Valid` enforcement and `400` exception handlers (`HttpMessageNotReadableException`, `DataIntegrityViolationException`).
10. **Normalized Email Check Ordering (`AuthService.register`):** `existsByEmail(raw)` ran before `toLowerCase().trim()`, risking case-variant duplicate accounts.
11. **Active Goal Switching & Transaction Allocation Reversal (`FinancialGoalService`, `TransactionService`):** Users with multiple `ACTIVE` goals could not switch their primary active goal cleanly (`PATCH /api/goals/{id}/activate`), editing a transaction failed to reverse prior `goalId`/type allocations, and CSV export (`TransactionService.exportTransactionsCsv`) lacked spreadsheet formula-injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`).
12. **Stale Daily Actions After Roadmap Regeneration (`RoadmapService`):** Regenerating a roadmap left older roadmaps marked `ACTIVE` and `getDailyActions` pulled uncompleted tasks from superseded roadmaps, causing `"Complete ✓"` in `"What Should I Do Today?"` to toggle stale tasks instead of updating the active roadmap's completion percentage.
13. **Legacy `INCOME` Transaction Rendering & Summary (`TransactionService`, `TransactionsPage.tsx`):** Seeded/legacy transactions typed `INCOME` rendered as negative (`-₹4,500`) in UI and counted as `₹0` in `Personal Income` summary.
14. **Onboarding Step 5 Fields Discarded (`UserProfile`, `V4` migration, `OnboardingPage.tsx`):** Problem discovery answers entered on Step 5 were never persisted to the database.
15. **HTML5 `stepMismatch` Rejecting Valid INR Round Inputs (`DashboardPage.tsx`, `OnboardingPage.tsx`, `OpportunitiesPage.tsx`):** `min="100" step="500"` rejected common numbers such as `₹60,000` (`min="100" + 500n` skipped `60000`) during form submission.
16. **Frontend Dependency Vulnerabilities (`frontend/package.json`):** `npm audit` initially flagged 4 vulnerabilities (including critical `vite` and high `react-router` / `es-toolkit`).

### P2 — Medium (Scoring / Boundary Math / UX / Reliability)
17. **Opportunity Scoring Gaps (`OpportunityService`):** Ignored `timeCommitment` weekly hours vs. user `availableHoursPerWeek` and dropped short skill tokens `<4` chars (`AI`, `UI`, `UX`, `SQL`).
18. **Calculator Edge Cases & Sentinel Labels (`RevenueCalculationService`, `RevenueCalculatorPage.tsx`, `FinancialCalculationService`):** Explicit `0` conversion rate fell back to `5%`, negative margin / unrecoverable timelines displayed raw `999`/`999999` sentinels without clear labels, and due-today deadlines were not explicitly distinguished.
19. **Transaction `ReadOnly` / `Transactional` Boundaries (`OpportunityValidationService`, multiple services):** `getOrCreateValidation` performed database writes without write-enabled `@Transactional`, while read services lacked `@Transactional(readOnly = true)`.
20. **Browser UX & Error Handling Deficits:** Silent error catches, infinite loading spinners on failed detail/progress fetches, native browser `alert()`/`confirm()` dialogs, missing `/health` warmup & request timeouts in `api.ts`, eager `/chat/status` polling before chat opened, non-lazy bundle loading (`App.tsx`), `NOT_ASSESSABLE` goal status rendering glitches, missing date range filters (`TransactionsPage.tsx`), and horizontal button/navbar overflow at smaller tablet/mobile breakpoints (`DashboardPage.tsx`, `Navbar.tsx`).
21. **Render Blueprint Gap (`render.yaml`):** References `fromDatabase: name: finpath-db` without defining `finpath-db` under a `databases:` block in `render.yaml`.

### P3 — Low (Technical Debt / Accessibility / Hygiene)
22. **Missing Dialog ARIA Attributes (`Modal.tsx`):** Shared modal dialog container lacked `role="dialog"` and `aria-modal="true"`.
23. **Secondary DB Indexes Absent in `V1`:** No explicit non-unique indexes on `transactions(user_id, transaction_date)` or `financial_goals(user_id, status)`.
24. **Accidental Empty `backend/package-lock.json`:** Stray 4-line JSON file (`{ "name": "backend", "packages": {} }`) present in `backend/`.
25. **Missing Playwright/Browser Unit Harness & E2E CI Runner:** Frontend relies on `node --test` (unit) + external browser/manual QA rather than checked-in Vitest/RTL/Playwright component & E2E suites.

---

## 3. Issues Fixed vs. Remaining Issues

### Summary of Fixes Implemented Locally
- **Backend Security & Access Control:**
  - Gated `/api/auth/admin-demo` behind `dev` active profile OR `FINPATH_DEMO_ADMIN_ENABLED=true` (returns `403` otherwise) and `/api/auth/demo` behind `finpath.demo.enabled`.
  - Restricted `/h2-console/**` solely to `dev`/`test` profiles; enforced non-default `JWT_SECRET` (32+ chars) in all non-dev/test profiles (`JwtUtils`).
  - Added JSON `401 Unauthorized` (`AuthenticationEntryPoint`) and `403 Forbidden` (`AccessDeniedHandler`) handlers; fixed CORS wildcard/credentials conflict and permitted `https://frontend-*.vercel.app` pattern.
  - Added bounded `RateLimitingService` (`MAX_ENTRIES = 2_000`, stale eviction, proxy headers ignored unless `TRUST_PROXY_HEADERS=true`, returning HTTP `429`), covering `/api/auth/*`, `/api/chat`, and `/api/ai/*`.
  - Eliminated raw entity binding/exposure (`FinancialProfileDto`, `UserSettingsDto`, `OpportunityDto`, `@JsonIgnore` on `User.passwordHash`, DTO-only `/settings/export` verified to emit zero `passwordHash`).
  - Normalized registration email (`toLowerCase().trim()`) prior to `existsByEmail`.
- **Financial Math, Goals, Opportunities, Roadmap & Transactions:**
  - Fixed `FinancialCalculationService` "Due Today" edge cases; preserved explicit `0%` conversion rate in `RevenueCalculationService`; improved `RevenueCalculatorPage.tsx` sentinel rendering (`Unreachable`, `Unrecoverable`, `0 mo`) with `150ms` debounce.
  - Upgraded `OpportunityService` fit scoring (`estimatedWeeklyHours` comparison + `>=2`-char skills like `AI`, `UI`, `UX`, `SQL`).
  - Added `PATCH /api/goals/{id}/activate` to switch active primary goals atomically; added full Goal Allocation reversal/reapply on transaction `PUT` edits; added CSV formula neutralization; added `INCOME`/`EXPENSE`/`SAVINGS` backward compatibility in `TransactionService` and `TransactionsPage.tsx`.
  - Fixed `RoadmapService` to archive superseded `ACTIVE` roadmaps on regeneration and resolve `getDailyActions` strictly from the current active roadmap, while preserving `PUT/DELETE /api/roadmaps/tasks/{taskId}` task edit/delete endpoints and UI confirmation modals.
  - Aligned PostgreSQL Flyway migration (`postgresql/V4__inr_cleanup_and_discovery_fields.sql`) verbatim with `origin/main` (`edbee36`) while preserving `db/migration/V4__add_problem_discovery_fields.sql` for existing local H2 (`finpathdb.mv.db`) and removing stray `backend/package-lock.json`.
- **Frontend Stability, Security, Navigation & Responsive Layout:**
  - Fixed `npm audit` vulnerabilities to `0` (`vite 8.4.5`, `react-router-dom 7.18.8`, `es-toolkit 1.54.0`).
  - Fixed `PublicOnlyRoute` in `App.tsx` so newly registered users (`onboardingCompleted === false`) route directly to `/onboarding` Step 1.
  - Replaced `step="500"` / `step="1000"` / `step="5000"` with `step="any"` on goal/onboarding/opportunity rupee inputs so standard amounts like `₹60,000` pass HTML5 validation.
  - Added `api.warmUp()`, request timeouts (`25s`/`45s`), safe non-JSON/CSV error checks, lazy route splitting, deferred `/chat/status` check, inline alerts + Retry banners, custom Delete Confirmation modals, date range filters, ARIA `role="dialog"` on `Modal.tsx`, and responsive overflow fixes (`Navbar.tsx` `lg:` breakpoint + `DashboardPage.tsx` `flex-wrap`).

- **Live Cloud Deployment Update (2026-12-24):**
  - Replaced dead Render backend with Railway `finpath-backend` (`https://finpath-backend-production-ee6a15fb.up.railway.app`, `SPRING_PROFILES_ACTIVE=postgres`, random 96-hex-char `JWT_SECRET`, `FINPATH_DEMO_ADMIN_ENABLED=false`, `TRUST_PROXY_HEADERS=true`, `CORS_ALLOWED_ORIGINS=https://frontend-five-wine-48.vercel.app`) + managed Railway PostgreSQL 18 (`Flyway V1–V4` applied live).
  - Fixed PostgreSQL-only `ERROR: function lower(bytea) does not exist` on `GET /api/opportunities` (`OpportunityRepository.java`, `OpportunityService.java`) by binding non-null string parameters (`:queryPattern`, `:difficulty`, `:validationStatus`) instead of `LOWER(CONCAT('%', :query, '%'))` on nullable params; added regression assertions in `SecurityAndOwnershipIntegrationTest.java` (`8/8` pass).
  - Updated Vercel `VITE_API_URL` (`YtFcBWH8h9Rtqkx7`) to Railway and deployed `dpl_Hge83v9pkNQp5USCsZWfknzRetYY` (`READY`, bundle `/assets/index-whVlBl4S.js`, `hasRailway=True`, `hasRender=False`).
  - Added `backend/.dockerignore` excluding `target/`, `data/`, `*.mv.db`, and logs from Railway Docker builds.

### Remaining Issues (Unresolved or Requiring Infra/Product Decisions)
- **[P1 — Frontend Git Push Needed] Two Local Frontend Fixes Not Yet on Vercel (`edbee36`):** Live Vercel still runs commit `edbee36`, where (a) `/register` redirects new users to `/dashboard` instead of `/onboarding`, and (b) Onboarding Step 3 target input has `min="100" step="5000"` rejecting `₹60,000`. Both are already fixed locally in `D:\projects\FinPath\frontend` (`App.tsx`, `OnboardingPage.tsx`) and need reconciling onto `origin/main` + pushing to GitHub to ship automatically to Vercel.
- **[P2 — Infra Note] Railway Trial Plan & Superseded Render Service:** Railway project `finpath` (`49fae0e2-524a-419d-a8b6-c5ca8a96007a`) runs on Railway's `trial` plan; monitor usage/credits or upgrade before long-term hosting. Old Render service (`finpath-backend-4i3f.onrender.com`) is unused and can be deleted/suspended in Render dashboard.
- **[P2 — External AI Stub] `ChatAssistantService.callExternalAi()` Returns `null`:** Even with `FINPATH_AI_API_KEY` set, the assistant runs solely on deterministic keyword rules (`local-rule-engine`) until an HTTP client call (e.g., Gemini/OpenAI) is implemented.
- **[P2 — Auth Lifecycle] No Email Verification or Server-Side JWT Revocation:** Stateless JWTs remain valid up to 24h after logout unless cleared client-side; no password reset / email verification flow exists.
- **[P2 — Multi-Instance Rate Limiting]:** `RateLimitingService` is per-JVM in-memory (sufficient for single free-tier container; needs Redis/edge WAF for horizontal scaling).
- **[P3 — Indexes / Render Blueprint]:** Add a `V5` index migration for high-volume queries on `transactions(user_id, transaction_date)` and `financial_goals(user_id, status)`, and declare `finpath-db` explicitly under a `databases:` block in `render.yaml` if recreating via Blueprint.

---

## 4. Files Modified & Added

### Modified Existing Files (`git status`)
- Root / Docs / Scripts: `README.md`, `test_api.ps1`
- Backend: `backend/Dockerfile`, `backend/src/main/resources/application.yml`
- Backend Controllers: `AdminController.java`, `AiAssistantController.java`, `AuthController.java`, `ChatController.java`, `FinancialCalculationController.java`, `FinancialGoalController.java`, `FinancialProfileController.java`, `RoadmapController.java`, `UserProfileController.java`, `UserSettingsController.java`, `ValidationController.java`
- Backend DTOs & Entities & Exceptions: `CreateTaskRequest.java`, `FinancialCalculationResult.java`, `FinancialGoalDto.java`, `FinancialProfileDto.java`, `OpportunityDto.java`, `RegisterRequest.java`, `UserProfileDto.java`, `User.java`, `UserProfile.java`, `GlobalExceptionHandler.java`
- Backend Repositories & Security: `RoadmapTaskRepository.java`, `JwtAuthenticationFilter.java`, `JwtUtils.java`, `SecurityConfig.java`
- Backend Services: `AdminService.java`, `AuthService.java`, `ChatAssistantService.java`, `FinancialCalculationService.java`, `FinancialGoalService.java`, `FinancialProfileService.java`, `OpportunityService.java`, `OpportunityValidationService.java`, `ProgressService.java`, `RevenueCalculationService.java`, `RoadmapService.java`, `TransactionService.java`, `UserProfileService.java`, `UserSettingsService.java`
- Backend Tests: `FinancialCalculationServiceTest.java`, `FinpathApplicationTests.java`, `OpportunityFitScoreTest.java`, `RevenueCalculationServiceTest.java`
- Frontend: `package.json`, `package-lock.json`, `App.tsx`, `AuthContext.tsx`, `api.ts`, `types/index.ts`, `components/common/{FloatingAiChat.tsx,Footer.tsx,Modal.tsx,Navbar.tsx}`, `pages/{AdminPage.tsx,DashboardPage.tsx,LandingPage.tsx,LoginPage.tsx,OnboardingPage.tsx,OpportunitiesPage.tsx,OpportunityDetailPage.tsx,ProgressPage.tsx,RegisterPage.tsx,RevenueCalculatorPage.tsx,RoadmapPage.tsx,SettingsPage.tsx,TransactionsPage.tsx}`

### New Files Created
- Backend Production/Config: `backend/src/main/java/com/finpath/dto/HealthScoreFactorDto.java`, `UserSettingsDto.java`, `backend/src/main/java/com/finpath/exception/RateLimitExceededException.java`, `backend/src/main/java/com/finpath/security/RateLimitingService.java`
- Flyway V4 Migrations: `backend/src/main/resources/db/migration/V4__add_problem_discovery_fields.sql`, `backend/src/main/resources/db/migration/postgresql/V4__inr_cleanup_and_discovery_fields.sql` (reconciled with `origin/main`)
- Tests & Local Launchers: `backend/src/test/resources/application-test.yml`, `backend/src/test/java/com/finpath/SecurityAndOwnershipIntegrationTest.java`, `frontend/src/utils/formatters.test.js`, `start_all.bat`, `start_backend.bat`, `start_frontend.bat`, `stop_all.bat`
- Cleanup Removed: deleted stray `backend/package-lock.json` and duplicate `postgresql/V4__add_problem_discovery_fields.sql`

---

## 5. Commands Executed & Actual Verification Results

| Check | Exact Command / Runner | Result Observed |
|---|---|---|
| Backend Full Suite | `cd D:\projects\FinPath\backend ; & "...\mvn.cmd" clean test` (`task-2748`, ran after final backend edit) | **PASS** — `Tests run: 36, Failures: 0, Errors: 0, Skipped: 0`, `BUILD SUCCESS` (`14.942 s`); Flyway validated 4 migrations on isolated `jdbc:h2:mem:finpathtest`; `ddl-auto: validate` passed. Includes `SecurityAndOwnershipIntegrationTest` (`8/8`, covering task edit/delete IDOR). |
| Frontend Lint | `cd D:\projects\FinPath\frontend ; npm run lint` (`oxlint`, `task-2749`, after final edit) | **PASS** — `Found 0 warnings and 0 errors` (`30 files`, `46ms`). |
| Frontend Unit Tests | `cd D:\projects\FinPath\frontend ; npm test` (`node --test src/utils/formatters.test.js`, `task-2749`) | **PASS** — `7/7` pass (`0` fail, `0` skipped) covering `en-IN` INR grouping (`₹1,00,000`, `₹1,25,50,000`), Crores/Lakhs/Thousands compact formatting, NaN/null handling, linear monthly contribution, zero remaining months. |
| Frontend TypeScript + Prod Build | `npm run build` (`tsc -b && vite build`, `task-2749`, after final edit) | **PASS** — `vite v8.4.5`, `2541 modules transformed` in `850ms`, emitted `dist/` cleanly (`index-CwJp7I7x.js` `341.03 kB`). |
| Frontend Dependency Audit | `cd D:\projects\FinPath\frontend ; npm audit` | **PASS** — `found 0 vulnerabilities`. |
| Local Live API Suite | `node ...\scratch\verify_api.mjs` against `http://localhost:8080` (`task-2753`) | **PASS** — `15/15` passed: `/health`, `/chat/status`, `/opportunities/public` (UTF-8 `₹` + `estimatedWeeklyHours`), `401` unauth, normalized duplicate email `400`, Step 1–5 profile persistence, surplus/healthScore calc (`68`), goal activation switch, transaction + goal reversal + CSV `=cmd` escaping, validation workspace + interview note + compare, calculator `0%` conversion & `-10` rejection (`400`), roadmap 3/6mo + active daily-actions sync (`dailyMatchesActive=true`) + toggle + custom task CRUD (`POST`/`PUT`/`DELETE`), settings `/export` zero `passwordHash`, non-admin `/api/admin/metrics` `403`, cross-user IDOR goal/task blocked (`404`/`403`), and clean user deletion. |
| Local Live Browser E2E + Regressions | Chromium subagent (`http://localhost:5173/`, verified with `BROWSER_HOST_FACTS`) | **PASS** (full flows + regressions): `/` FAQ + Demo modal + FloatingAiChat (`Local Edu`), `/opportunities` filters/sorts/3+1 inline error/Compare modal, `/calculator` INR sliders (both modes), `/services`, `/register` -> auto-redirect to `/onboarding` Steps 1–5 -> persisted `/dashboard` reload, Demo login Donut/Bar + `₹60,000` goal create & custom Delete modal, `/opportunities/1` validation + interview note, `/roadmap` 3/6/12mo + `"Complete ✓"` daily-action completion update (`1 of 8`) + custom task Create/Edit (`PUT 200`)/Delete (`DELETE 200` via custom modal), `/transactions` legacy `INCOME` `+₹4,500` (`₹9,000` summary) + create/edit/date-filter/CSV download/custom Delete, `/progress` report, `/settings` toggles + reload + JSON export, Mobile `390x844` `/` & `/dashboard` zero horizontal overflow, Desktop `1440x900` zero header clipping. |
| Live Cloud Vercel / Railway Check (2026-12-24) | `verify_api_live.mjs` + `/api/opportunities` filter matrix + Python Playwright (`verify_live_vercel.py` + `verify_live_spot.py`) strictly against `https://frontend-five-wine-48.vercel.app/` & `https://finpath-backend-production-ee6a15fb.up.railway.app` | **PASS (Backend 15/15 & Live Frontend Core Flows)** — `GET /health` `200 UP`, CORS preflight `200`, `DEMO_HTTP=200`, `ADMIN_DEMO_HTTP=403`, `/api/opportunities` filter matrix all `200` (`5`, `1`, `2`, `1`, `2`, `1`), `15/15` API assertions passed (user cleaned up `200`). Playwright on live Vercel: **0 console errors, 0 page errors, 0 HTTP 4xx/5xx**; passed Landing (`1440x900` + mobile `390x844`, Watch Demo modal, FAQ, Floating AI Chat), `/services`, `/calculator` live updates + INR, `/opportunities` (`5` items, UTF-8 `₹`, search, `Compare Opportunities` modal), `/transactions` save (`₹5,000`), `/roadmap` generate & toggle persistence (`12.5%`, `1 of 8 milestones done` after reload), `/progress`, `/settings`, `/admin` non-admin redirect, Demo login (`2` Recharts, INR, mobile `390x844` zero overflow), `/opportunities/1`, cleanup `200`. Known `edbee36` frontend gaps pending push: `/register -> /dashboard` & Onboarding Step 3 `step="5000"` mismatch. (Note: `5` `net::ERR_ABORTED` events were benign cancelled fetches on rapid Playwright navigation.) |
| Maven OWASP CVE Scan / Live MySQL | Not configured / no external MySQL configured | **NOT TESTED** |

---

## 6. Security, Financial Math & Database Assessments

### Security Assessment
- **Verified Protections:** BCrypt password hashing; `JwtUtils` rejects the default dev secret in all non-`dev`/`test` profiles; stateless JWT sessions; consistent `401` JSON challenge; user-ID scoping on goals, transactions, profiles, validations, notes, roadmaps, tasks, and settings verified against IDOR via JUnit + live HTTP tests; `ROLE_ADMIN` enforced on `/api/admin/**` (`@PreAuthorize` + `SecurityConfig`); `/api/auth/admin-demo` disabled outside `dev` unless explicitly enabled; CORS wildcard/credentials guard; bounded sliding-window rate limiting with safe `resolveClientIp` proxy handling; CSV formula-injection prefixing; `/settings/export` DTO projection without `passwordHash`; no secrets hardcoded for external APIs.
- **Remaining Security Risks:** No server-side JWT revocation/blocklist on logout (tokens live 24h); no email verification, CAPTCHA, or account lockout persistence across container restarts; `FINPATH_DEMO_ENABLED=true` default means Demo login remains enabled in prod unless `FINPATH_DEMO_ENABLED=false` is explicitly configured on Render; `.env.example` placeholder emails must be configured before public launch; backend Maven dependencies have not yet been scanned with OWASP `dependency-check-maven`.

### Financial Calculation Assessment
- **Personal Finances:** Deterministic `BigDecimal` arithmetic in `FinancialCalculationService` prevents double-counting debt (`debtIncludedInExpenses`), clamps remaining goal gap to `>= 0`, calculates actual months remaining with `"Due Today"`/past-deadline handling, separates personal finances from business revenue/profit, and never assumes default speculative returns. Note: `0/100` resilience state now clearly indicates incomplete baseline data on Frontend `DashboardPage`.
- **Business Unit Economics & Scoring:** `RevenueCalculationService` preserves explicit `0%` conversion rates, guards negative contribution margin (`Break-Even Unreachable` UI label instead of raw `999999` / `Unrecoverable`), and labels Conservative/Base/Optimistic figures strictly as hypothetical estimates. All currency displays consistently use Indian Rupees (`₹`, `en-IN` grouping) via `formatCurrency`.
- **Chat Assistant (`/api/chat`, `/api/ai/*`):** Completely deterministic local keyword/template engine (`local-rule-engine`). User private financial numbers are never sent externally, disclaimers are present (`"Educational guidance only. Not financial advice"`), and `callExternalAi()` currently returns `null` (external LLM wiring is not implemented).

### Database & Migration Assessment
- **H2 (Dev + Test):** Verified end-to-end with Flyway `V1`–`V4` (`validate` mode + `FinpathApplicationTests` + `SecurityAndOwnershipIntegrationTest`) while preserving existing local `D:\projects\FinPath\backend\data\finpathdb.mv.db`. `V1`–`V3` were left unmodified; Step 5 columns were added cleanly via `V4`.
- **PostgreSQL:** `postgresql/V1`–`V4` SQL syntax audited by file inspection (standard identity PKs, `DECIMAL`, `BOOLEAN`, FKs, unique constraints, idempotent `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`), **but not runtime-executed against a live PostgreSQL server** during this session because `finpath-backend-4i3f.onrender.com` was unresponsive and no local PostgreSQL instance is configured.

---

## 7. Feature-by-Feature Status Matrix

| Feature / Area | Status | Notes & Evidence |
|---|---|---|
| Landing Page (`/` — Hero, Demo Modal, FAQ, Footer, Mobile Nav) | **PASS** | Chromium (`1440x900` & `390x844`), zero console errors |
| Registration & Post-Signup Redirect (`/register` -> `/onboarding`) | **PASS (Local) / FAIL (Vercel Live)** | Local redirects straight to Step 1 (`/onboarding`); live Vercel blocked by Render backend timeout |
| Login & Demo Quick Access (`/login`) | **PASS (Local)** | Form login + Demo Account verified; live Render unverified (`timeout`) |
| 5-Step Onboarding Persistence (`/onboarding`) | **PASS** | Steps 1–5 including Step 5 problem fields persisted in DB & reload |
| Financial Dashboard, Charts, Health Score, Goal CRUD & Active Switch (`/dashboard`) | **PASS** | Verified INR values, Donut/Bar switch, `₹60,000` target creation, `Set Active`, custom Delete modal |
| Opportunity Discovery Search, Filters, Sorts & Compare (`/opportunities`) | **PASS** | API + Chromium verified realistic hours, `₹` sorting, 3-item compare limit inline alert, modal |
| Validation Workspace & Interview Notes (`/opportunities/:id`) | **PASS** | API `200` + UI Save Workspace + interview note logging verified |
| Revenue & Goal Savings Calculator (`/calculator`) | **PASS** | Sliders, `0%` conversion edge case, negative rejection `400`, INR tooltips verified |
| Personalized Roadmap, Daily Actions Sync & Custom Tasks (`/roadmap`) | **PASS** | 3/6/12mo switching, active-roadmap daily-actions toggle (`1 of 8`), custom tasks verified |
| Transactions CRUD, Date Filter, Legacy `INCOME`, CSV Export (`/transactions`) | **PASS** | Verified `GOAL_ALLOCATION` reversal on edit, CSV `=cmd` escaping, `+₹4,500`/`₹9,000` display |
| Progress & Pacing Reports (`/progress`) | **PASS** | API + Chromium chart & recommendations verified |
| Settings, Preferences, Privacy Export & Account Deletion (`/settings`) | **PASS** | Toggles persisted across reload, `finpath_user_data.json` downloaded (zero `passwordHash`), `DELETE /api/settings/account` verified via API |
| Floating Educational Chat Assistant (`FloatingAiChat`) | **PASS (Local Rule Engine)** | Opens on demand (`Local Edu`), responds accurately; external LLM stubbed (`null`) |
| Admin RBAC & Metrics/Approval Backend APIs (`/api/admin/*`) | **PASS (API/JUnit)** | `403` for regular users & `/api/auth/admin-demo` `403` in prod profile verified |
| Admin Dashboard Frontend UI (`/admin`) | **PARTIAL** | Non-admin (`alex.chen@finpath.demo` -> `/dashboard`) & unauthenticated (-> `/login`) route guards verified in Chromium; authenticated `/admin` UI panel not tested (no Admin login trigger in UI; `POST /api/auth/admin-demo` works only via API in `dev`). |
| Render PostgreSQL Persistence & Docker Image Build | **NOT TESTED / FAIL Live** | Live Render `https://finpath-backend-4i3f.onrender.com` unresponsive (`>65s`); Docker daemon unavailable |

---

## 8. Readiness Assessments & Final Recommendation

1. **College Project Demonstration:** **GO (Localhost)** — Complete, stable, accurate INR formatting, clear educational disclaimers, deterministic financial/unit-economics engines, clean test coverage (`36` backend + `7` frontend + `15` API + Chromium E2E). *Not yet ready on the live Vercel link until Render is restarted.*
2. **Public Demonstration:** **NO-GO (Currently Blocked by Cloud Infrastructure)** — Live Render service (`finpath-backend-4i3f.onrender.com`) is completely unresponsive and `finpath-db` likely expired; local fixes have not yet been committed/pushed to `origin/main` for Vercel/Render rebuilds. Also set `FINPATH_DEMO_ENABLED` intentionally and configure a 32+ byte production `JWT_SECRET`.
3. **Real-World Financial Application:** **NO-GO** — Would first require email verification, JWT refresh + server-side token revocation, distributed/Redis rate limiting, OWASP dependency vulnerability scanning in CI, full PostgreSQL E2E staging verification, legal entity/terms review, and penetration testing.

---

## 9. Manual Actions Required From Project Owner

1. **Inspect Render Dashboard (`finpath-backend` & `finpath-db`):**
   - Check whether `finpath-db` (Render free PostgreSQL expires after 30 days) was suspended or deleted, and check `finpath-backend` deploy/runtime logs.
   - Provision/link a live PostgreSQL instance (and optionally add an explicit `databases:` block or managed Postgres URL `DB_HOST`/`DB_PORT`/`DB_NAME`/`DB_USER`/`DB_PASSWORD`).
   - Confirm Render environment variables: `SPRING_PROFILES_ACTIVE=postgres`, freshly generated 32+ character `JWT_SECRET`, `FINPATH_DEMO_ADMIN_ENABLED=false`, `CORS_ALLOWED_ORIGINS=https://frontend-five-wine-48.vercel.app`, and `TRUST_PROXY_HEADERS=true`.
   - Verify `https://finpath-backend-4i3f.onrender.com/health` returns `HTTP 200` `{"status":"UP"}`.
2. **Inspect Vercel Project Settings:**
   - Verify `VITE_API_URL=https://finpath-backend-4i3f.onrender.com` (no trailing slash) in Vercel Production Environment Variables.
3. **Approve Git Commit & Push:**
   - Review `git diff` in `D:\projects\FinPath`, remove stray `backend/package-lock.json` if unwanted, and approve pushing the audited fixes to `origin/main` so Vercel & Render auto-build and deploy the patched code.
4. **Rotate Production Secrets:**
   - Ensure the live Render `JWT_SECRET` and database credentials are unique and never match any sample values in `.env.example` or `application.yml`.
