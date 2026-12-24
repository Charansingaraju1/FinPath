# FinPath — Your Financial Journey, Simplified

> **"Small steps. Bigger possibilities."**  
> Plan your finances, discover real opportunities, and build a future that's on your terms.

FinPath is a full-stack financial planning and opportunity execution web application tailored for students, young professionals, freelancers, and aspiring entrepreneurs. It bridges personal budget analysis with practical, market-validated problem discovery, revenue feasibility modeling, and milestone-driven execution roadmaps.

---

## 1. Visual Design & Theme Tokens

FinPath follows a warm, welcoming editorial aesthetic with accessible contrast and custom vector branding:

| Token Name | Hex Code | Purpose |
| :--- | :--- | :--- |
| **Primary Terracotta** | `#C74634` | Primary brand accent, CTA buttons, active state indicators |
| **Deep Terracotta** | `#9E3529` | Button hover states, emphasized badges, strong highlights |
| **Warm Cream** | `#F6E9D8` | Main site background, top navigation header bar |
| **Soft Cream** | `#FBF5EC` | Hero background, subtle surface transitions |
| **Ivory Card** | `#FFF9F1` | Rounded card containers, metric panels, modals |
| **Espresso Text** | `#49362E` | Headlines, primary text, prominent figures |
| **Secondary Text** | `#79675E` | Subtitles, supporting copy, captions, timestamps |
| **Peach Beige** | `#E7BFA9` | Decorative accents, selection highlights, pill borders |
| **Dusty Rose** | `#D9A28F` | Borders, subtle divider lines, active step markers |
| **Success Green** | `#356B4B` | Surplus indicators, positive cash flow, on-track progress |
| **Sage Surface** | `#DCE8DE` | Positive financial progress badges, growth tags |
| **Border Tone** | `#E5D8CB` | Structural card borders and table dividers |

### Typography
- **Headlines & Display:** `DM Serif Display` / `Playfair Display` (serif)
- **Body, Inputs & Analytics:** `Inter` (clean sans-serif)

---

## 2. Architecture & Technology Stack

```
                              ┌──────────────────────────────────────────────────┐
                              │                 FinPath Client                   │
                              │ React 19 + TypeScript + Vite + Tailwind CSS v4  │
                              │  Recharts + React Router v7 + Lucide Icons       │
                              └────────────────────────┬─────────────────────────┘
                                                       │  /api (Proxy :5173 -> :8080)
                                                       ▼
                              ┌──────────────────────────────────────────────────┐
                              │            Spring Boot 3.3.4 (Java 21)           │
                              │ Controllers │ Services │ Repositories │ Entities │
                              │   Spring Security + JJWT + Bean Validation       │
                              └────────────────────────┬─────────────────────────┘
                                                       │
                              ┌────────────────────────┴─────────────────────────┐
                              ▼                                                  ▼
             ┌───────────────────────────────────┐             ┌───────────────────────────────────┐
             │         Flyway Migrations         │             │      Persistent Storage Engine    │
             │   V1: 14 Relational Data Tables   │             │   ./data/finpathdb (MySQL mode)   │
             │   V2: Curated Opportunities Seed  │             │   Directly MySQL 8 compatible     │
             └───────────────────────────────────┘             └───────────────────────────────────┘
```

### Full-Stack Exam Project Compliance
- **Spring Boot Architectural Tiers:** Strict separation of `RestController`, `Service`, `Repository`, `Entity`, and `DTO` layers. No monolithic collapses.
- **Database Persistence:** JPA/Hibernate entity relationships, foreign key constraints, indexes, timestamps, and schema migrations via Flyway.
- **Validation:** Jakarta validation (`@Valid`, `@NotBlank`, `@Positive`, `@NotNull`, `@Min`) at all API entry boundaries.
- **Error Handling:** Centralized `@ControllerAdvice` (`GlobalExceptionHandler`) emitting consistent structured error responses.
- **User Data Isolation:** Every private entity (goals, financial profile, roadmaps, transactions, validations) is strictly scoped to the authenticated user ID extracted from verified JWT tokens. Never trusts unverified request parameters.

---

## 3. Directory Structure

```
scratch/finpath/
├── backend/
│   ├── pom.xml                                   # Maven build configuration
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/com/finpath/
│   │   │   │   ├── controller/                   # 14 REST Controllers
│   │   │   │   ├── dto/                          # Request, Response & Validation DTOs
│   │   │   │   ├── entity/                       # 14 JPA Relational Entities
│   │   │   │   ├── exception/                    # GlobalExceptionHandler & Custom Exceptions
│   │   │   │   ├── repository/                   # 14 Spring Data Repositories
│   │   │   │   ├── security/                     # SecurityConfig, JwtUtils, UserDetailsService
│   │   │   │   └── service/                      # Core business & calculation engines
│   │   │   └── resources/
│   │   │       ├── application.yml               # Dev & MySQL profiles, Flyway config
│   │   │       └── db/migration/
│   │   │           ├── V1__init_schema.sql       # 13 relational tables & constraints
│   │   │           └── V2__seed_initial_data.sql # Curated opportunities seed data
│   │   └── test/java/com/finpath/                # 17 Unit & SpringBoot tests
│   └── data/                                     # Persistent database storage
└── frontend/
    ├── index.html                                # SEO meta tags, Google Fonts, Brand Favicon
    ├── package.json                              # Vite, React 19, Recharts, Lucide, Tailwind v4
    ├── tsconfig.json                             # TypeScript bundler configuration
    ├── vite.config.ts                            # @tailwindcss/vite + /api backend proxy
    └── src/
        ├── components/
        │   └── common/                           # Logo, Navbar, Footer, Modal
        ├── context/
        │   └── AuthContext.tsx                   # Auth state, login/register, demo user helper
        ├── pages/                                # 13 fully functional pages
        │   ├── LandingPage.tsx                   # Hero illustration, How it works, Roadmap preview
        │   ├── LoginPage.tsx                     # Form validation + Demo User button
        │   ├── RegisterPage.tsx                  # Account creation
        │   ├── OnboardingPage.tsx                # 5-step interactive financial onboarding
        │   ├── DashboardPage.tsx                 # 6 metric cards, charts, daily priorities
        │   ├── OpportunitiesPage.tsx             # Problem search, fit scores, compare modal
        │   ├── OpportunityDetailPage.tsx         # Validation workspace & interview logs
        │   ├── RevenueCalculatorPage.tsx         # Unit economics & 3-scenario feasibility
        │   ├── RoadmapPage.tsx                   # 3/6/12-mo timeline, stages & task completion
        │   ├── TransactionsPage.tsx              # Cash flow ledger, CSV export, delete modals
        │   ├── ProgressPage.tsx                  # Pacing report & strategic recommendations
        │   ├── SettingsPage.tsx                  # Profile, theme, data export, deletion
        │   └── AdminPage.tsx                     # Moderation table & aggregate metrics
        ├── services/
        │   └── api.ts                            # Typed HTTP client with JWT injection
        └── types/
            └── index.ts                          # Comprehensive TypeScript contracts
```

---

## 4. Getting Started & Running Locally

### Prerequisites
- **Java:** JDK 21+ (`java -version`)
- **Maven:** 3.9+ (`mvn -version`)
- **Node.js:** 18+ or 20+ (`node -v`)
- **npm:** 9+ (`npm -v`)

### Backend Setup
1. Open a terminal in `scratch/finpath/backend`.
2. Run database migrations and compile:
   ```bash
   mvn clean compile
   ```
3. Run automated tests (17 tests covering financial formulas, scoring, and context):
   ```bash
   mvn test
   ```
4. Start the Spring Boot backend server (default port `8080`):
   ```bash
   mvn spring-boot:run
   ```

### Frontend Setup
1. Open a second terminal in `scratch/finpath/frontend`.
2. Install npm dependencies (if not already installed):
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
4. Open your browser at **`http://localhost:5173`**.

---

## 5. Walkthrough of Verified Capabilities

To immediately test the entire product without manual registration, log in using the pre-configured demo user or explore the features below:

1. **Personalized Financial Dashboard (`/dashboard`):**
   - Personal cash flow metrics (Take-home income, expenses, monthly surplus, liquid savings, active target, remaining gap).
   - **Financial Health Indicator (100-pt resilience model):** Transparently itemized into Emergency Reserve (30 pts), Monthly Cash Flow (30 pts), Debt Burden (25 pts), and Goal Pacing (15 pts) with modal explaining exact formulas.
   - **Goal Planner Modal:** Full CRUD management (create, view, edit, delete goals, set primary goal) with real-time monthly contribution formula preview and ambitious target alerts.
   - Interactive Monthly Expense Split chart with instant Donut vs Bar switch.
2. **Interactive Calculator (`/calculator`):**
   - **Goal Savings & Timeline Model:** Test target amounts, starting balance, monthly contributions, and target timelines across Conservative (4.5% liquid/FD), Base (8.0% balanced index), and Optimistic (12.0% equity) compounding scenarios with transparent mathematical formulas.
   - **Opportunity Unit Economics Model:** Test pricing, client volume, CAC, and fixed expenses with break-even threshold analysis.
3. **Problem Discovery Catalog (`/opportunities`):**
   - Search by keyword or filter by Category, Difficulty, and Validation Stage.
   - Multi-attribute Sorting: Best Fit Score, Startup Cost (Low to High / High to Low), Weekly Hours, and Alphabetical.
   - Clear market research notice: all cost and revenue ranges are explicitly labeled as estimates, not guaranteed returns.
   - Multi-select side-by-side comparison (up to 3 opportunities simultaneously).
4. **Validation Workspace (`/opportunities/:id`):**
   - Step through the 7 validation stages (Not Started through Ready to Build).
   - Log customer interview notes with willingness-to-pay amounts.
   - AI and heuristic interview question generator.
5. **Execution Roadmap Engine (`/roadmap`):**
   - 3-month, 6-month, and 12-month action plans generated via transparent 8-stage deterministic milestone engine.
   - Checkbox task completion toggling and custom task creation.
6. **Financial Tracking & CSV Export (`/transactions`):**
   - Record and categorize expenses and income.
   - One-click CSV export.
7. **Progress Pacing (`/progress`):**
   - Planned versus actual savings variance and pacing health.
8. **Administrator Dashboard (`/admin`):**
   - Secure admin panel for review of user counts and community opportunity submissions.

---

## 6. Security Architecture & Threat Mitigations

| Security Domain | Implementation Details |
| :--- | :--- |
| **Authentication** | BCrypt adaptive password hashing (10 salt rounds); stateless HMAC-SHA256 JWT tokens. |
| **Fail-Secure Startup** | `@PostConstruct` secret validation halts application boot if `JWT_SECRET` is missing, shorter than 32 characters (256 bits), or uses the default sample value in production. |
| **Role Escalation Protection** | Public registration strictly assigns `ROLE_USER`. Email domain inspection for admin privilege has been removed; administrative roles can only be granted via database seed or administrative delegation. |
| **Horizontal Privilege Escalation (IDOR)** | Server-side ownership verification (`findByIdAndUserId`) strictly enforced on all user-owned goals, profiles, transactions, and roadmaps. User A cannot view, mutate, or delete User B's records. |
| **Abuse & Rate Limiting** | Thread-safe in-memory sliding-window rate limiter protecting `/api/auth/login` (max 15/min) and `/api/auth/register` (max 10/min) per client IP address. |
| **CORS & HTTP Security Headers** | Explicit CORS allow-list matching verified frontend domains (rejects wildcard `*` with credentials); `X-Content-Type-Options: nosniff`; `X-Frame-Options: SAMEORIGIN`; Strict-Transport-Security (HSTS, 31536000s). |
| **Data Integrity** | Flyway migrations versioned sequentially (`V1`, `V2`, `V3__migrate_to_inr.sql`). Production database tables are never dropped or reset. |

---

## 7. Automated Test Suite

Both backend and frontend test suites are verified and passing 100%:

### Backend (JUnit 5 + Spring Security MockMvc)
```bash
cd backend
mvn test
```
- **Total Tests:** 29 passed, 0 failures, 0 errors.
- **Key Test Classes:**
  - `SecurityAndOwnershipIntegrationTest`: Verifies public endpoint access, 401/403 unauthenticated rejection, invalid/malformed token rejections, IDOR prevention across users, and role escalation blocking.
  - `FinancialCalculationServiceTest`: Verifies surplus arithmetic, 100-pt health score factors, debt inclusion flags, and feasibility status rules.
  - `RevenueCalculationServiceTest`: Verifies unit economics, break-even unit formulas, and lead requirements.
  - `OpportunityFitScoreTest`: Verifies multi-factor heuristic fit score calculations.
  - `FinpathApplicationTests`: Verifies Spring Boot context boot, Flyway migrations, and JPA scanning.

### Frontend (Node.js Native Test Runner)
```bash
cd frontend
npm test
```
- **Total Tests:** 5 passed, 0 failures.
- **Scope:** Compact currency formatting (Crores, Lakhs, Thousands, null/NaN resilience) and goal monthly required contribution formulas.

### Production Build & Linting Verification
```bash
cd frontend
npm run lint    # 0 errors, 0 warnings across 30 files
npm run build   # Production bundle generated cleanly (dist/assets/...)
```

---

## 8. Live Deployments & Environment Variables

### Verified Live Endpoints
- **Frontend (Vercel):** `https://frontend-five-wine-48.vercel.app`
- **Backend (Render):** `https://finpath-backend-4i3f.onrender.com`
- **Operational Health Check:** `https://finpath-backend-4i3f.onrender.com/health`

### Render Backend Environment Variables
```ini
SPRING_PROFILES_ACTIVE=postgres
SPRING_DATASOURCE_URL=jdbc:postgresql://<render-db-host>:5432/<render-db-name>
SPRING_DATASOURCE_USERNAME=<db-username>
SPRING_DATASOURCE_PASSWORD=<db-password>
JWT_SECRET=<secure-random-256-bit-key>
CORS_ALLOWED_ORIGINS=https://frontend-five-wine-48.vercel.app,http://localhost:5173
```

### Vercel Frontend Environment Variables
```ini
VITE_API_URL=https://finpath-backend-4i3f.onrender.com
```

---

## 9. Limitations & Showcase Demo Credentials

- **Render Free Tier Spin-Down:** On Render's free web service tier, inactive backends spin down after 15 minutes of inactivity. Initial requests may take 45–60 seconds to complete while the service boots up. The frontend includes smooth loading indicators to accommodate cold starts.
- **Pre-Configured Showcase Demo Accounts (Synthetic Data Only):**
  - **Standard User Demo:** `demo@finpath.demo` / `password123` (displays prominent `Demo Account • Synthetic Data` badge in navigation).
  - **Administrator Demo:** `admin@finpath.demo` / `password123` (access to `/admin`).
- **Educational Notice:** All business projections and financial scores are educational decision-support heuristics. They do not constitute certified financial or investment advice.
- **Responsible Planning:** Users are actively encouraged to interview customers and test willingness to pay before committing financial capital.
